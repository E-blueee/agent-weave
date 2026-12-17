"""Offline checks for paired desktop screenshots, local references and PNG metadata."""

import re
import struct
import unittest
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMAGE = re.compile(r"!\[([^\]]+)\]\(([^)]+)\)")


class Gallery(unittest.TestCase):
    def check_png(self, path):
        with path.open("rb") as stream:
            self.assertEqual(stream.read(8), b"\x89PNG\r\n\x1a\n")
            chunks = []
            while True:
                size, kind = struct.unpack(">I4s", stream.read(8))
                # Exclude text, EXIF, custom profiles and unknown chunks.
                self.assertIn(kind, (b"IHDR", b"sBIT", b"IDAT", b"IEND"))
                data = stream.read(size)
                self.assertEqual(len(data), size)
                self.assertEqual(stream.read(4), struct.pack(">I", zlib.crc32(kind + data)))
                chunks.append(kind)
                if kind == b"IHDR":
                    width, height = struct.unpack(">II", data[:8])
                    self.assertTrue(200 <= width <= 4096 and 60 <= height <= 3200)
                    if path.name == "ui.png":
                        self.assertGreaterEqual(width, 1200)
                        self.assertGreaterEqual(height, 720)
                if kind == b"sBIT":
                    # The terminal capture uses 8 significant bits per RGB channel.
                    self.assertEqual(data, b"\x08\x08\x08")
                if kind == b"IEND":
                    self.assertFalse(stream.read(1))
                    break
            self.assertEqual(chunks[0], b"IHDR")
            self.assertIn(b"IDAT", chunks)

    def guide(self, filename, language):
        text = (ROOT / filename).read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)]+)\)", text):
            if not link.startswith(("https://", "#")):
                self.assertTrue((ROOT / link).exists(), link)
        titles = re.findall(r"^(?:<summary>(.+)</summary>|\*\*(.+)\*\*)$", text, re.M)
        images = IMAGE.findall(text)
        self.assertEqual(images[0][1], f"docs/images/{language}/ui.png")
        self.assertEqual([a or b for a, b in titles], [alt for alt, _ in images[1:]])
        self.assertEqual(text.count("<details>"), text.count("</details>"))
        names = []
        for _, link in images:
            path = Path(link)
            self.assertEqual(path.parent, Path("docs/images") / language)
            with self.subTest(link=link):
                self.check_png(ROOT / path)
            names.append(path.name)
        self.assertGreaterEqual(len(titles), 36)
        self.assertEqual(len(names), len(set(names)))
        directory = ROOT / "docs/images" / language
        self.assertEqual(set(names), {p.name for p in directory.glob("*.png")})
        return names

    def test_guides(self):
        self.assertEqual(self.guide("README.md", "en"), self.guide("README.zh-CN.md", "zh-CN"))


if __name__ == "__main__":
    unittest.main()
