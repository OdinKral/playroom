# The Pattern Room

> Endless patterns grown from a number: garden flowers, manuscript ivy, Celtic knots, circuits and more.

Web page: https://odinkral.github.io/playroom/patterns/

Wallpaper grown from one number. Every wall repeats without an edge; the same address grows the same wall.

## How to drive it

Address parameters go after `#`, joined with `&`, for example `https://odinkral.github.io/playroom/patterns/#s=celtic&n=42&v=page`.
Only the ones that differ from the start need writing.

| Parameter | What it sets | Values | Starts at |
|---|---|---|---|
| `s` | style | a key from the table below | flowers |
| `n` | the number the wall grows from | 0 to 999999 | 7 |
| `p` | colours | 0, 1, 2 ... in the order below | 0 |
| `v` | show it as | `wall`, `page` (manuscript page), `nine` (nine at once) | wall |
| `z` | size | 0.35 to 3 | 1 |
| `full` | fullness | 0 to 1 | .6 |
| `curl` | curl | 0 to 1 | .5 |
| `line` | line weight | 0.5 to 2 | 1 |
| `drift` | drift speed | 0 to 1 | 0 |

Keys, with the pattern focused: arrows move it, `+` or `=` zooms in, `-` zooms out. Pointer: drag to move, wheel or
pinch to zoom; in "nine at once", click one to open it. In the manuscript view the words can be typed in a box.

Buttons: Grow another, Go back, Show one tile, Start over, Tile SVG, Tile PNG, This picture, Copy link.

| Control | Kind | Limits or choices | Starts at |
|---|---|---|---|
| Grow another | button |  |  |
| Go back | button |  |  |
| Words for the page | text |  |  |
| Size | slider | .35 to 3, step .01 | 1 |
| Fullness | slider | 0 to 1, step .05 | .6 |
| Curl | slider | 0 to 1, step .05 | .5 |
| Line | slider | .5 to 2, step .05 | 1 |
| Drift | slider | 0 to 1, step .05 | 0 |
| Show one tile | button |  |  |
| Start over | button |  |  |
| Tile, SVG | button |  |  |
| Tile, PNG | button |  |  |
| This picture | button |  |  |
| Copy link | button |  |  |

## Styles

| Key | Style | Colours |
|---|---|---|
| `flowers` | Garden flowers | 0 Indigo, 1 Madder, 2 Parchment, 3 Woad and gold, 4 Neon garden |
| `ivy` | Manuscript ivy | 0 Vellum, 1 Royal blue, 2 Night city |
| `celtic` | Celtic knots | 0 Illuminated, 1 Night bronze, 2 Stone |
| `paisley` | Paisley | 0 Crimson shawl, 1 Midnight, 2 Tea and rose |
| `tribal` | Tribal ink | 0 Ink on paper, 1 Bone on black, 2 Jade glow |
| `circuit` | Circuit board | 0 Green board, 1 Neon, 2 Blueprint |
| `muertos` | Day of the Dead | 0 Midnight altar, 1 Turquoise, 2 Rosa |
| `relief` | Greek and Roman relief | 0 Marble, 1 Terracotta, 2 Black and red ware, 3 Bronze |
| `egypt` | Egyptian signs | 0 Papyrus, 1 Tomb ceiling, 2 Black and gold |
| `stars` | Islamic stars | 0 Tile blue, 1 Garden court, 2 Night glass |
| `waves` | Japanese waves | 0 Indigo sea, 1 Lacquer, 2 Moss |
| `deco` | Art Deco | 0 Emerald club, 1 Midnight, 2 Blush |

## What runs where

Everything runs in the browser; nothing is sent or stored. Downloads are made on your machine. Drift stops when the
system asks for reduced motion. Egyptian sign outlines come from Noto Sans Egyptian Hieroglyphs (SIL Open Font
License 1.1, `patterns/OFL.txt`).
