"""Stage the same local Green79 interface in the Android or iOS bundle."""
import re
import shutil
import sys
from pathlib import Path

repo = Path(__file__).resolve().parents[1]
dist = repo / "dist"
output = Path(sys.argv[1])
output.mkdir(parents=True, exist_ok=True)
html = (dist / "index.html").read_text(encoding="utf-8")
sources = re.findall(r'<script defer src="\./([^"?]+)', html)
sources += re.findall(r'<link rel="stylesheet" href="\./([^"?]+)', html)
sources += ["privacidad.html"]
for name in sources:
    shutil.copyfile(dist / name, output / name)

assets = output / "assets"
assets.mkdir(exist_ok=True)
for asset in (dist / "assets").iterdir():
    if asset.name.startswith("swing-") or asset.name in {
        "hero.jpg", "icon.png", "icon-192.png", "green79-logo.svg", "golfer.bin"
    }:
        shutil.copyfile(asset, assets / asset.name)
if (dist / "assets" / "grips").is_dir():
    shutil.copytree(dist / "assets" / "grips", assets / "grips", dirs_exist_ok=True)

fonts = output / "fonts"
fonts.mkdir(exist_ok=True)
for font in (dist / "fonts").glob("*.woff2"):
    shutil.copyfile(font, fonts / font.name)

shutil.copyfile(repo / "mobile" / "host.js", output / "host.js")
html = re.sub(r'^.*<link rel="manifest".*\n', "", html, flags=re.MULTILINE)
policy = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
          "img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; "
          "frame-src https://www.youtube-nocookie.com https://guillermogiraldofac-lab.github.io; "
          "base-uri 'none'; form-action 'self'")
html = html.replace(
    "<head>", f'<head>\n  <meta http-equiv="Content-Security-Policy" content="{policy}">',
    1)
html = html.replace(
    '  <script defer src="./app.js', '  <script defer src="./host.js"></script>\n  <script defer src="./app.js', 1)
(output / "index.html").write_text(html, encoding="utf-8")
