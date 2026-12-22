"""Membuat dist/kurir-kampung.html: satu file untuk dimainkan tanpa internet (tanpa papan skor)."""
import base64, re
from pathlib import Path

ROOT = Path(__file__).parent
PUB = ROOT / "public"


def once(pattern, new, text):
    text, n = re.subn(pattern, lambda _: new, text)
    if n != 1:
        raise SystemExit(f"Pola harus muncul tepat sekali, ditemukan {n}: {pattern}")
    return text


def script(path):
    js = (PUB / path).read_text()
    if "</script" in js.lower():
        raise SystemExit(f"{path} berisi </script")
    return f"<script>\n{js}\n</script>"


css = re.sub(r"url\((vendor/[^)]+)\)", lambda m: "url(data:font/woff2;base64," + base64.b64encode((PUB / m[1]).read_bytes()).decode() + ")", (PUB / "style.css").read_text())
html = (PUB / "index.html").read_text()
html = once(r'<link rel="stylesheet" href="style.css">', f"<style>\n{css}</style>", html)
html = once(r"<script>window\.KK_API[^<]*</script>\n", "", html)
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: script(m[1]), html)

out = ROOT / "dist" / "kurir-kampung.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(f"{out.relative_to(ROOT)}: {len(html) // 1024} KB")
