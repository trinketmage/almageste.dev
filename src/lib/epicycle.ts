/** Points carried by circles on circles, for the page about epicycles. */
import { period } from './planets.ts';

// #region place
/** The period is the time of one turn, and start an angle in radians */
type Circle = { radius: number; period: number; start?: number };

/** Each circle carries the centre of the next, and the last a point */
export function place(circles: Circle[], time: number): [number, number] {
	let x = 0;
	let y = 0;
	for (const { radius, period, start = 0 } of circles) {
		const angle = start + (2 * Math.PI * time) / period;
		x += radius * Math.cos(angle);
		y += radius * Math.sin(angle);
	}
	return [x, y];
}
// #endregion

/** Ptolemy's two circles for Mars, in days, without the equant. At time 0 Mars is at its nearest. */
export const MARS: [Circle, Circle] = [
	{ radius: 60, period: period('Mars') },
	{ radius: 39.5, period: period('Earth'), start: Math.PI },
];

/** Time between two stretches of backward motion */
export const between = ([large, small]: [Circle, Circle]) => 1 / (1 / small.period - 1 / large.period);

/** How long the point goes backwards each time, seen from the centre of the large circle */
export function backwards(circles: [Circle, Circle]): number {
	const [R, r] = circles.map(({ radius }) => radius);
	const [A, a] = circles.map(({ period }) => 1 / period);
	// The angle between the two radii at which the point seems to stop
	const cosine = -(R * R * A + r * r * a) / (R * r * (A + a));
	return cosine <= -1 ? 0 : between(circles) * (1 - Math.acos(cosine) / Math.PI);
}
