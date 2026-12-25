# mess.systems brand reference for research-visuals

Tokens follow the mess.systems brand. Use them for every visual made with this skill.

## Color tokens

| Role | Light (default) | Dark (site dark mode) |
|---|---|---|
| Ground | `#FAF9F6` paper | `#111418` |
| Primary text | `#1F2328` graphite | `#E6E8EB` |
| Secondary text | `#59636E` | `#9AA4AF` |
| Hairlines, arrows | `#D8DEE4` | `#2D333B` |
| Accent, one per visual | `#E5482D` signal red | `#E5482D` signal red |

Rules:

- One flat ground. No cards, tinted panels, shadows, gradients or decorative borders.
- One accent per visual, on the single focal element. Everything else stays neutral.
- Hairlines are 1 to 1.5 px. Arrows are thin lines with a small open or filled head in the line color.

## Typography

- Text: `IBM Plex Sans`, fallback `system-ui, sans-serif`.
- Literal code, commands, identifiers and versions: `IBM Plex Mono`, fallback `ui-monospace, monospace`.
- Numbers: `font-variant-numeric: tabular-nums`.
- Suggested sizes on a 960 px wide canvas: heading 28 px semibold, node labels 18 px medium, secondary labels 14 px regular.
- Install the fonts locally if they are missing; do not load fonts from a URL.

## Canvas sizes

| Use | Viewport (CSS px) | PNG at 2x |
|---|---|---|
| Desktop, wide diagram | `960x540` | `1920x1080` |
| Desktop, chart or taller diagram | `960x640` | `1920x1280` |
| Mobile variant | `480x600` or `480x480` | `960x1200` or `960x960` |

Set `html, body { margin: 0; width: <w>px; height: <h>px; }` and keep at least 40 px of padding. Make a mobile variant only when the desktop figure is unreadable on a narrow screen: fewer labels, larger type, vertical flow.

## Render commands

PNG at 2x:

```bash
google-chrome --headless=new --disable-gpu --no-sandbox --force-device-scale-factor=2 \
  --hide-scrollbars --window-size=960,540 \
  --screenshot=visuals/01_<slug>.png "file://$PWD/visuals/01_<slug>.html"
```

`chromium` or `chromium-browser` work with the same flags when `google-chrome` is not installed.

Clean SVG export for the blog: copy the inline `<svg>` from the HTML into its own file, add `xmlns="http://www.w3.org/2000/svg"`, `width`, `height` and `viewBox`, and inline the font family and colors as attributes or a `<style>` block inside the SVG. Keep text as `<text>`, not outlines.

## Dark variant

Duplicate the HTML, swap the ground, text, secondary text and line colors for the dark column, keep the accent `#E5482D`, and save as `01_<slug>-dark`. Use the dark PNG only where the page shows dark mode.

## Captions on mess.systems

Under the image, list sources as clickable Markdown links:

```markdown
![Skills move from Git to the IDE through signed releases](visuals/01_skills-pipeline.png)
*Sources: [mess-systems/skills-registry](https://github.com/mess-systems/skills-registry), [research-visuals](https://github.com/google-gemini/demolab/tree/main/skills/research-visuals)*
```
