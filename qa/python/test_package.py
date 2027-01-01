"""Offline package and source consistency tests, using only the standard library."""
from pathlib import Path
import base64
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]


class PackageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.page = (ROOT / "PIXEL RUSH.html").read_text(encoding="utf-8")

    def test_inline(self):
        self.assertNotRegex(self.page, r'<script src|<link rel="stylesheet"|(?:src|href)="rush/')
        for script in re.findall(r'<script src="([^"]+)"', self.source):
            self.assertTrue((ROOT / script).read_text(encoding="utf-8") in self.page, script)

    def test_art(self):
        for name in ("valley", "rooms", "night", "cover", "action", "climb", "zombie"):
            asset = (ROOT / "rush" / (name + ".png")).read_bytes()
            self.assertTrue(base64.b64encode(asset).decode() in self.page, name)

    def test_campaign(self):
        self.assertNotIn('data-do="level"', self.page)
        self.assertNotIn('任選 20 關', self.page)
        self.assertNotIn('光速穿梭', self.page)
        self.assertNotIn('小小遊戲島', self.page)
