/** The paths of the planets, seen from the Earth, from the Sun or from any place on the way between them. */
import { meanLongitude, period, type Planet } from './planets.ts';

const YEAR = 365.25;

export interface Wanderer {
	name: Planet | 'Sun';
	/** Radians a year, and the angle in the year 0 of the scene */
	speed: number;
	start: number;
	/** Distance from the Sun, where the Earth's is 1 */
	radius: number;
	/** Drawn at this scale: the outer planets would leave no room for the others */
	scale: number;
	/** Years of its path that are drawn */
	trail: number;
}

const SCALES: Partial<Record<Planet, number>> = { Jupiter: 0.62, Saturn: 0.47 };
/** Long enough for each path to close, or nearly: Venus takes 8 years, Mars 15, Saturn 29 */
const TRAILS: Partial<Record<Wanderer['name'], number>> = { Mercury: 1, Venus: 8, Mars: 15, Jupiter: 11.86, Saturn: 29.46 };

/** The Sun and the planets Ptolemy knew, and the Earth, as they stand on average on a date */
export function wanderers(date: Date): Wanderer[] {
	const names = ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn'] as const;
	return names.map((name) => {
		const look = { scale: SCALES[name as Planet] ?? 1, trail: TRAILS[name] ?? 1 };
		if (name === 'Sun') return { name, speed: 0, start: 0, radius: 0, ...look };
		const years = period(name) / YEAR;
		return {
			name,
			speed: (2 * Math.PI) / years,
			start: (meanLongitude(name, date) * Math.PI) / 180,
			radius: (period(name) / period('Earth')) ** (2 / 3), // Kepler's third law
			...look,
		};
	});
}

// #region seen
type Body = Pick<Wanderer, 'speed' | 'start' | 'radius'>;
const around = ({ speed, start, radius }: Body, time: number) => {
	const angle = start + speed * time;
	return [radius * Math.cos(angle), radius * Math.sin(angle)];
};

/** Where a body is seen from the Earth (1), the Sun (0) or between them */
export function seen(body: Body, earth: Body, time: number, from: number) {
	const [x, y] = around(body, time);
	const [ex, ey] = around(earth, time);
	return [x - from * ex, y - from * ey];
}
// #endregion

/** Whether a body goes round the other way, seen from there */
export function backwards(body: Body, earth: Body, time: number, from: number): boolean {
	const [x, y] = seen(body, earth, time, from);
	const [nextX, nextY] = seen(body, earth, time + 1e-5, from);
	return x * nextY - y * nextX < 0;
}
