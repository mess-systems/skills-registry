---
name: research-visuals
description: Turns verified evidence into subtractive charts, timelines and architecture diagrams for mess.systems posts and reports. Renders standalone HTML with inline CSS and SVG to a 2x PNG in headless Chrome or Chromium, and exports clean SVG. Keeps tables native. Use after the facts are checked, when a visual explains more than prose.
license: Apache-2.0
compatibility: Any agent with file access and headless Google Chrome or Chromium. No image generation model and no API key are needed.
metadata:
  author: mess.systems
  upstream: https://github.com/google-gemini/demolab/tree/main/skills/research-visuals
  upstream-version: "1.0.0"
  version: "1.0.0"
---

# Research visuals

Turn verified evidence into subtractive visuals: start with one unboxed subject at full scale and add framing only when removing it breaks understanding. This skill keeps only the autonomous HTML and SVG path of the upstream skill. See [NOTICE](NOTICE) for attribution and changes.

## Restraint and routing

Emit 0 visuals on text-only asks and stop, 0 to 2 on text-first topics, and 2 to 4 distinct visual families otherwise. Use only facts that are already verified in the source material. Never invent numbers, dates, versions or labels to fill a chart.

- **Tables and spec matrices:** write native Markdown or HTML. Never render a table as a PNG.
- **Charts, exact data, timelines, architecture diagrams and software flows:** author standalone HTML with inline CSS and inline SVG, with no external URLs, fonts, scripts or matplotlib. Render at 2x with headless Chrome or Chromium. Commands, viewport sizes and tokens are in [references/mess-systems-brand.md](references/mess-systems-brand.md).
- **Blog figures:** also export a clean standalone SVG (`visuals/01_<slug>.svg`) with the same inline styles, so the figure stays sharp and theme-aware.
- **Topics that need photography, cutaways or generated illustration:** do not generate images. Redraw the idea as an HTML/SVG schematic, or leave it to prose.

## Subtractive craft

- **Surface:** one uniform flat ground across the post. Default to the light mess.systems theme, paper `#FAF9F6`. Use the dark theme, `#111418`, only for the dark mode of the site or when asked. Separate groups with whitespace or quiet hairlines.
- **No chrome:** skip card boxes, tinted panels, shadows, gradients, accent borders, subtitles, all-caps kickers, decorative pills, figure numbers and in-canvas source footers.
- **One accent:** neutral grays for supporting elements and one signal red `#E5482D` for the single focal takeaway. Add a second hue only when multi-series data requires it.
- **Type and labels:** at most one concise, declarative sentence-case heading. Set text in IBM Plex Sans with tabular numerals (`font-variant-numeric: tabular-nums`), proper Unicode subscripts and superscripts, and IBM Plex Mono only for literal code, commands and identifiers. Put a solid ground halo behind text that crosses lines. Label bars, endpoints and nodes directly and show each metric once.
- **Copy:** literal, concise, free of buzzwords, raw slugs, nested parentheses and em dashes. Pair raw numbers beside multipliers, prefer aligned small multiples over dual axes, keep ticks uniform unless labeled log or broken, and do not duplicate an adjacent table.
- **Brand mark:** the `m.` mark in a corner is optional. Add it only for standalone figures shared outside the site.

## Files, audit and embedding

- Keep HTML sources (`visuals/01_<slug>.html`), SVG exports and final PNGs directly inside `visuals/`.
- Run a subtraction pass: cut unneeded marks and enlarge the subject.
- Open every final PNG and check spelling, arrow directions, ticks, legend colors, units, clipping, overlapping text and verbatim match against the notes and prose. Fix once, simplify, or drop the visual.
- Embed kept PNGs in the post with relative paths (`![Declarative title](visuals/01_<slug>.png)`).
- On mess.systems every source goes in the caption under the image as clickable Markdown links, for example `*Sources: [skills-registry](https://github.com/mess-systems/skills-registry), [agentgateway](https://agentgateway.dev/)*`. Do not leave sources as plain text.
