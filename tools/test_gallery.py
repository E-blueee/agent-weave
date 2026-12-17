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

    def check_links(self, file):
        text = file.read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)]+)\)", text):
            if link.startswith("https://"):
                continue
            target, _, anchor = link.partition("#")
            dest = file.parent / target if target else file
            self.assertTrue(dest.exists(), link)
            if anchor:
                headings = re.findall(r"^## (.+)$", dest.read_text(encoding="utf-8"), re.M)
                ids = {re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings}
                self.assertIn(anchor, ids, link)
        return text

    def guide(self, filename, language):
        text = self.check_links(ROOT / filename)
        images = IMAGE.findall(text)
        # The overview, handoff preview and two examples are visible on first load.
        folded = re.compile(r"<details>.*?</details>", re.S)
        visible = IMAGE.findall(folded.sub("", text))
        self.assertEqual([Path(link).stem for _, link in visible],
                         ["ui", "preview", "annotate-slides", "compare"])
        self.assertEqual(text.count("<details>"), len(folded.findall(text)))
        self.assertEqual(text.count("</details>"), text.count("<summary>"))
        groups = [part for part in folded.findall(text) if IMAGE.search(part)]
        self.assertEqual(len(groups), 6)
        for part in groups:
            titles = re.findall(r"^\*\*(.+)\*\*$", part, re.M)
            self.assertEqual(titles, [alt for alt, _ in IMAGE.findall(part)])
        names = []
        for _, link in images:
            path = Path(link)
            self.assertEqual(path.parent, Path("docs/images") / language)
            with self.subTest(link=link):
                self.check_png(ROOT / path)
            names.append(path.name)
        self.assertGreaterEqual(len(names), 37)
        self.assertEqual(len(names), len(set(names)))
        directory = ROOT / "docs/images" / language
        self.assertEqual(set(names), {p.name for p in directory.glob("*.png")})
        return names

    def test_guides(self):
        self.assertEqual(self.guide("README.md", "en"), self.guide("README.zh-CN.md", "zh-CN"))

    def test_setup_links(self):
        for name in ("setup.md", "setup.zh-CN.md"):
            self.check_links(ROOT / "docs" / name)


if __name__ == "__main__":
    unittest.main()
