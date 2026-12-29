"""WPS RPC worker. Only for the private bwrap / Xvfb session created by the desktop."""
import os
from pathlib import Path
import sys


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
    try:
        app.Visible = False
        app.DisplayAlerts = 0
        app.Options.UpdateLinksAtOpen = False
        app.AutomationSecurity = wpsapi.msoAutomationSecurityForceDisable
        if app.AutomationSecurity != wpsapi.msoAutomationSecurityForceDisable:
            raise RuntimeError('Cannot disable macros')
        hr, doc = app.Documents.Open(sys.argv[1], ReadOnly=True, AddToRecentFiles=False, Visible=False)
        if hr or not doc:
            raise RuntimeError('Cannot open Word file')
        try:
            if doc.ExportAsFixedFormat('/tmp/input.pdf', wpsapi.wdExportFormatPDF):
                raise RuntimeError('Cannot export PDF')
        finally:
            doc.Close(0)
    finally:
        app.Quit()


if __name__ == '__main__':
    convert()
