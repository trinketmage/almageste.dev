# Almageste

An interactive encyclopedia of mathematics, code, astronomy, space and habitats. Published at [almageste.dev](https://almageste.dev).

Built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). Formulas are rendered by KaTeX at build time. Interactive demos use Three.js and load only when they come on screen.

## Commands

| | |
| --- | --- |
| `npm run dev` | Work on the site at `localhost:4321` |
| `npm run ci` | Type-check, test and build, as the deploy does |
| `npm run preview` | Serve the last build. Searching the text of articles only works here, not in `dev` |

Every push to `main` runs `npm run ci` and publishes the result to GitHub Pages.

## Add an article

Create `src/content/docs/my-article.mdx`. The file name is its address: `/my-article/`.

```yaml
---
title: My article
searchTitle: My article, and the question it answers
description: One sentence, shown on the home page and in search results.
domains: [space, habitats]
prerequisites: [quaternions]
related: [quaternions]
---
```

- `searchTitle` is optional: the title in search results, in the words people type. Google shows about 60 characters.
- `domains` puts the article in the sidebar and on the home page, under each domain it names: `core`, `aesthetics`, `space` or `habitats`.
- `prerequisites` and `related` take file names, such as `quaternions` or `encyclopedia/quaternion`. The build stops if one does not exist.
- Write formulas as `$inline$` or between `$$` lines.
- To print code that is tested, mark it with `// #region name` in `src/lib` and show it with `region()`. See `quaternions.mdx`.

## Add a definition

The [encyclopedia page](https://almageste.dev/encyclopedia/) looks up words. Each word is a short page in `src/content/docs/encyclopedia/`, such as `quaternion.mdx`:

```yaml
---
title: Quaternion
description: One or two sentences that say what it is. This is the definition shown in the results and at the top of the page.
aliases: [unit quaternion, versor]
wikipedia: https://en.wikipedia.org/wiki/Quaternion
domains: [core, space]
related: [quaternions]
---
```

- `aliases` are other words that lead to it. Plurals and accents are handled, and so are questions such as “What is a quaternion?”.
- `wikipedia` is optional: the full address of the page on the same subject. For a word with no definition, the page offers a Wikipedia search.
- Articles link to it by themselves: the build turns the first mention of the word or an alias in each section into a link, and resting the pointer on it shows the definition. Aliases of up to three letters, such as `RA`, have to match exactly.
- Definitions do not appear in the sidebar or on the home page. Searches also find the articles that use the word.

## Add a person

Somebody is a definition too, in `src/content/docs/encyclopedia/`, with more in the frontmatter:

```yaml
person: { name: Κλαύδιος Πτολεμαῖος, language: grc, born: about 100, died: about 170 }
template: splash
```

- `name` is their name in their own language, and `language` its code. Dates are written as they should be read: `about 100`, or `384 BC`.
- The [People page](https://almageste.dev/people/) lists everybody who has a `person`, the earliest first, with the picture `src/pictures/encyclopedia/<name>.jpg`.
- Every person opens on a WebGPU scene of their own, made from their work. It takes two files with the name of the page: `src/components/people/Ptolemy.astro`, with its colours and controls, and `src/demos/people/ptolemy.ts`, with the scene. `Stage.astro` and `stage.ts`, next to them, hold what the scenes share: the layout, the camera, the glow, the pause, and WebGL 2 where there is no WebGPU. Where there is no graphics card at all, as on the computers of Google that read and measure pages, the picture of the person takes the place of the scene. A test checks that each person has both files.
- For a name that means several people or things, such as Kepler, use the full name as the title, or every mention of the word becomes a link to the person.

## Search engines and social networks

Every page gets its metadata from its frontmatter, with nothing else to fill in:

- `src/routeData.ts` writes the title, the description and the tags that social networks read, and `src/lib/seo.ts` describes the page as [linked data](https://schema.org): dates, author, breadcrumbs and, for a definition, its term or its person.
- `src/lib/card.ts` draws the picture shown with a link to the page, `/cards/my-article.jpg`. It shows the star chart, or `src/pictures/my-article.jpg` if there is one, 630 × 630 pixels.
- The dates, in the sitemap and under each article, are those of its first and last commit. A page that is not committed yet has none.

## Add a demo

A demo has two parts: a component that holds the page elements and waits for the reader to scroll (`src/components/StarTracker.astro`), and a module with the scene (`src/demos/star-tracker.ts`). `WhyQuaternions.astro` does the same for an explanation in steps. Keep the mathematics in `src/lib`, where tests can reach it.

## Add a language

1. Add it to `src/locales.mjs`.
2. Translate the labels: copy `src/content/i18n/en.json` to `fr.json`. `encyclopedia.ignore` lists the words that turn a word into a question.
3. Put translated pages in `src/content/docs/fr/`, under the same file names.

English addresses do not change. Pages without a translation show the English text with a notice. The text inside demos and the links on the home page are still written in English only.

## Credits

Star positions come from the Hipparcos catalogue (ESA, 1997), through [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn ([BSD licence](public/licenses/d3-celestial.txt)). `node scripts/stars.mjs` regenerates `src/data/stars.json`.

The coastlines in Stuck on Earth and in Latitude or longitude first? come from [Natural Earth](https://www.naturalearthdata.com), which is in the public domain. `node scripts/coast.mjs` regenerates `src/data/coast.json`.

The model on the Orrery page is [The Orrery](https://sketchfab.com/3d-models/the-orrery-3f9ba062d53c43a8b019b5d0ad063c81) by Amatsukast, under [CC BY-NC-SA 4.0](public/licenses/orrery.txt): it may only be used while the site is not commercial. Its picture, `src/pictures/encyclopedia/orrery.jpg`, comes under the same licence. The motions of the planets come from [JPL's approximate elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html).

The picture of the Almagest page, `src/pictures/encyclopedia/almagest.jpg`, is a detail of a ninth-century manuscript, [Grec 2389, folio 54r](https://essentiels.bnf.fr/fr/image/7f14dd9c-40d8-4277-8579-80ee346d45b6-almageste-ptolemee). Source: Bibliothèque nationale de France. Its [terms](https://www.bnf.fr/fr/reproduction-des-documents) make it free to use, with the source named, while the site is not commercial.

The two drawings on Ptolemy's page, in `src/pictures/engravings/`, are in the public domain. Kepler's Mars comes from a copy of [Astronomia nova](https://archive.org/details/Astronomianovaa00Kepl/page/n47) (1609) at the Smithsonian Libraries, and Ferguson's Venus and Mercury from a copy of [Astronomy Explained](https://archive.org/details/b30501349/page/n85) (1770) in the [Wellcome Collection](https://wellcomecollection.org).
