#!/usr/bin/env python3
"""Build seriel.app's press kit from the app repo's raw App Store screenshots.

    python3 scripts/build_press_kit.py ~/Downloads/Seriel/AppStoreScreenshots

Writes, relative to the site root:
  press/files/screenshots/{iphone,ipad,iphone-duo}/NN-name.png
                                   lossless, alpha dropped, optimised
  press/files/icon/                square master (as on the App Store) and
                                   iOS-shaped versions on transparency
  press/files/video/               the 4K product page header video
  press/seriel-press-kit.zip       README + icon + screenshots (no video:
                                   it's its own download, and the zip stays
                                   under GitHub's 50 MB warning)
  images/press/                    page-only thumbnails (WebP) and poster

Then prints each file's size for the page. Rights: see USAGE below. The two
lock-screen shots stay out on purpose: their wallpaper is show key art used
as decoration, not something Seriel displays.
"""
import io
import shutil
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw

SITE = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else SITE.parent / "Seriel" / "AppStoreScreenshots"

# (device folder in the kit, source folder, [(source file, kit name)])
SHOTS = [
    ("iphone", "en/iphone", [
        ("02-today.png", "01-today"),
        ("03-show-page.png", "02-show-page"),
        ("04-one-tap-mark.png", "03-one-tap-mark"),
        ("05-schedule.png", "04-schedule"),
        ("06-library.png", "05-library"),
        ("07-hall-of-fame.png", "06-hall-of-fame"),
        ("08-discover.png", "07-search-by-genre"),
        ("09-profile.png", "08-profile"),
        ("10-archive.png", "09-this-week-over-the-years"),
    ]),
    ("ipad", "en/ipad", [
        ("01-today.png", "01-today"),
        ("02-show-page.png", "02-show-page"),
        ("03-episodes.png", "03-episodes"),
        ("06-hall-of-fame.png", "04-hall-of-fame"),
    ]),
    ("iphone-duo", "en/duo", [
        ("03-cover-today.png", "01-closed-today"),
        ("02-today-open.png", "02-open-today"),
        ("04-show-page.png", "03-open-show-page"),
    ]),
]

README = """Seriel press kit
================

Seriel is a TV show tracker for iPhone and iPad that remembers where you
left off in every show and tells you when the next episode airs.

  Website:    https://seriel.app
  App Store:  https://apps.apple.com/app/id6760855284
  Press:      hello@seriel.app
  Fact sheet, copy to paste (English and German) and the video:
              https://seriel.app/press/

The facts
  Released     8 December 2026, version 1.0
  Platforms    iPhone and iPad, iOS and iPadOS 26 or later, with layouts
               made for iPad and iPhone Duo
  Category     Entertainment
  Price        Free for up to 10 active shows, with an unlimited watchlist.
               Seriel Pro is a monthly or yearly subscription or a one-time
               purchase; the App Store shows the price in your country.
  Account      None needed. The library stays on the device; two-way Trakt
               sync is optional, with Pro.
  Privacy      No ads, no analytics, no tracking
  Languages    English, German
  Age rating   13+
  Made by      David Cox, Hamburg, Germany

Contents
  icon/                    App icon: the square master as on the App Store
                           (1024 px), and iOS-shaped on transparency
                           (1024 px and 512 px)
  screenshots/iphone/      iPhone, 1320 x 2868: Today, show page, one-tap
                           mark and rating, Schedule, Library, Hall of
                           Fame, search by genre, Profile, This week over
                           the years
  screenshots/ipad/        iPad, landscape, 2752 x 2064: Today, show page,
                           episodes, Hall of Fame
  screenshots/iphone-duo/  iPhone Duo: Today on the closed cover screen
                           (1398 x 2034); Today and a show page open flat
                           (2853 x 2007)

  The screenshots show Seriel 1.0 in English.

Using these files
  You can use the app icon, the screenshots and the text on seriel.app/press
  in articles, reviews and round-ups about Seriel. Please use the icon as it
  is: no recolouring, cropping or added effects. Please don't use any of it
  to suggest that Seriel endorses another product.

  I can only grant rights to Seriel itself: its interface, icon and text.
  The show artwork in the screenshots (posters, stills and title logos) and
  the show and episode descriptions belong to the studios, networks and
  other rights holders. They appear only as examples of what the app shows,
  and I can't grant any rights to them.

  Show data and images from Trakt and TMDB. Seriel uses Trakt but is not
  endorsed or certified by Trakt. This application uses TMDB and the TMDB
  APIs but is not endorsed, certified, or otherwise approved by TMDB.
"""


def png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def ios_shape(size: int) -> Image.Image:
    """The iOS icon outline as a mask: straight sides and corners of 22.37 %
    of the width, drawn at 4x and scaled down for smooth edges."""
    big = size * 4
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=round(big * 0.2237), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def kb(n: int) -> str:
    return f"{n / 1_000_000:.1f} MB" if n >= 1_000_000 else f"{round(n / 1000)} KB"


def main() -> None:
    files = SITE / "press" / "files"
    thumbs = SITE / "images" / "press"
    if files.exists():
        shutil.rmtree(files)
    (files / "icon").mkdir(parents=True)
    (files / "video").mkdir(parents=True)
    (thumbs / "shots").mkdir(parents=True, exist_ok=True)

    kit: list[tuple[str, bytes]] = [("README.txt", README.encode("utf-8"))]

    # Icon: the master as uploaded, and iOS-shaped on transparency.
    master = Image.open(SITE / "images" / "app-icon-1024.png").convert("RGB")
    icons = {"seriel-app-icon-1024.png": png_bytes(master)}
    for size in (1024, 512):
        art = master.resize((size, size), Image.LANCZOS).convert("RGBA")
        art.putalpha(ios_shape(size))
        icons[f"seriel-app-icon-{size}-rounded.png"] = png_bytes(art)
    for name, data in icons.items():
        (files / "icon" / name).write_bytes(data)
        kit.append((f"icon/{name}", data))
        print(f"icon/{name}  {kb(len(data))}")

    # Screenshots, plus WebP thumbnails for the page.
    for device, folder, shots in SHOTS:
        (files / "screenshots" / device).mkdir(parents=True)
        for src, name in shots:
            img = Image.open(SRC / folder / src).convert("RGB")
            data = png_bytes(img)
            (files / "screenshots" / device / f"{name}.png").write_bytes(data)
            kit.append((f"screenshots/{device}/{name}.png", data))
            thumb_w = 440 if img.width < img.height else 880
            thumb = img.resize((thumb_w, round(img.height * thumb_w / img.width)), Image.LANCZOS)
            thumb.save(thumbs / "shots" / f"{device}-{name}.webp", "WEBP", quality=82, method=6)
            print(f"screenshots/{device}/{name}.png  {img.width} x {img.height}  {kb(len(data))}")

    # Video: the 4K header as its own download; poster for the page's copy.
    video = SRC / "header" / "header-en.mp4"
    shutil.copyfile(video, files / "video" / "seriel-one-tap-3840.mp4")
    print(f"video/seriel-one-tap-3840.mp4  {kb(video.stat().st_size)}")
    poster = Image.open(SRC / "header" / "header-en.png").convert("RGB")
    poster.resize((1920, round(poster.height * 1920 / poster.width)), Image.LANCZOS).save(
        thumbs / "seriel-one-tap-poster.webp", "WEBP", quality=82, method=6)

    # The zip: stored, not deflated (PNGs are already compressed).
    zpath = SITE / "press" / "seriel-press-kit.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_STORED) as z:
        for name, data in kit:
            info = zipfile.ZipInfo(f"Seriel-Press-Kit/{name}", date_time=(2026, 12, 8, 12, 0, 0))
            info.external_attr = 0o644 << 16
            z.writestr(info, data)
    print(f"seriel-press-kit.zip  {kb(zpath.stat().st_size)}  ({len(kit)} files)")


if __name__ == "__main__":
    main()
