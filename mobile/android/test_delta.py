"""Offline AWD1 format, replay and failure tests."""
import gzip
import hashlib
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

import delta


def header(old, new):
    return (b'AWD1' + hashlib.sha256(old).digest() + hashlib.sha256(new).digest()
            + struct.pack('>II', len(old), len(new)))


def copy(offset, length):
    return struct.pack('>BII', 1, offset, length)


def add(data):
    return struct.pack('>BI', 2, len(data)) + data


class DeltaTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.old = root/'base.apk'
        self.new = root/'next.apk'
        self.out = root/'update.awd'

    def build(self, old, new):
        self.old.write_bytes(old)
        self.new.write_bytes(new)
        delta.create(self.old, self.new, self.out)
        delta.verify(self.old, self.new, self.out)
        raw = self.out.read_bytes()
        self.assertEqual(raw[:8], b'\x1f\x8b\x08\x00\x00\x00\x00\x00')
        self.assertEqual(delta.sha256(self.out), hashlib.sha256(raw).hexdigest())
        payload = gzip.decompress(raw)
        self.assertEqual(payload[:76], header(old, new))
        return payload[76:]

    def test_wire_format_and_reproducibility(self):
        data = bytes(range(256)) * 1024
        commands = self.build(data, data[37:] + b'END')
        self.assertEqual(commands, copy(37, len(data)-37) + add(b'END') + b'\0')
        other = self.out.with_name('other.awd')
        delta.create(self.old, self.new, other)
        self.assertEqual(other.read_bytes(), self.out.read_bytes())

    def test_shifted_entries_and_large_literal(self):
        # A changed compressed ZIP member shifts the next large shared entry.
        common = hashlib.shake_256(b'unchanged').digest(700_000)
        changed = hashlib.shake_256(b'changed').digest(130_013)
        old = b'X'*100_000 + common
        new = changed + common
        commands = self.build(old, new)
        self.assertLess(len(commands), len(changed)+8192)
        self.old.write_bytes(b'Y' + old[1:])
        with self.assertRaises(ValueError):
            delta.verify(self.old, self.new, self.out)
        self.old.write_bytes(old)
        self.new.write_bytes(new[:-1] + bytes([new[-1] ^ 1]))
        with self.assertRaises(ValueError):
            delta.verify(self.old, self.new, self.out)

    def test_tiny_and_incompressible(self):
        self.assertEqual(self.build(b'a', b'z'), add(b'z') + b'\0')
        self.out.unlink()
        new = hashlib.shake_256(b'new').digest(270_000)
        self.assertEqual(self.build(b'A'*80, new), add(new) + b'\0')

    def test_rejects_malformed_gzip_and_commands(self):
        old, new = b'base', b'sea'
        self.old.write_bytes(old)
        self.new.write_bytes(new)
        hdr = header(old, new)
        valid = hdr + copy(2, 2) + add(b'a') + b'\0'
        raw = gzip.compress(valid)
        self.out.write_bytes(raw)
        delta.verify(self.old, self.new, self.out)
        for bad in (raw[:-1], raw[:-8] + bytes(8), raw + b'\0', raw + gzip.compress(b''),
                    gzip.compress(valid[:-1])):
            self.out.write_bytes(bad)
            with self.assertRaises(ValueError):
                delta.verify(self.old, self.new, self.out)
        for command in (b'', b'\0', b'\x03', add(new)+b'\0x',
                        copy(0, 0)+add(new), add(b'')+add(new), copy(0xffffffff, 1), copy(2, 3),
                        add(b'xxxx'), add(b'sex'), b'\x02\xff\xff\xff\xff'):
            self.out.write_bytes(gzip.compress(hdr + command + b'\0'))
            with self.subTest(command=command), self.assertRaises(ValueError):
                delta.verify(self.old, self.new, self.out)
        for i in (0, 4, 36, 68, 72):
            bad = bytearray(valid)
            bad[i] ^= 1
            self.out.write_bytes(gzip.compress(bad))
            with self.assertRaises(ValueError):
                delta.verify(self.old, self.new, self.out)

    def test_command_budget(self):
        old = b'X'*500
        new = (b'X'*90 + b'Y')*5
        with patch.object(delta, 'MAX_COMMANDS', 3):
            self.build(old, new)
        with patch.object(delta, 'MAX_COMMANDS', 1), self.assertRaises(ValueError):
            delta.verify(self.old, self.new, self.out)

    def test_exclusive_creation_and_failure_cleanup(self):
        self.old.write_bytes(b'abc')
        self.new.write_bytes(b'def')
        with self.assertRaises(FileExistsError):
            delta.create(self.old, self.new, self.old)
        self.assertEqual(self.old.read_bytes(), b'abc')
        with patch.object(delta, 'verify', side_effect=ValueError), self.assertRaises(ValueError):
            delta.create(self.old, self.new, self.out)
        self.assertFalse(self.out.exists())
        with patch.object(delta, 'MAX_SIZE', 2), self.assertRaises(ValueError):
            delta.create(self.old, self.new, self.out)
        self.new.write_bytes(b'')
        with self.assertRaises(ValueError):
            delta.create(self.old, self.new, self.out)
        self.assertFalse(self.out.exists())


if __name__ == '__main__':
    unittest.main()
