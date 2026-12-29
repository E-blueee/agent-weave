"""WPS RPC worker. Only for the private bwrap / Xvfb session created by the desktop."""
import json
import os
from pathlib import Path
import re
import stat
import struct
import sys
import tempfile
import zlib


MAX_PNG = 24 * 1024**2
MAX_PIXELS = 20_000_000


def check_png(data):
    """Accept Writer's noninterlaced RGB/RGBA PNGs, never truncated frames."""
    if not data.startswith(b'\x89PNG\r\n\x1a\n') or len(data) > MAX_PNG:
        raise ValueError('Invalid page image')
    view = memoryview(data)
    offset = 8
    decoded = 0
    inflater = zlib.decompressobj()
    row = total = 0
    while offset + 12 <= len(data):
        size, kind = struct.unpack_from('>I4s', view, offset)
        end = offset + size + 12
        if end > len(data) or zlib.crc32(view[offset+4:end-4]) != struct.unpack_from('>I', view, end-4)[0]:
            raise ValueError('Invalid PNG chunk')
        block = view[offset+8:end-4]
        if offset == 8:
            if kind != b'IHDR' or size != 13:
                raise ValueError('Missing PNG header')
            width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', block)
            if not 0 < width * height <= MAX_PIXELS or depth != 8 or color not in (2, 6) or any((compression, filtering, interlace)):
                raise ValueError('Invalid page dimensions or format')
            row = 1 + width * (4 if color == 6 else 3)
            total = height * row
        elif kind == b'IDAT':
            # Validate the exact scanline count without expanding a full page in RAM.
            while block:
                part = inflater.decompress(block, min(256 * 1024, total - decoded + 1))
                if inflater.unused_data or decoded + len(part) > total or any(f > 4 for f in part[(-decoded) % row::row]):
                    raise ValueError('Invalid PNG scanlines')
                decoded += len(part)
                block = inflater.unconsumed_tail
        elif kind == b'IEND':
            if not size and end == len(data) and inflater.eof and decoded == total:
                return
            raise ValueError('Invalid PNG trailer')
        elif kind != b'pHYs' or size != 9 or decoded:
            raise ValueError('Unexpected PNG chunk')
        offset = end
    raise ValueError('Incomplete page image')


def render_page(page, output):
    try:
        if page.SaveAsPNG(str(output)):
            raise RuntimeError('Cannot render WPS page')
        with os.fdopen(os.open(output, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as stream:
            info = os.fstat(stream.fileno())
            if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= MAX_PNG:
                raise ValueError('Invalid page output')
            data = stream.read(MAX_PNG + 1)
        check_png(data)
        return data
    finally:
        output.unlink(missing_ok=True)


def serve_pages(pages, requests, replies):
    def frame(payload):
        replies.write(struct.pack('>I', len(payload)))
        replies.write(payload)
        replies.flush()

    count = pages.Count
    if not 1 <= count <= 500:
        raise ValueError('Invalid page count')
    sizes = []
    for index in range(1, count + 1):
        hr, page = pages.Item(index)
        if hr or not page:
            raise RuntimeError('Missing WPS page')
        size = (page.Width, page.Height)
        if not all(1 <= n <= 3000 for n in size):
            raise ValueError('Invalid WPS page size')
        sizes.append(size)
    frame(json.dumps({'pages': sizes}, separators=(',', ':')).encode('utf-8'))
    # The caller controls only the page number, never a filename or RPC method.
    with tempfile.TemporaryDirectory(dir='/tmp') as folder:
        output = Path(folder) / 'page.png'
        while True:
            line = requests.readline(5)
            if not line:
                return
            if not re.fullmatch(rb'[1-9][0-9]{0,2}\n', line) or int(line) > count:
                raise ValueError('Invalid page request')
            index = int(line)
            hr, page = pages.Item(index)
            if hr or not page or (page.Width, page.Height) != sizes[index - 1]:
                raise RuntimeError('WPS page changed')
            frame(render_page(page, output))


def page_pipes():
    # Writer inherits standard descriptors. Keep the protocol private and
    # make sure neither RPC logging nor child processes can consume a frame.
    requests = os.fdopen(os.dup(0), 'rb')
    replies = os.fdopen(os.dup(1), 'wb')
    with open(os.devnull, 'r+b') as null:
        os.dup2(null.fileno(), 0)
        os.dup2(null.fileno(), 1)
        # Kylin's xvfb-run invokes Python with stderr merged into stdout.
        os.dup2(null.fileno(), 2)
    return requests, replies


def export_pdf(doc, fmt, output):
    if doc.ExportAsFixedFormat(str(output), fmt):
        raise RuntimeError('Cannot export PDF')
    info = output.lstat()
    if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= 96 * 1024**2:
        raise RuntimeError('Invalid PDF output')
    # Reject incomplete exports, including a trailer pointing past the file.
    # WPS may produce either a classic xref table or a cross-reference stream.
    with output.open('rb') as pdf:
        if pdf.read(5) != b'%PDF-':
            raise RuntimeError('Invalid PDF header')
        pdf.seek(max(0, info.st_size - 1024))
        trailer = re.search(rb'startxref\s+([0-9]{1,10})\s+%%EOF\s*\Z', pdf.read())
        if not trailer or not 0 < int(trailer[1]) < info.st_size:
            raise RuntimeError('Missing PDF trailer')
        pdf.seek(int(trailer[1]))
        if not re.match(rb'(?:xref\b|\d+\s+\d+\s+obj\b)', pdf.read(64)):
            raise RuntimeError('Invalid PDF cross-reference')


def convert():
    channels = page_pipes() if sys.argv[2:] == ['--pages'] else None
    # Never discover an existing interactive WPS session or accept a license.
    if (os.environ.get('HOME') != '/tmp/home' or not Path('/aw-wps-session').is_file()
            or not os.environ.get('DISPLAY') or not os.environ.get('DBUS_SESSION_BUS_ADDRESS')):
        raise RuntimeError('Private WPS session required')
    # Use Writer’s own font substitution, including for punctuation and list labels.
    # Injecting scan aliases here changes glyph widths and even pagination.
    prefs = Path('/tmp/home/.config/Kingsoft/Office.conf')
    prefs.parent.mkdir(parents=True, exist_ok=True)
    prefs.write_text(Path('/aw-wps-session').read_text(encoding='utf-8') +
                     'wps\\Application%20Settings\\UpdateLinksAtPrint=0\n' +
                     'wpsoffice\\Application%20Settings\\AppComponentMode=prome_independ\n', encoding='utf-8')
    from pywpsrpc.rpcwpsapi import createWpsRpcInstance, wpsapi
    hr, rpc = createWpsRpcInstance()
    if hr:
        raise RuntimeError('Cannot start WPS RPC')
    rpc.setProcessPath('/opt/kingsoft/wps-office/office6/wps')
    rpc.setStartTimeout(20000000)
    hr, app = rpc.getWpsApplication()
    if hr or not app:
        raise RuntimeError('WPS unavailable')
    app.Visible = False
    app.DisplayAlerts = 0
    app.Options.UpdateLinksAtOpen = False
    app.AutomationSecurity = wpsapi.msoAutomationSecurityForceDisable
    if app.AutomationSecurity != wpsapi.msoAutomationSecurityForceDisable:
        raise RuntimeError('Cannot disable macros')
    hr, doc = app.Documents.Open(sys.argv[1], ReadOnly=True, AddToRecentFiles=False, Visible=False)
    if hr or not doc:
        raise RuntimeError('Cannot open Word file')
    if channels:
        serve_pages(app.ActiveWindow.ActivePane.Pages, *channels)
    else:
        export_pdf(doc, wpsapi.wdExportFormatPDF, Path('/tmp/input.pdf'))
    # Close/Quit and native RPC destructors can hang after a successful export.
    # Exit while the handles are still live. The kernel tears down only this sandbox.
    os._exit(0)


if __name__ == '__main__':
    try:
        convert()
    except Exception:
        os._exit(1)
