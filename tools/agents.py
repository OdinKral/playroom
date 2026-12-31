#!/usr/bin/env python3
"""The pages for AI agents, written from the code. Standard library only.

    python3 tools/agents.py          write every <page>.html.md, agents/, llms.txt, llms-full.txt and the head links
    python3 tools/agents.py --check  exit 1 if a file is out of date, a page has no Markdown twin, or a link is dead

Controls, limits, pattern and style names are read from the pages and their scripts, so they follow the code.
The sentences about what each page does are written here. A new page: add it to PAGES.
"""
import html
import posixpath
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://odinkral.github.io/playroom/"
REPO = "https://github.com/OdinKral/playroom"
TAGLINE = "Small things made of numbers, to play with."


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def need(found, what):
    """A fact the docs rest on: if the code moved, fail loudly rather than print a blank."""
    if not found:
        raise SystemExit(f"agents.py: could not find {what} in the code; update tools/agents.py")
    return found


class Controls(HTMLParser):
    """Buttons, selects, sliders, file and text fields written in a page's HTML."""

    def __init__(self):
        super().__init__()
        self.rows, self.label, self.open, self.text = [], "", None, ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "label":
            self.label = ""
            self.open = "label"
        elif tag == "button" and a.get("id"):
            self.open, self.text = "button", ""
        elif tag == "input":
            kind = a.get("type", "text")
            if kind == "range":
                start = a.get("value", "")
                self.rows.append([self.label.strip(), "slider", f"{a.get('min')} to {a.get('max')}" + (f", step {a['step']}" if a.get("step") else ""), start, a.get("id")])
            elif kind == "file":
                self.rows.append([self.label.strip(), "file", a.get("accept", ""), "", a.get("id")])
        elif tag == "select":
            name = a.get("aria-label") or (self.label.strip() if self.open == "label" else "") or a.get("id", "")
            self.open, self.text = "select", ""
            self.rows.append([name, "choice", [], "", a.get("id")])
        elif tag == "option" and self.open == "select":
            self.open = "option"
        elif tag == "textarea":
            self.rows.append([a.get("aria-label", "text"), "text", "", "", a.get("id")])

    def handle_data(self, data):
        if self.open == "label":
            self.label += data
        elif self.open == "button":
            self.text += data
        elif self.open == "option":
            self.rows[-1][2].append(data)

    def handle_endtag(self, tag):
        if tag == "button" and self.open == "button":
            self.rows.append([self.text.strip(), "button", "", "", ""])
            self.open = None
        elif tag == "option" and self.open == "option":
            self.open = "select"
        elif tag in ("select", "label"):
            self.open = None


def control_table(page):
    p = Controls()
    p.feed(re.sub(r"(?s)<(script|style)\b.*?</\1>", "", read(page)))
    out = ["| Control | Kind | Limits or choices | Starts at |", "|---|---|---|---|"]
    for label, kind, limits, start, _ in need(p.rows, f"controls in {page}"):
        limits = "; ".join(limits) if isinstance(limits, list) else limits
        out.append(f"| {label} | {kind} | {limits} | {start} |")
    return "\n".join(out)


def dance_patterns():
    block = need(re.search(r"(?s)const P=\{.*?\n(.*?)\};\nconst V=", read("dance/viz.js")), "the picture list in dance/viz.js").group(1)
    return need(re.findall(r"(?m)^ (\w+):\{", block), "picture names")


def styles():
    js = "\n".join(read(f"patterns/{f}") for f in ("engine.js", "tribal.js", "glyphs.js"))
    block = need(re.search(r"const NAMES=\{(.*?)\};", js), "the style names").group(1)
    names = need(re.findall(r"(\w+):'([^']*)'", block), "style names")
    pals = {}
    for key, _ in names:
        m = re.search(r"(?:PALS\.%s=|const PALS=\{%s:)\[(.*?)\](?:;|\};)" % (key, key), js, re.S)
        pals[key] = need(re.findall(r"pal\('([^']*)'", need(m, f"colours of {key}").group(1)), f"colour names of {key}")
    return [(k, n, pals[k]) for k, n in names]


def pattern_defaults():
    src = read("patterns/index.html")
    block = need(re.search(r"D0=\{(.*?)\}", src), "the address defaults").group(1)
    return dict((k, v.strip("'")) for k, v in re.findall(r"(\w+):('[^']*'|[\d.]+)", block))


def slider(page, ident):
    m = need(re.search(r'<input type="range" id="%s" min="([\d.]+)" max="([\d.]+)"' % ident, read(page)), f"slider {ident}")
    lo, hi = (("0" + v) if v.startswith(".") else v for v in m.groups())
    return f"{lo} to {hi}"


# ------------------------------------------------------------------ the pages
def home():
    return f"""# The playroom

> {TAGLINE}

Web page: {SITE}

The front page: a card for each thing to play with. Nothing to set.

- [Shadow dancer](dance/index.html.md)
- [The Pattern Room](patterns/index.html.md)
- [The Salt Mirror](salt/index.html.md)
- [A Walk Made of Numbers](walk/index.html.md)
- [The Glasshouse Moon](greenhouse/index.html.md)
- [The Reef Walk](reef/index.html.md) (work in progress)
"""


def dance():
    bpm = need(re.search(r"let bpm=(\d+)", read("dance/index.html")), "the groove tempo").group(1)
    return f"""# Shadow dancer

> {need(re.search(r'<meta name="description" content="([^"]*)"', read("dance/index.html")), "description").group(1)}

Web page: {SITE}dance/

A breakdancer drawn in the browser, dancing in front of moving colours. She dances to the page's own groove
({bpm} beats a minute), to a song you give her, or to sound the browser hears (microphone, or a tab's sound on
desktop Chrome). She finds the beat herself; "Tap on the one" moves her count to the first beat of the bar.

## How to drive it

No address parameters. Controls are in the bar at the bottom; it fades after a few seconds and returns on any pointer
or key. Keys: Tab moves between controls, Enter or Space presses a button, arrows move a slider.

{control_table("dance/index.html")}

The picture menu is filled when the page loads: change every 16 beats, or one of {", ".join(dance_patterns())}.

## What runs where

Everything runs in the browser. A song you choose and the sound it hears are not recorded or sent anywhere.
The microphone and tab sound each need your permission. It can be installed from the browser's menu and then works
offline (a service worker keeps a copy).
"""


def patterns():
    d = pattern_defaults()
    rows = "\n".join(f"| `{k}` | {n} | {', '.join(f'{i} {c}' for i, c in enumerate(p))} |" for k, n, p in styles())
    shape = "\n".join(f"| `{k}` | {what} | {slider('patterns/index.html', k)} | {d[k]} |" for k, what in
                      (("z", "size"), ("full", "fullness"), ("curl", "curl"), ("line", "line weight"), ("drift", "drift speed")))
    return f"""# The Pattern Room

> {need(re.search(r'<meta name="description" content="([^"]*)"', read("patterns/index.html")), "description").group(1)}

Web page: {SITE}patterns/

Wallpaper grown from one number. Every wall repeats without an edge; the same address grows the same wall.

## How to drive it

Address parameters go after `#`, joined with `&`, for example `{SITE}patterns/#s=celtic&n=42&v=page`.
Only the ones that differ from the start need writing.

| Parameter | What it sets | Values | Starts at |
|---|---|---|---|
| `s` | style | a key from the table below | {d["s"]} |
| `n` | the number the wall grows from | 0 to 999999 | {d["n"]} |
| `p` | colours | 0, 1, 2 ... in the order below | {d["p"]} |
| `v` | show it as | `wall`, `page` (manuscript page), `nine` (nine at once) | {d["v"]} |
{shape}

Keys, with the pattern focused: arrows move it, `+` or `=` zooms in, `-` zooms out. Pointer: drag to move, wheel or
pinch to zoom; in "nine at once", click one to open it. In the manuscript view the words can be typed in a box.

Buttons: Grow another, Go back, Show one tile, Start over, Tile SVG, Tile PNG, This picture, Copy link.

{control_table("patterns/index.html")}

## Styles

| Key | Style | Colours |
|---|---|---|
{rows}

## What runs where

Everything runs in the browser; nothing is sent or stored. Downloads are made on your machine. Drift stops when the
system asks for reduced motion. Egyptian sign outlines come from Noto Sans Egyptian Hieroglyphs (SIL Open Font
License 1.1, `patterns/OFL.txt`).
"""


def salt():
    app, worlds = read("salt/app.js"), read("salt/worlds.js")
    words = need(re.findall(r"location\.hash\.includes\('(\w+)'\)", app), "the salt address words")
    need(set(words) == {"milky", "math"}, "the two salt address words this text describes")
    key = need(re.search(r"e\.key === '(\w)'\) setMath", app), "the math key").group(1)
    skies = need(re.findall(r"\{ sub: '([^']*)', eq: \[([^\]]*)\],\s*say: '([^']*)' \}", worlds), "the two skies in salt/worlds.js")
    model = "\n".join(f"### {sub.capitalize()}\n\n" + "\n".join(f"- `{e}`" for e in re.findall(r"'([^']*)'", eq)) + f"\n\n{say}\n"
                      for sub, eq, say in skies)
    return f"""# The Salt Mirror

> {need(re.search(r'<meta name="description" content="([^"]*)"', read("salt/index.html")), "description").group(1)}

Web page: {SITE}salt/

A woman walks on a mirror of salt water while the sky turns or the Milky Way goes over.

## How to drive it

Address: `{SITE}salt/#milkyway` starts on the Milky Way, `#math` opens the equations, `#milkyway-math` does both.
Keys: `{key}` shows or hides the equations; Tab moves between controls, arrows move a slider.

{control_table("salt/index.html")}

## The model

The page shows these equations under "Show the math".

{model}
## What is simplified

The sky is sped up so you can watch it move. The galaxy strip, its clouds and its stars are invented, not a star map.
The floor, ripples, reflections and galaxy are computed (WebGL); she and the horizon are pictures made with an
open-licence image model (FLUX.2 klein 4B, Apache-2.0).

## What runs where

Everything runs in the browser, sound included (it is off until you turn it on); nothing is sent or stored. With the
system's reduced-motion setting she starts standing still.
"""


def pace_keys(page):
    """Space, arrows and the pace limits of the greenhouse and the reef, from their app.js."""
    app = read(f"{page}/app.js")
    need("e.key === ' '" in app and "'pointerdown', toggle" in app, f"the stand-still control of {page}")
    top = need(re.search(r"Math\.min\(([\d.]+), APP\.speed \+ ([\d.]+)\)", app), f"the fastest pace of {page}")
    low = need(re.search(r"Math\.max\(([\d.]+), APP\.speed - ", app), f"the slowest pace of {page}").group(1)
    dot = lambda v: "0" + v if v.startswith(".") else v
    return (f"No address parameters. Tap the picture or press Space: she stands still, or walks on. Arrow up and arrow down "
            f"change her pace by {dot(top.group(2))}, from {dot(low)} to {dot(top.group(1))} times normal.")


def walk():
    src, deck = read("walk/index.html"), read("walk/deck.js")
    worlds = need(re.findall(r'<option value="(\d)">([^<]*)</option>', need(re.search(r'(?s)<select id="world">(.*?)</select>', src), "the worlds").group(1)), "world names")
    need("if(location.hash){$('world').value=location.hash.slice(1)" in src, "the world address setting")
    need("URLSearchParams(location.search).get('hand')" in deck, "the hand address setting")
    return f"""# A Walk Made of Numbers

> {need(re.search(r'<meta name="description" content="([^"]*)"', src), "description").group(1)}

Web page: {SITE}walk/

A man walks a street, desert or tundra that is computed as you watch. Effect cards can be dropped on the picture, small
lessons explain how the parts work, and sound can be switched on.

## How to drive it

- World, after `#`: {", ".join(f"`{SITE}walk/#{v}` {n}" for v, n in worlds)}.
- Starting effect cards, after `?hand=`, with commas between, for example `{SITE}walk/?hand=fire,rain`.
- A card on the picture that has the focus is removed with Delete or Backspace; the mouse wheel over it changes its size.

{control_table("walk/index.html")}

## What runs where

Everything runs in the browser; nothing is sent. The scene is computed; he, his sword and the smoke wings are pictures
made with open-licence image models (Z-Image-Turbo and FLUX.2 klein 4B, both Apache-2.0). With the system's
reduced-motion setting he starts standing still.
"""


def greenhouse():
    return f"""# The Glasshouse Moon

> {need(re.search(r'aria-label="([^"]*)"', read("greenhouse/index.html")), "the picture's description").group(1)}.

Web page: {SITE}greenhouse/

## How to drive it

{pace_keys("greenhouse")}

## What is simplified

Sunflowers take weeks to grow; here they are sped up for her. The floor, sky, house, growth and her steps are computed.
She and the flowers are pictures made with open-licence image models (Z-Image-Turbo and FLUX.2 klein 4B, both Apache-2.0).

## What runs where

Everything runs in the browser; nothing is sent or stored.
"""


def reef():
    page = read("reef/index.html")
    science = need(re.search(r'(?s)<h2>How the fish move</h2>(.*?)<h3>References</h3>(.*?)</ul>', page), "the science text of the reef")
    plain = lambda s: html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s))).strip()
    paras = "\n\n".join(plain(p) for p in re.findall(r"(?s)<p>(.*?)</p>", science.group(1)))
    refs = "\n".join("- " + plain(p) for p in need(re.findall(r"(?s)<li>(.*?)</li>", science.group(2)), "the reef references"))
    return f"""# The Reef Walk

> {need(re.search(r'aria-label="([^"]*)"', page), "the picture's description").group(1)}.

Work in progress. Web page: {SITE}reef/

## How to drive it

{pace_keys("reef")} The link "the science" opens the text below; Escape closes it.

## How the fish move

{paras}

### References

{refs}

## What runs where

Everything runs in the browser; nothing is sent or stored. The water, light, fish and her steps are computed; she, the
corals, the turtle and the ray are pictures made with open-licence image models (Z-Image-Turbo and FLUX.2 klein 4B, both
Apache-2.0).
"""


PAGES = {"index.html": ("The playroom", home), "dance/index.html": ("Shadow dancer", dance),
         "patterns/index.html": ("The Pattern Room", patterns), "salt/index.html": ("The Salt Mirror", salt),
         "walk/index.html": ("A Walk Made of Numbers", walk), "greenhouse/index.html": ("The Glasshouse Moon", greenhouse),
         "reef/index.html": ("The Reef Walk", reef)}


def readme():
    links = "\n".join(f"- [{title}](../{page}.md)" for page, (title, _) in PAGES.items())
    return f"""# The playroom, for agents

{TAGLINE} A static site: plain HTML and JavaScript, no server code, no accounts, no tracking, no API.

Live: {SITE} · Source: {REPO}

## Pages

Each page has a Markdown twin: add `index.html.md` to its folder address.

{links}

## Driving it

- To change what you see, use a page's controls. The Pattern Room, the Salt Mirror and the numbers walk also take
  settings in the address. The button at the top left of each room is a menu to the others.
- **Runs only in the browser:** all drawing and sound. A plain fetch returns the HTML, not the picture; open it in a
  browser to see it.
- The Shadow dancer can use a song file, the microphone or a tab's sound, only when you give it.

## Index files

[llms.txt](../llms.txt) is the short index, [llms-full.txt](../llms-full.txt) is every twin in one file.
"""


def agents_page():
    li = "\n".join(f'<li><a href="../{page}.md">{html.escape(title)}</a></li>' for page, (title, _) in PAGES.items())
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>For agents · The playroom</title>
<link rel="alternate" type="text/markdown" href="index.html.md">
<style>body{{background:#14101c;color:#f1ead8;font:18px/1.6 Georgia,serif;max-width:36rem;margin:0 auto;padding:32px 18px}}h1{{font-weight:400}}a{{color:#7fe9d2}}</style>
</head>
<body>
<main>
<h1>For agents</h1>
<p>Plain Markdown files about the playroom.</p>
<ul>
<li><a href="README.md">README.md</a>: what the site is and how to drive it</li>
<li><a href="../llms.txt">llms.txt</a>: the short index</li>
<li><a href="../llms-full.txt">llms-full.txt</a>: everything in one file</li>
</ul>
<h2>One file per page</h2>
<ul>
{li}
</ul>
<p><a href="../">Back to the playroom</a></p>
</main>
</body>
</html>
"""


def absolute(src, text):
    return re.sub(r"\]\((?!https?:|#)([^)]+)\)", lambda m: f"]({urljoin(SITE + src, m.group(1))})", text)


def with_head_link(page):
    """The page with its one <link rel=alternate> right after <title>."""
    s = re.sub(r'<link rel="alternate" type="text/markdown"[^>]*>', "", read(page))
    link = f'<link rel="alternate" type="text/markdown" href="{posixpath.basename(page)}.md">'
    s, n = re.subn(r"</title>", "</title>" + link, s, count=1)
    need(n, f"<title> in {page}")
    return s


def build():
    files = {f"{page}.md": make() for page, (_, make) in PAGES.items()}
    files["agents/README.md"] = readme()
    files["agents/index.html"] = agents_page()
    files["agents/index.html.md"] = "# The playroom: for agents\n\nThe list of Markdown files is [README.md](README.md). The short index is [llms.txt](../llms.txt).\n"
    index = ["# The playroom", "", f"> {TAGLINE} A static site; everything runs in the browser.", "", "## For agents", "",
             f"- [agents/README.md]({SITE}agents/README.md): what the site is and how to drive it", "", "## Pages", ""]
    index += [f"- [{title}]({SITE}{page}.md)" for page, (title, _) in PAGES.items()]
    index += ["", "## Optional", "", f"- [llms-full.txt]({SITE}llms-full.txt): the README and every page file in one", ""]
    files["llms.txt"] = "\n".join(index)
    full = ["# The playroom (full text for agents)\n", absolute("agents/README.md", files["agents/README.md"])]
    for page in PAGES:
        full += ["\n---\n", absolute(f"{page}.md", files[f"{page}.md"])]
    files["llms-full.txt"] = "\n".join(full)
    for page in PAGES:
        files[page] = with_head_link(page)
    return files


def problems(files):
    bad = []
    for f in sorted(ROOT.rglob("*.html")):
        page = f.relative_to(ROOT).as_posix()
        if page.startswith("."):
            continue
        if not (ROOT / f"{page}.md").is_file():
            bad.append(f"no Markdown twin: {page}")
        if f'<link rel="alternate" type="text/markdown" href="{f.name}.md">' not in read(page):
            bad.append(f"no Markdown link in the head: {page}")
    # every generated file, and every page's own HTML (scripts and styles left out)
    texts = dict(files)
    for f in ROOT.rglob("*.html"):
        texts[f.relative_to(ROOT).as_posix()] = re.sub(r"(?s)<(script|style)\b.*?</\1>", "", f.read_text(encoding="utf-8"))
    for src, text in texts.items():
        for a, b in re.findall(r'\]\(([^)\s]+)\)|(?:href|src)="([^"]+)"', text):
            link = a or b
            if link.startswith("#") or (re.match(r"(?i)[a-z]+:", link) and not link.startswith(SITE)):
                continue
            target = link[len(SITE):] if link.startswith(SITE) else posixpath.join(posixpath.dirname(src), link)
            target = posixpath.normpath(re.split(r"[?#]", target)[0] or ".")
            path = ROOT / target
            if path.is_dir():
                path = path / "index.html"
            if not path.is_file() and target not in files:
                bad.append(f"dead link in {src}: {link}")
    return bad


def main():
    check = "--check" in sys.argv
    files = build()
    stale = []
    for name, text in files.items():
        path = ROOT / name
        if path.is_file() and path.read_text(encoding="utf-8") == text:
            continue
        if check:
            stale.append(f"out of date: {name} (run python3 tools/agents.py)")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
    bad = stale + problems(files)
    if bad:
        print("\n".join(bad))
        return 1
    pages = sum(1 for _ in ROOT.rglob("*.html"))
    print(f"{'agent files current' if check else 'agent files written'}: {pages} pages, each with a Markdown twin; no dead links")
    return 0


if __name__ == "__main__":
    sys.exit(main())
