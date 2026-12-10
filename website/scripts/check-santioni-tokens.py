#!/usr/bin/env python3
"""Stdlib-only checker for the Santioni-inspired token remap.

Run from the RiderJourney repo root or website/ directory.
Exits 1 with FAIL lines until globals.css carries the new tokens.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
CSS = ROOT / "website" / "app" / "globals.css"
PAGE = ROOT / "website" / "app" / "page.tsx"
CONTENT = ROOT / "website" / "lib" / "content.ts"
SITE = ROOT / "website" / "components" / "site.tsx"

failures = []

def check(condition, message):
    if not condition:
        failures.append(message)

def rel_luminance(hex_color):
    h = hex_color.lstrip("#")
    vals = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    vals = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in vals]
    return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]

def contrast(fg, bg):
    a, b = rel_luminance(fg), rel_luminance(bg)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

css = CSS.read_text(encoding="utf-8")
page = PAGE.read_text(encoding="utf-8")
content = CONTENT.read_text(encoding="utf-8")
site = SITE.read_text(encoding="utf-8")

required_tokens = {
    "--bg": "#121212",
    "--panel": "#1d1d1d",
    "--ink": "#f2f0e8",
    "--muted": "#c9cdc0",
    "--accent": "#c82924",
    "--accent-bright": "#e0653f",
}
for name, value in required_tokens.items():
    pat = re.escape(name) + r"\s*:\s*" + re.escape(value) + r"\s*;"
    check(re.search(pat, css, re.I) is not None, f"missing token {name}: {value}")

check("--radius: 0px;" in css or "--radius: 2px;" in css, "radius must be 0px or 2px for the editorial remap")

for banned in ["Santioni", "santionispirits", "Charles Rosie", "PPNikkeiMaru", "GT-Era", "NOOTTURNO", "KAIKU"]:
    for label, text in [("page.tsx", page), ("content.ts", content), ("site.tsx", site), ("globals.css", css)]:
        check(banned.lower() not in text.lower(), f"banned reference token {banned!r} found in {label}")

for fg, bg, minimum in [
    ("#f2f0e8", "#121212", 12.0),
    ("#c9cdc0", "#121212", 7.0),
    ("#ffffff", "#c82924", 4.5),
    ("#e0653f", "#121212", 4.5),
]:
    ratio = contrast(fg, bg)
    check(ratio >= minimum, f"contrast {fg} on {bg} = {ratio:.2f}:1, expected >= {minimum}:1")

for forbidden_claim in ["testimoni", "dipercaya ribuan", "SOC 2", "ISO 27001", "seamless", "revolutionary"]:
    joined = "\n".join([page, content, site]).lower()
    check(forbidden_claim not in joined, f"forbidden fabricated claim token found: {forbidden_claim}")

check("—" not in "\n".join([css, page, content, site]), "em dash found in website source files")

if failures:
    print("FAIL santioni token checker")
    for failure in failures:
        print(f"- {failure}")
    sys.exit(1)

print("PASS santioni token checker")
