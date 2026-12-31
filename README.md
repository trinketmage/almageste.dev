# Almageste

An encyclopedia of mathematics, code, space and habitats, worked out in the browser. Published at [almageste.dev](https://almageste.dev).

Built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). Formulas are rendered by KaTeX at build time. Interactive demos use Three.js and load only when they come on screen.

## Commands

| | |
| --- | --- |
| `npm run dev` | Work on the site at `localhost:4321` |
| `npm run ci` | Type-check, test and build, as the deploy does |
| `npm run preview` | Serve the last build. Search only works here, not in `dev` |

Every push to `main` runs `npm run ci` and publishes the result to GitHub Pages.

## Add an article

Create `src/content/docs/my-article.mdx`. The file name is its address: `/my-article/`.

```yaml
---
title: My article
description: One sentence, shown on the home page and in search results.
domains: [space, habitats]
prerequisites: [quaternions]
related: [quaternions]
---
```

- `domains` puts the article in the sidebar and on the home page, under each domain it names: `core`, `aesthetics`, `space` or `habitats`.
- `prerequisites` and `related` take file names. The build stops if one does not exist.
- Write formulas as `$inline$` or between `$$` lines.
- To print code that is tested, mark it with `// #region name` in `src/lib` and show it with `region()`. See `quaternions.mdx`.

## Add a demo

A demo has two parts: a component that holds the page elements and waits for the reader to scroll (`src/components/StarTracker.astro`), and a module with the scene (`src/demos/star-tracker.ts`). Keep the mathematics in `src/lib`, where tests can reach it.

## Add a language

1. Add it to `src/locales.mjs`.
2. Translate the labels: copy `src/content/i18n/en.json` to `fr.json`.
3. Put translated pages in `src/content/docs/fr/`, under the same file names.

English addresses do not change. Pages without a translation show the English text with a notice. The text inside demos and the link on the home page are still written in English only.

## Credits

Star positions come from the Hipparcos catalogue (ESA, 1997), through [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn ([BSD licence](public/licenses/d3-celestial.txt)). `node scripts/stars.mjs` regenerates `src/data/stars.json`.
