/**
 * Collisions in one layer of low Earth orbit, 200 km thick. Satellites and fragments are treated like the
 * molecules of a gas: spread evenly, and crossing in every direction. Satellites do not steer away.
 */
const EARTH = 6371; // km
const THICKNESS = 200; // km
const YEAR = 3.156e7; // seconds
const SPEED = 10; // km/s, the average at which objects meet in low orbit (NASA)
const MASS = 1000; // kg, one satellite
const AREA = 10; // m², what one satellite shows
const SMALLEST = 0.1; // m, the smallest fragment counted, about the smallest that is tracked
/** Share of those fragments that weigh the 0.8 kg it takes to break up a satellite of one tonne: 40 J per gram, in NASA's model */
const HEAVY = 0.16;
const STEP = 0.1; // years
export const YEARS = 200;

/** Years a fragment stays up, by height in km. NASA: several years below 600, centuries at 800, 1,000 or more above 1,000. */
export const LIFETIME = { 550: 5, 800: 200, 1000: 1000 } as const;
export type Height = keyof typeof LIFETIME;

export const volume = (height: number) => 4 * Math.PI * (EARTH + height) ** 2 * THICKNESS;

// #region breakup
/** Fragments longer than `size` metres, when `mass` kilograms break up */
export const breakup = (mass: number, size: number) =>
	0.1 * mass ** 0.75 * size ** -1.71;
// #endregion

// #region rates
/** How many fragments should hit something that shows `area` square metres */
export const hits = (fragments: number, height: Height, area: number, years = 1) =>
	(fragments * area * 1e-6 * SPEED * YEAR * years) / volume(height);

/** Collisions to expect in a year */
export function rates(satellites: number, fragments: number, height: Height) {
	const pairs = (satellites * (satellites - 1)) / 2;
	return {
		// They touch with their centres two radii apart: a target four times larger
		betweenSatellites: hits(pairs, height, 4 * AREA),
		withFragments: hits(fragments, height, AREA) * satellites * HEAVY,
	};
}
// #endregion

// #region critical
/** The number of satellites at which each collision leads, on average, to one more */
export function critical(height: Height) {
	const perSatellite = rates(1, breakup(MASS, SMALLEST), height).withFragments;
	return 1 / (perSatellite * LIFETIME[height]);
}
// #endregion

export interface Settings {
	height: Height;
	satellites: number;
	/** Satellites taken down on purpose, per year */
	removed: number;
}
export interface Collision {
	year: number;
	/** Satellites destroyed: 2, or 1 when a fragment did it */
	destroyed: 1 | 2;
	fragments: number;
}
/** What is in orbit after each step */
export interface Moment {
	satellites: number;
	fragments: number;
	collisions: number;
}
export interface Run {
	collisions: Collision[];
	moments: Moment[];
}

/** Random numbers from 0 to 1 that are the same for the same seed (mulberry32) */
export function generator(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

/** How often something happens that is expected `mean` times */
function happens(mean: number, random: () => number) {
	const limit = Math.exp(-mean);
	let count = 0;
	for (let left = random(); left > limit; left *= random()) count++;
	return count;
}

// #region simulate
/** Two hundred years, a tenth of a year at a time. The same seed gives the same history. */
export function simulate({ height, satellites, removed }: Settings, seed: number): Run {
	const random = generator(seed);
	const collisions: Collision[] = [];
	const moments: Moment[] = [{ satellites, fragments: 0, collisions: 0 }];
	let fragments = 0;
	for (let step = 1; step <= YEARS / STEP; step++) {
		const year = step * STEP;
		fragments *= Math.exp(-STEP / LIFETIME[height]);
		satellites -= Math.floor(year * removed) - Math.floor((year - STEP) * removed);
		satellites = Math.max(0, satellites);

		const expected = rates(satellites, fragments, height);
		const collide = (destroyed: 1 | 2, mean: number) => {
			for (let n = happens(mean * STEP, random); n > 0 && satellites >= destroyed; n--) {
				const made = Math.round(breakup(destroyed * MASS, SMALLEST));
				satellites -= destroyed;
				fragments += made;
				collisions.push({ year, destroyed, fragments: made });
			}
		};
		collide(2, expected.betweenSatellites);
		collide(1, expected.withFragments);
		moments.push({ satellites, fragments, collisions: collisions.length });
	}
	return { collisions, moments };
}
// #endregion

/** For comparison: a ship on its way out, which crosses the layer in two minutes, and a station that stays in it for a year */
export const SHIP = { area: 100, years: 2 / 60 / 24 / 365.25 };
export const STATION = { area: 1000, years: 1 };

/** What is in orbit in a given year of a run */
export const at = (run: Run, year: number) => run.moments[Math.min(run.moments.length - 1, Math.round(year / STEP))];

/** The average end of several runs */
export function average(settings: Settings, runs = 100) {
	const ends = Array.from({ length: runs }, (_, seed) => at(simulate(settings, seed), YEARS));
	const mean = (key: keyof Moment) => ends.reduce((sum, end) => sum + end[key], 0) / runs;
	return { satellites: mean('satellites'), fragments: mean('fragments'), collisions: mean('collisions') };
}

type Vector = readonly [number, number, number];
/** A circular orbit: where it crosses the equator going north, its tilt, and the angle travelled since then (radians) */
export interface Orbit {
	node: number;
	tilt: number;
	along: number;
}

/** The point on an orbit, as a vector of length 1 with the north pole on z */
export function place({ node, tilt, along }: Orbit): Vector {
	const [c, s] = [Math.cos(along), Math.sin(along)];
	return [
		Math.cos(node) * c - Math.sin(node) * s * Math.cos(tilt),
		Math.sin(node) * c + Math.cos(node) * s * Math.cos(tilt),
		s * Math.sin(tilt),
	];
}

/** The orbit of a given tilt that passes over a point, going north or south. A tilt too small to get there is raised. */
export function through([x, y, z]: Vector, tilt: number, north: boolean): Orbit {
	const latitude = Math.asin(Math.max(-1, Math.min(1, z)));
	const reach = Math.max(Math.abs(latitude), Math.min(Math.PI - Math.abs(latitude), tilt));
	const rise = Math.asin(Math.max(-1, Math.min(1, z / Math.sin(reach) || 0)));
	const along = north ? rise : Math.PI - rise;
	const from = Math.atan2(Math.sin(along) * Math.cos(reach), Math.cos(along));
	return { node: Math.atan2(y, x) - from, tilt: reach, along };
}
