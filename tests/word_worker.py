"""Exercise the isolated WPS export boundary without an installed WPS or a real document."""
import os
from pathlib import Path
import sys
import tempfile
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from linux import wps_preview as worker


def run(folder):
    output = folder / 'input.pdf'
    header = b'%PDF-1.7\r'
    trailer = b'\rstartxref\r9\r%%EOF\r'
    complete = header + b'xref\r\n0 1\r\n0000000000 65535 f\r\n' + trailer
    doc = Mock()
    doc.ExportAsFixedFormat.return_value = 0
    for result in (complete, header + b'12 0 obj\n<</Type/XRef>>\nendobj' + trailer):
        output.write_bytes(result)
        worker.export_pdf(doc, 17, output)
    for status, result in [(1, complete), (0, b''), (0, complete[:-5]),
                           (0, b'not-a-pdf' + complete[9:]), (0, complete.replace(b'\r9\r', b'\r3\r')),
                           (0, complete.replace(b'\r9\r', b'\r9999\r'))]:
        doc.ExportAsFixedFormat.return_value = status
        output.write_bytes(result)
        try:
            worker.export_pdf(doc, 17, output)
        except RuntimeError:
            continue
        raise AssertionError('accepted a failed or incomplete export')

    # Model RPC cleanup hooks that would hang after the successful export.
    rpc, app, api = Mock(), Mock(), Mock()
    api.createWpsRpcInstance.return_value = (0, rpc)
    rpc.getWpsApplication.return_value = (0, app)
    app.Documents.Open.return_value = (0, doc)
    doc.ExportAsFixedFormat.return_value = 0
    output.write_bytes(complete)
    (folder / 'aw-wps-session').write_text('[6.0]\n')
    env = {'HOME': '/tmp/home', 'DISPLAY': ':99', 'DBUS_SESSION_BUS_ADDRESS': 'test'}
    with patch.dict(sys.modules, {'pywpsrpc': Mock(), 'pywpsrpc.rpcwpsapi': api}), \
            patch.dict(os.environ, env), patch.object(sys, 'argv', ['worker.py', '/tmp/input.doc']), \
            patch.object(worker, 'Path', lambda p: folder / Path(p).name), \
            patch.object(worker.os, '_exit', side_effect=SystemExit) as exit_worker:
        try:
            worker.convert()
        except SystemExit:
            pass
        exit_worker.assert_called_once_with(0)
    doc.Close.assert_not_called()
    app.Quit.assert_not_called()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
    print('PASS WPS export status, PDF trailer and isolated exit without blocking RPC teardown')
