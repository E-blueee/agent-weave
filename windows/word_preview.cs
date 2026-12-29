// One document per short-lived .NET Framework process. The calling desktop
// supplies bytes, not paths or commands. Never attach to a running Office app.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Xml;
using Microsoft.Win32;

internal static class WordPreview
{
    const int MaxDocument = 50 * 1024 * 1024, MaxImage = 24 * 1024 * 1024, MaxPdf = 96 * 1024 * 1024;
    const int MaxPages = 500, MaxPixels = 20000000;

    [DllImport("shlwapi.dll", CharSet=CharSet.Unicode)]
    static extern int AssocQueryStringW(uint flags, uint type, string ext, string verb, StringBuilder result, ref uint size);

    internal static string Identify(string executable, string id)
    {
        string name = Path.GetFileName(executable ?? "").ToLowerInvariant();
        if (name == "winword.exe") return "word";
        if (name == "wps.exe" || name == "wpsoffice.exe" || name == "wpscenter.exe") return "wps";
        string key = (id ?? "").ToLowerInvariant();
        if (key.StartsWith("kwps.") || key.StartsWith("wps.")) return "wps";
        if (key.StartsWith("word.document.")) return "word";
        return null;
    }

    static string Preferred(string kind)
    {
        // Ask the shell each time. Only classify the association, never run it.
        uint length = 4096;
        StringBuilder result = new StringBuilder((int)length);
        string exe = AssocQueryStringW(0, 2, "." + kind, "open", result, ref length) == 0 ? result.ToString() : null;
        string key = @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\." + kind + @"\UserChoice";
        string id = Registry.GetValue(key, "ProgId", null) as string ??
                    Registry.GetValue(@"HKEY_CLASSES_ROOT\." + kind, "", null) as string;
        return Identify(exe, id);
    }

    static Type Writer(string engine)
    {
        return engine == "wps" ? Type.GetTypeFromProgID("KWPS.Application") ??
                                 Type.GetTypeFromProgID("WPS.Application") :
                                 Type.GetTypeFromProgID("Word.Application");
    }

    // A COM local server may be launched by RPCSS rather than by our worker.
    // Process names alone, an empty Documents collection, or a PID delta are
    // not ownership. Require a new window on our private, never-switched desktop.
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr CreateDesktopW(string name, IntPtr device, IntPtr mode, uint flags, uint access, IntPtr sa);
    [DllImport("user32.dll")] static extern bool SetThreadDesktop(IntPtr desktop);
    [DllImport("user32.dll")] static extern bool EnumDesktopWindows(IntPtr desktop, EnumWindow callback, IntPtr arg);
    delegate bool EnumWindow(IntPtr hwnd, IntPtr arg);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int pid);
    [DllImport("kernel32.dll")] static extern IntPtr CreateJobObject(IntPtr sa, string name);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int type, byte[] data, uint size);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    sealed class Session : IDisposable
    {
        readonly IntPtr desktop, job;
        readonly DateTime started = Process.GetCurrentProcess().StartTime;
        readonly object gate = new object();
        readonly Timer watch;
        Process writer;
        public string Engine { get; private set; }

        public Session()
        {
            desktop = CreateDesktopW("AgentWeave-" + Guid.NewGuid().ToString("N"),
                IntPtr.Zero, IntPtr.Zero, 0, 0x1ff, IntPtr.Zero);
            if (desktop == IntPtr.Zero || !SetThreadDesktop(desktop)) throw new InvalidOperationException();
            job = CreateJobObject(IntPtr.Zero, null);
            // JOBOBJECT_EXTENDED_LIMIT_INFORMATION (x64), BasicLimitInformation.LimitFlags.
            var limits = new byte[144];
            BitConverter.GetBytes(0x2000).CopyTo(limits, 16); // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            if (job == IntPtr.Zero || !SetInformationJobObject(job, 9, limits, (uint)limits.Length))
                throw new InvalidOperationException();
            // Cover a blocked activation / first-run dialog as well as normal exit.
            watch = new Timer(_ => Claim(), null, 100, 150);
        }

        void Claim()
        {
            lock (gate)
            {
                if (writer != null || closed) return;
                EnumDesktopWindows(desktop, delegate(IntPtr hwnd, IntPtr unused) {
                    int pid;
                    GetWindowThreadProcessId(hwnd, out pid);
                    Process candidate = null;
                    try
                    {
                        candidate = Process.GetProcessById(pid);
                        string name = candidate.ProcessName.ToLowerInvariant();
                        if (name != "winword" && name != "wps" && name != "wpsoffice") return true;
                        if (candidate.StartTime < started || !AssignProcessToJobObject(job, candidate.Handle)) return true;
                        Engine = name == "winword" ? "word" : "wps";
                        writer = candidate;
                        return false;
                    }
                    catch { return true; }
                    finally { if (candidate != null && candidate != writer) candidate.Dispose(); }
                }, IntPtr.Zero);
            }
        }

        public void Verify()
        {
            Claim();
            if (writer == null || writer.HasExited) throw new InvalidOperationException();
            watch.Change(Timeout.Infinite, Timeout.Infinite);
        }

        public void CheckWindow(dynamic window)
        {
            int pid;
            GetWindowThreadProcessId(new IntPtr((long)window.Hwnd), out pid);
            if (writer.Id != pid) throw new InvalidOperationException();
        }

        bool closed;
        public void Dispose()
        {
            watch.Dispose();
            lock (gate)
            {
                closed = true;
                CloseHandle(job);
                if (writer != null) writer.Dispose();
            }
            // A Windows desktop still attached to this thread is closed by process exit.
        }
    }

    // Word consults the current printer for the first metafile. A disconnected
    // IPP/WSD queue can block for a minute. This changes ONLY this automation
    // instance's metrics device. It never prints or sets the OS default.
    static void LocalMetrics(dynamic app, dynamic doc)
    {
        try
        {
            const string printers = @"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Control\Print\Printers\";
            string device = (string)Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows NT\CurrentVersion\Windows", "Device", "");
            string name = device.Split(',')[0];
            string port = (string)Registry.GetValue(printers + name, "Port", "");
            string driver = (string)Registry.GetValue(printers + name, "Printer Driver", "");
            if (!name.StartsWith(@"\\") && !port.StartsWith("WSD", StringComparison.OrdinalIgnoreCase)
                && driver.IndexOf("IPP", StringComparison.OrdinalIgnoreCase) < 0) return;
            // Preserve the device for legacy documents that explicitly use
            // wdUsePrinterMetrics. Missing support also keeps the default.
            if (doc.Compatibility[26]) return;
            if (Registry.GetValue(printers + "Microsoft Print to PDF", "Port", null) != null)
                app.WordBasic.FilePrintSetup(Printer:"Microsoft Print to PDF", DoNotSetAsSysDefault:1);
        }
        catch { /* Use the existing metrics on systems without this optional device. */ }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int left, top, right, bottom; }
    [DllImport("gdi32.dll")] static extern IntPtr SetEnhMetaFileBits(uint count, byte[] data);
    [DllImport("gdi32.dll")] static extern bool PlayEnhMetaFile(IntPtr hdc, IntPtr emf, ref Rect bounds);
    [DllImport("gdi32.dll")] static extern bool DeleteEnhMetaFile(IntPtr emf);

    static byte[] Encode(Bitmap image)
    {
        using (var stream = new MemoryStream())
        {
            image.Save(stream, ImageFormat.Png);
            if (stream.Length > MaxImage) throw new InvalidDataException();
            return stream.ToArray();
        }
    }

    // The per-page EMF includes margins, headers, drawings and page breaks.
    // Replay its paper frame, not the selected text range or the ink bounds.
    internal static byte[] Raster(byte[] bits, int width, int height)
    {
        if (bits == null || bits.Length < 88 || bits.Length > 128 * 1024 * 1024 ||
            width < 1 || height < 1 || width > 3000 || height > 3000) throw new InvalidDataException();
        double ratio = Math.Min(2, Math.Sqrt((double)MaxPixels / (width * height)));
        int w = (int)(width * ratio), h = (int)(height * ratio);
        // GDI can rasterize EMF text without smoothing on a memory DC. Draw
        // at 2x and reduce once, keeping even large sheets within the limit.
        int sample = (long)w * h * 4 <= MaxPixels ? 2 : 1;
        IntPtr emf = SetEnhMetaFileBits((uint)bits.Length, bits);
        if (emf == IntPtr.Zero) throw new InvalidDataException();
        try
        {
            using (var bitmap = new Bitmap(w * sample, h * sample, PixelFormat.Format24bppRgb))
            {
                bitmap.SetResolution(144 * sample, 144 * sample);
                using (Graphics g = Graphics.FromImage(bitmap))
                {
                    g.Clear(Color.White);
                    IntPtr dc = g.GetHdc();
                    try
                    {
                        Rect area = new Rect { right=bitmap.Width, bottom=bitmap.Height };
                        if (!PlayEnhMetaFile(dc, emf, ref area)) throw new InvalidDataException();
                    }
                    finally { g.ReleaseHdc(dc); }
                }
                if (sample == 1) return Encode(bitmap);
                using (var reduced = new Bitmap(w, h, PixelFormat.Format24bppRgb))
                {
                    reduced.SetResolution(144, 144);
                    using (Graphics g = Graphics.FromImage(reduced))
                    {
                        g.Clear(Color.White);
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        g.DrawImage(bitmap, new Rectangle(0, 0, w, h), 0, 0, bitmap.Width, bitmap.Height, GraphicsUnit.Pixel);
                    }
                    return Encode(reduced);
                }
            }
        }
        finally { DeleteEnhMetaFile(emf); }
    }

    static byte[] Output(string path, int limit)
    {
        var file = new FileInfo(path);
        if (!file.Exists || file.Length == 0 || file.Length > limit ||
            (file.Attributes & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException();
        return File.ReadAllBytes(path);
    }

    internal static byte[] Render(dynamic page, string engine, int width, int height)
    {
        if (engine == "wps")
        {
            string file = Path.GetFullPath("page.png");
            try
            {
                page.SaveAsPNG(file);
                byte[] bytes = Output(file, MaxImage);
                // Re-encode to remove variable export metadata from review hashes.
                using (var buffer = new MemoryStream(bytes))
                using (var image = Image.FromStream(buffer))
                {
                    if (image.Width > 8192 || image.Height > 8192 ||
                        (long)image.Width * image.Height > MaxPixels) throw new InvalidDataException();
                    using (var bitmap = new Bitmap(image)) return Encode(bitmap);
                }
            }
            catch { /* Older builds may only expose the Word-compatible EMF property. */ }
            finally { File.Delete(file); }
        }
        return Raster((byte[])page.EnhMetaFileBits, width, height);
    }

    static void Frame(Stream output, byte[] data)
    {
        byte[] length = BitConverter.GetBytes(IPAddress.HostToNetworkOrder(data.Length));
        output.Write(length, 0, 4);
        output.Write(data, 0, data.Length);
        output.Flush();
    }

    static string Request(Stream input)
    {
        string line = "";
        while (line.Length <= 3)
        {
            int ch = input.ReadByte();
            if (ch == -1) return null;
            if (ch == 10) return line;
            line += (char)ch;
        }
        throw new InvalidDataException();
    }

    static void Release(object obj)
    {
        if (obj != null && Marshal.IsComObject(obj)) Marshal.FinalReleaseComObject(obj);
    }

    static void Serve(Stream input, Stream output, dynamic doc, dynamic window, string engine, string preferred, bool pdf)
    {
        string metadata = "{\"engine\":\"" + engine + "\",\"preferred\":" +
            (preferred == null ? "null" : "\"" + preferred + "\"");
        if (pdf)
        {
            Frame(output, Encoding.UTF8.GetBytes(metadata + "}"));
            if (Request(input) != "pdf") return;
            string file = Path.GetFullPath("preview.pdf");
            try
            {
                doc.ExportAsFixedFormat(file, 17);
                Frame(output, Output(file, MaxPdf));
            }
            finally { File.Delete(file); }
            return;
        }
        dynamic pages = window.ActivePane.Pages;
        int count = (int)pages.Count;
        if (count < 1 || count > MaxPages) throw new InvalidDataException();
        var sizes = new List<string>();
        for (int n=1; n<=count; ++n)
        {
            dynamic page = pages[n];
            try { sizes.Add(Paper(page)); }
            finally { Release((object)page); }
        }
        Frame(output, Encoding.UTF8.GetBytes(metadata + ",\"pages\":[" + String.Join(",", sizes) + "]}"));
        string line;
        while ((line = Request(input)) != null)
        {
            int n;
            if (!Int32.TryParse(line, out n) || n.ToString() != line || n < 1 || n > count ||
                pages.Count != count) throw new InvalidDataException();
            dynamic page = pages[n];
            try
            {
                if (Paper(page) != sizes[n-1]) throw new InvalidDataException();
                Frame(output, Render(page, engine, (int)page.Width, (int)page.Height));
            }
            finally { Release((object)page); }
        }
    }

    static string Paper(dynamic page)
    {
        int w = (int)page.Width, h = (int)page.Height;
        if (w < 1 || w > 3000 || h < 1 || h > 3000) throw new InvalidDataException();
        return "[" + w + "," + h + "]";
    }

    static void Preview(Stream input, Stream output, string file, string kind, bool pdf)
    {
        // Bind the thread before even querying shell associations. COM caches
        // the caller's desktop at first use when starting a local server.
        using (var session = new Session())
        {
            string preferred = Preferred(kind);
            string first = preferred ?? "word";
            Type type = Writer(first) ?? Writer(first == "wps" ? "word" : "wps");
            if (type == null) throw new NotSupportedException();
            dynamic app = null, doc = null, opts = null;
            bool confirmed = false, openLinks = false, printLinks = false;
            try
            {
                app = Activator.CreateInstance(type);
                session.Verify();
                if (app.Visible || app.Documents.Count != 0) throw new InvalidOperationException();
                app.AutomationSecurity = 3; // msoAutomationSecurityForceDisable
                if ((int)app.AutomationSecurity != 3) throw new InvalidOperationException();
                app.DisplayAlerts = 0;
                opts = app.Options;
                openLinks = opts.UpdateLinksAtOpen;
                printLinks = opts.UpdateLinksAtPrint;
                if (openLinks) opts.UpdateLinksAtOpen = false;
                if (printLinks) opts.UpdateLinksAtPrint = false;
                if (opts.UpdateLinksAtOpen || opts.UpdateLinksAtPrint) throw new InvalidOperationException();
                // A hidden application with a document window is required for Pages.
                // Visible:false on Documents.Open removes that window in MS Word.
                string password = Guid.NewGuid().ToString("N").Substring(0,12);
                doc = session.Engine == "wps"
                    ? app.Documents.Open(file, false, true, false, password)
                    : app.Documents.Open(file, ConfirmConversions:false, ReadOnly:true,
                        AddToRecentFiles:false, PasswordDocument:password, NoEncodingDialog:true);
                if (openLinks) { opts.UpdateLinksAtOpen = true; openLinks = false; }
                if (!doc.ReadOnly) throw new InvalidOperationException();
                dynamic window = app.ActiveWindow;
                session.CheckWindow(window);
                confirmed = true;
                if (session.Engine == "word") LocalMetrics(app, doc);
                if (!pdf)
                {
                    window.View.Type = 3; // wdPrintView
                    if (session.Engine == "word") doc.Repaginate();
                    else try { doc.Repaginate(); } catch { /* WPS can paginate lazily via ActivePane.Pages. */ }
                }
                Serve(input, output, doc, window, session.Engine, preferred, pdf);
            }
            finally
            {
                // A COM server may redirect activation to an existing window.
                // Never send Close/Quit unless its HWND matched the private job.
                if (confirmed) try { doc.Close(0); } catch { }
                if (printLinks) try { opts.UpdateLinksAtPrint = true; } catch { }
                if (openLinks) try { opts.UpdateLinksAtOpen = true; } catch { }
                if (confirmed) try { if (app.Documents.Count == 0) app.Quit(0); } catch { }
                Release((object)doc);
                Release((object)opts);
                Release((object)app);
            }
        }
    }

    // Refuse renamed archives, external resources and macros in Open XML.
    // Normal clickable hyperlinks are not fetched when rendering the page.
    internal static void CheckPackage(string file)
    {
        using (var stream = File.OpenRead(file))
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
        {
            if (zip.Entries.Count > 12000 || zip.GetEntry("word/document.xml") == null)
                throw new InvalidDataException();
            long left = 256 * 1024 * 1024;
            foreach (var entry in zip.Entries)
            {
                string name = entry.FullName.ToLowerInvariant();
                left -= entry.Length;
                if (left < 0 || name.EndsWith("vbaproject.bin") || name.StartsWith("word/activex/"))
                    throw new InvalidDataException();
                if (!name.EndsWith(".rels")) continue;
                var settings = new XmlReaderSettings { DtdProcessing=DtdProcessing.Prohibit, XmlResolver=null, CloseInput=true,
                    MaxCharactersInDocument=4 * 1024 * 1024 };
                using (var xml = XmlReader.Create(entry.Open(), settings))
                {
                    while (xml.Read())
                        if (xml.NodeType == XmlNodeType.Element && xml.LocalName == "Relationship" &&
                            String.Equals(xml.GetAttribute("TargetMode"), "External", StringComparison.OrdinalIgnoreCase) &&
                            !(xml.GetAttribute("Type") ?? "").EndsWith("/hyperlink", StringComparison.Ordinal))
                            throw new InvalidDataException();
                }
            }
        }
    }

    static int Main(string[] args)
    {
        if (args.Length != 3 || (args[0] != "doc" && args[0] != "docx") ||
            (args[1] != "doc" && args[1] != "docx") || (args[2] != "pages" && args[2] != "pdf") ||
            !Path.GetFileName(Environment.CurrentDirectory).StartsWith("aw-word-")) return 2;
        string file = Path.GetFullPath("input." + args[0]);
        bool created = false;
        try
        {
            using (var input = Console.OpenStandardInput())
            using (var output = Console.OpenStandardOutput())
            {
                var reader = new BinaryReader(input);
                int size = IPAddress.NetworkToHostOrder(reader.ReadInt32());
                if (size < 8 || size > MaxDocument) return 2;
                using (var stream = new FileStream(file, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    created = true;
                    byte[] header = reader.ReadBytes(8);
                    if (header.Length != 8 || (args[0] == "doc" ?
                        BitConverter.ToUInt64(header, 0) != 0xe11ab1a1e011cfd0UL : BitConverter.ToUInt32(header, 0) != 0x04034b50))
                        throw new InvalidDataException();
                    stream.Write(header, 0, 8);
                    byte[] buf = new byte[65536];
                    for (int left = size - 8; left > 0; )
                    {
                        int n = input.Read(buf, 0, Math.Min(left, buf.Length));
                        if (n == 0) throw new EndOfStreamException();
                        stream.Write(buf, 0, n);
                        left -= n;
                    }
                }
                if (args[0] == "docx") CheckPackage(file);
                Preview(input, output, file, args[1], args[2] == "pdf");
                return 0;
            }
        }
        catch (Exception error)
        {
            // Never print paths, file contents or COM exception messages.
            Console.Error.WriteLine(error.GetType().Name + " " + error.HResult.ToString("x"));
            return 1;
        }
        finally { if (created) try { File.Delete(file); } catch { } }
    }
}
