#!/usr/bin/env python3
"""Browser-tab favicons in the iOS icon shape, on transparency.

    python3 scripts/make_favicons.py

Writes favicon.ico (16, 32, 48) and images/favicon-16.png / favicon-32.png
from images/app-icon-1024.png. The shape is cut at 1024 px and then scaled
down, so the corners stay smooth at 16 px.

apple-touch-icon.png stays square on purpose: iOS rounds home-screen icons
itself, and transparent corners would show up black there.
"""
from pathlib import Path

from PIL import Image, ImageDraw

SITE = Path(__file__).resolve().parent.parent


def rounded(master: Image.Image) -> Image.Image:
    """Straight sides, corners of 22.37 % of the width (Apple's icon ratio)."""
    size = master.width
    big = size * 4
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=round(big * 0.2237), fill=255)
    art = master.convert("RGBA")
    art.putalpha(mask.resize((size, size), Image.LANCZOS))
    return art


def main() -> None:
    art = rounded(Image.open(SITE / "images" / "app-icon-1024.png").convert("RGB"))
    for size in (16, 32):
        art.resize((size, size), Image.LANCZOS).save(SITE / "images" / f"favicon-{size}.png", optimize=True)
    art.resize((256, 256), Image.LANCZOS).save(SITE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("favicon.ico, images/favicon-16.png, images/favicon-32.png")


if __name__ == "__main__":
    main()
