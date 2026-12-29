"""Exercise the isolated WPS page and PDF workers without WPS or a real document."""
from io import BytesIO
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
from unittest import TestCase
from unittest.mock import Mock, patch
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from linux import wps_preview as worker


def png(width=1, height=1, raw=b'\0\xff\xff\xff\xff', compressed=None):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    header = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    pixels = zlib.compress(raw) if compressed is None else compressed
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', pixels[:3]) +
            chunk(b'IDAT', pixels[3:]) + chunk(b'IEND', b''))


def test_png():
    check = TestCase()
    first = png()
    worker.check_png(png(256, 512, b'\0' * (1025 * 512)))  # multiple inflate blocks
    for data in (b'', first[:-1], first + b'!', first[:-6] + b'badCRC', png(0), png(5000, 4001),
                 png(raw=b'\0'), png(raw=b'\x05\1\2\3\4'), png(raw=b'\0' * 1024**2),
                 png(compressed=zlib.compress(b'\0' * 5)[:-1]), png(compressed=b'not zlib')):
        with check.assertRaises((ValueError, zlib.error)):
            worker.check_png(data)


def test_pages(folder):
    check = TestCase()
    first, second = png(), png(raw=b'\x04\1\2\3\4')
    paths = []

    def save(name, data):
        path = Path(name)
        assert not path.exists()
        paths.append(path)
        path.write_bytes(data)
        return 0

    pages = Mock(Count=2)
    a, b = Mock(Width=595, Height=841), Mock(Width=841, Height=595)
    a.SaveAsPNG.side_effect = lambda name: save(name, first)
    b.SaveAsPNG.side_effect = lambda name: save(name, second)
    pages.Item.side_effect = lambda index: (0, [a, b][index - 1])
    replies = BytesIO()
    worker.serve_pages(pages, BytesIO(b'2\n1\n2\n'), replies)
    replies.seek(0)

    def frame():
        size, = struct.unpack('>I', replies.read(4))
        return replies.read(size)

    assert json.loads(frame()) == {'pages': [[595, 841], [841, 595]]}
    assert [frame(), frame(), frame()] == [second, first, second] and not replies.read()
    assert len(paths) == 3 and not any(path.exists() for path in paths)
    for line in (b'0\n', b'-1\n', b'1', b'01\n', b'3\n', b'/tmp/file\n', b'1' * 20000):
        with check.assertRaises(ValueError):
            worker.serve_pages(pages, BytesIO(line), BytesIO())
    for attr, name, value in ((pages, 'Count', 0), (pages, 'Count', 501), (a, 'Width', 0), (b, 'Height', 3001)):
        with patch.object(attr, name, value), check.assertRaises(ValueError):
            worker.serve_pages(pages, BytesIO(), BytesIO())
    output = folder / 'page.png'
    with patch.object(worker, 'MAX_PNG', len(first) - 1), check.assertRaises(ValueError):
        worker.render_page(a, output)
    assert not output.exists()
    b.SaveAsPNG.side_effect = lambda name: save(name, second) or 1
    with check.assertRaises(RuntimeError):
        worker.render_page(b, output)
    assert not output.exists()

    # xvfb-run joins stdout and stderr. RPC noise must never prefix a frame.
    script = """
import os
from linux.wps_preview import page_pipes
request, reply = page_pipes()
os.write(1, b'noise')
os.write(2, b'noise')
assert os.read(0, 1) == b''
reply.write(request.readline())
reply.flush()
"""
    result = subprocess.run([sys.executable, '-B', '-c', script], cwd=Path(__file__).resolve().parents[1],
                            input=b'2\n', stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=True, timeout=5)
    assert result.stdout == b'2\n'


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
        exit_worker.reset_mock()
        doc.ExportAsFixedFormat.reset_mock()
        with patch.object(sys, 'argv', ['worker.py', '/tmp/input.docx', '--pages']), \
                patch.object(worker, 'page_pipes', return_value=(None, None)), \
                patch.object(worker, 'serve_pages') as serve, TestCase().assertRaises(SystemExit):
            worker.convert()
        serve.assert_called_once_with(app.ActiveWindow.ActivePane.Pages, None, None)
        doc.ExportAsFixedFormat.assert_not_called()
        app.Documents.Open.assert_called_with('/tmp/input.docx', ReadOnly=True, AddToRecentFiles=False, Visible=False)
        exit_worker.assert_called_once_with(0)
    doc.Close.assert_not_called()
    app.Quit.assert_not_called()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
        test_png()
        # Only Linux runs the worker behind bwrap and has the same /tmp,
        # O_NOFOLLOW and dup2 pipe semantics. The RPC mocks run everywhere.
        if sys.platform == 'linux':
            test_pages(Path(tmp))
            print('PASS WPS native page frames, bounds, temporary file cleanup and pipe isolation')
    print('PASS WPS export status, PDF trailer and isolated exit without blocking RPC teardown')
