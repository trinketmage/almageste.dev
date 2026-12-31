/**
 * Writes src/data/stars.json: the naked-eye stars down to magnitude 4.6, from the Hipparcos
 * positions packaged by d3-celestial. Run it only to change the limit: `node scripts/stars.mjs`
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/stars.6.json';
const LIMIT = 4.6;

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE}: ${response.status}`);
const { features } = await response.json();

// [Hipparcos number, right ascension (deg), declination (deg), magnitude, B-V colour index]
const stars = features
	.filter((star) => star.properties.mag < LIMIT)
	.sort((a, b) => a.properties.mag - b.properties.mag)
	.map(({ id, geometry: { coordinates: [ra, dec] }, properties: { mag, bv } }) =>
		[id, Number(((ra + 360) % 360).toFixed(4)), dec, mag, Number(bv) || 0]);

writeFileSync(new URL('../src/data/stars.json', import.meta.url), `[\n${stars.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`);
console.log(`${stars.length} stars brighter than ${LIMIT}`);
