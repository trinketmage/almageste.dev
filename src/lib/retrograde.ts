/**
 * Where Mercury really is in our sky, and which way it is going. The planets run on tilted ellipses here,
 * from JPL's approximate elements for 1800 to 2050: https://ssd.jpl.nasa.gov/planets/approx_pos.html
 */
const DAY = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const RAD = Math.PI / 180;
/** Kilometres in the distance from the Earth to the Sun */
export const AU = 149_597_870.7;
/** The dates that the elements are good for */
export const YEARS = [1800, 2050] as const;

/** Half length (Earth = 1), eccentricity, tilt, mean longitude, perihelion and node, and how each changes in a century */
const ORBITS = {
	Mercury: [
		[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
		[0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
	],
	Earth: [
		[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
		[0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
	],
} as const;

/** From the Sun, in distances from the Earth to the Sun; the first two axes lie in the plane of the Earth's orbit */
function place(planet: keyof typeof ORBITS, date: Date): [number, number, number] {
	const centuries = (date.getTime() - J2000) / DAY / 36525;
	const [start, change] = ORBITS[planet];
	const [a, e, tilt, mean, perihelion, node] = start.map((value, i) => value + change[i] * centuries);
	const anomaly = ((mean - perihelion) % 360) * RAD;
	let angle = anomaly;
	for (let i = 0; i < 8; i++) angle -= (angle - e * Math.sin(angle) - anomaly) / (1 - e * Math.cos(angle)); // the equation of Kepler
	const [x, y] = [a * (Math.cos(angle) - e), a * Math.sqrt(1 - e * e) * Math.sin(angle)];
	const [w, n, i] = [(perihelion - node) * RAD, node * RAD, tilt * RAD];
	const [u, v] = [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)];
	return [u * Math.cos(n) - v * Math.cos(i) * Math.sin(n), u * Math.sin(n) + v * Math.cos(i) * Math.cos(n), v * Math.sin(i)];
}

/** Mercury from the Earth: its angle along the zodiac in degrees, from the equinox of 2000, and its distance in kilometres */
export function mercury(date: Date) {
	const earth = place('Earth', date);
	const [x, y, z] = place('Mercury', date).map((value, i) => value - earth[i]);
	return { longitude: (Math.atan2(y, x) / RAD + 360) % 360, distance: Math.hypot(x, y, z) * AU };
}

const longitude = (time: number) => mercury(new Date(time)).longitude;

// #region blame
/** Degrees a day among the stars, seen from the Earth */
export function pace(date: Date) {
	const noon = date.getTime();
	const before = longitude(noon - DAY / 2);
	const after = longitude(noon + DAY / 2);
	return ((after - before + 540) % 360) - 180;
}

/** Is Mercury in retrograde? */
export const isRetrograde = (date: Date) => pace(date) < 0;
// #endregion

/** When Mercury stops and turns between two days, one on each side of it */
function turn(from: number, to: number): Date {
	const first = isRetrograde(new Date(from));
	while (Math.abs(to - from) > 60_000) {
		const middle = (from + to) / 2;
		if (isRetrograde(new Date(middle)) === first) from = middle;
		else to = middle;
	}
	return new Date(to);
}

/** The time it goes backwards: the one that is on, or else the next */
export function stretch(date: Date): { start: Date; end: Date } {
	let time = date.getTime();
	while (!isRetrograde(new Date(time))) time += DAY;
	let [first, last] = [time, time];
	while (isRetrograde(new Date(first))) first -= DAY;
	while (isRetrograde(new Date(last))) last += DAY;
	return { start: turn(first, first + DAY), end: turn(last - DAY, last) };
}

/** All of them that start in a year */
export function stretches(year: number) {
	const found = [];
	for (let next = stretch(new Date(Date.UTC(year, 0, 1))); next.start.getUTCFullYear() <= year; next = stretch(new Date(next.end.getTime() + 5 * DAY)))
		if (next.start.getUTCFullYear() === year) found.push(next);
	return found;
}

/** The part of all days on which it goes backwards. Its dance with the Earth repeats after 46 years */
export function share(): number {
	const days = Math.round(46 * 365.25);
	let count = 0;
	for (let i = 0; i < days; i++) if (isRetrograde(new Date(Date.UTC(2000, 0, 1) + i * DAY))) count++;
	return count / days;
}

const [MERCURY, CAR] = [3.301e23, 1500]; // kilograms
/** Metres to a parked car that pulls on you as hard as Mercury does from a distance in kilometres */
export const car = (distance: number) => distance * 1000 * Math.sqrt(CAR / MERCURY);
