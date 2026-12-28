"""WPS RPC worker. Only for the private bwrap / Xvfb session created by the desktop."""
import os
from pathlib import Path
import subprocess
import sys
from xml.etree import ElementTree as ET


# Keep genuine installed faces. WPS resolves some punctuation independently
# of the surrounding CJK text, so a normal fontconfig fallback is insufficient.
_ALIASES = (
    ('FZSSK.TTF', 'SimSun', '宋体'),
    ('FZHTK.TTF', 'SimHei', '黑体'),
    ('FZKTK.TTF', 'KaiTi_GB2312', '楷体_GB2312'),
    ('STFANGSO.TTF', 'FangSong_GB2312', '仿宋_GB2312'),
)


def font_config(installed):
    config = ET.Element('fontconfig')
    ET.SubElement(config, 'include').text = '/etc/fonts/fonts.conf'
    for filename, english, chinese in _ALIASES:
        if english.casefold() in installed or chinese.casefold() in installed:
            continue
        match = ET.SubElement(config, 'match', target='scan')
        test = ET.SubElement(match, 'test', name='file', compare='contains')
        ET.SubElement(test, 'string').text = '/' + filename
        edit = ET.SubElement(match, 'edit', name='family', mode='append')
        for name in (english, chinese):
            ET.SubElement(edit, 'string').text = name
    ET.SubElement(config, 'cachedir').text = '/tmp/awfonts'
    return ET.ElementTree(config)


def prepare_fonts():
    # A separate cache is essential: reusing the system scan would ignore aliases.
    if not Path('/usr/bin/fc-list').exists():
        return
    scan = Path('/tmp/scan.conf')
    scan.write_text('<fontconfig><dir>/usr/share/fonts</dir><dir>/usr/local/share/fonts</dir>'
                    '<dir>~/.fonts</dir><dir>~/.local/share/fonts</dir>'
                    '<cachedir>/tmp/native</cachedir></fontconfig>')
    families = subprocess.check_output(
        ['/usr/bin/fc-list', '-f', r'%{family}\n'],
        env=dict(os.environ, FONTCONFIG_FILE=str(scan)), timeout=12,
    ).decode('utf-8', 'replace')
    installed = {name.strip().casefold() for row in families.splitlines() for name in row.split(',')}
    path = '/tmp/wps-fonts.conf'
    font_config(installed).write(path, encoding='utf-8')
    os.environ['FONTCONFIG_FILE'] = path


def convert():
    # Never discover an existing interactive WPS session or accept a license.
    if (os.environ.get('HOME') != '/tmp/home' or not Path('/aw-wps-session').is_file()
            or not os.environ.get('DISPLAY') or not os.environ.get('DBUS_SESSION_BUS_ADDRESS')):
        raise RuntimeError('Private WPS session required')
    prepare_fonts()
    prefs = Path('/tmp/home/.config/Kingsoft/Office.conf')
    prefs.parent.mkdir(parents=True, exist_ok=True)
    prefs.write_text(Path('/aw-wps-session').read_text() +
                     'wpsoffice\\Application%20Settings\\AppComponentMode=prome_independ\n')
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
