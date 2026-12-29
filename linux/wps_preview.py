"""WPS RPC worker. Only for the private bwrap / Xvfb session created by the desktop."""
import os
from pathlib import Path
import re
import stat
import sys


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
    export_pdf(doc, wpsapi.wdExportFormatPDF, Path('/tmp/input.pdf'))
    # Close/Quit and native RPC destructors can hang after a successful export.
    # Exit while the handles are still live. The private PID 1 shell streams
    # the validated output, then the kernel tears down only this sandbox.
    os._exit(0)


if __name__ == '__main__':
    try:
        convert()
    except Exception:
        os._exit(1)
