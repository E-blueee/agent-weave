// Compile alongside the production Windows helper. No Office installation,
// COM activation, document registration or registry changes are required.
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.IO.Compression;

internal static class WordWorkerTest
{
    static void Check(bool ok)
    {
        if (!ok) throw new InvalidOperationException("Word preview regression");
    }

    public sealed class WpsPage
    {
        public void SaveAsPNG(string file)
        {
            using (var image = new Bitmap(10, 14))
            {
                image.SetPixel(1, 1, Color.Teal);
                image.Save(file, ImageFormat.Png);
            }
        }
    }

    static bool Package(string name, string relation)
    {
        using (var stream = File.Create("input.docx"))
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create))
        {
            archive.CreateEntry("word/document.xml");
            if (name != null) archive.CreateEntry(name);
            using (var xml = new StreamWriter(archive.CreateEntry("word/_rels/document.xml.rels").Open()))
                xml.Write("<Relationships>" + relation + "</Relationships>");
        }
        try { WordPreview.CheckPackage("input.docx"); return true; }
        catch (InvalidDataException) { return false; }
    }

    public static void Main()
    {
        Check(WordPreview.Identify(@"C:\Office\WiNWoRD.EXE","WPS.Doc.6") == "word");
        Check(WordPreview.Identify(@"C:\office6\wps.exe","Word.Document.12") == "wps");
        Check(WordPreview.Identify(null,"KWPS.Document.6") == "wps");
        Check(WordPreview.Identify(null,"WPS.Doc.6") == "wps");
        Check(WordPreview.Identify(null,"Word.Document.8") == "word");
        Check(WordPreview.Identify("unknown.exe","unknown") == null);
        Check(Package(null, "<Relationship TargetMode='External' Type='t/hyperlink'/>"));
        Check(!Package(null, "<Relationship TargetMode='External' Type='t/attachedTemplate'/>"));
        Check(!Package("word/vbaProject.bin", ""));
        Check(!Package("word/activeX/activeX1.bin", ""));
        var image = WordPreview.Render(new WpsPage(), "wps", 100, 140);
        using (var stream = new MemoryStream(image))
        using (var bitmap = new Bitmap(stream))
            Check(bitmap.Width == 10 && bitmap.Height == 14 && bitmap.GetPixel(1,1).ToArgb() == Color.Teal.ToArgb());
        Check(!File.Exists("page.png"));
        bool rejected = false;
        try { WordPreview.Raster(new byte[4], 595, 842); }
        catch (InvalidDataException) { rejected = true; }
        Check(rejected);
        Console.WriteLine("PASS Windows association, Open XML guard, simulated WPS page, PNG cleanup and invalid EMF");
    }
}
