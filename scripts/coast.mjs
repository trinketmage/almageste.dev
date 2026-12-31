/**
 * Writes src/data/coast.json: the coastlines of the world, from Natural Earth's 1:110 million map
 * (public domain), rounded to a tenth of a degree. Run it only to change that: `node scripts/coast.mjs`
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_coastline.geojson';

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE}: ${response.status}`);
const { features } = await response.json();

// Each line is [longitude, latitude, longitude, latitude, …] in degrees
const lines = features.map(({ geometry }) => geometry.coordinates.flatMap((point) => point.map((n) => Number(n.toFixed(1)))));

writeFileSync(new URL('../src/data/coast.json', import.meta.url), `[\n${lines.map((line) => JSON.stringify(line)).join(',\n')}\n]\n`);
console.log(`${lines.length} coastlines`);
