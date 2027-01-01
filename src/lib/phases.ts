/** Venus seen from the Earth, with either of them at the centre, for the page about heliocentrism. */
import { period } from './planets.ts';

/** The orbit of Venus, where the Earth's has a radius of 1. By the third law of Kepler. */
export const VENUS = (period('Venus') / period('Earth')) ** (2 / 3);

/** Ptolemy keeps Venus nearer than the Sun. At this scale its circles just fit. */
export const PTOLEMY = 1 / (1 + VENUS);

// #region phases
/** Venus, with the Earth at (0, 0) and the Sun at (1, 0) */
export function venus(angle: number, scale: number) {
	const x = 1 + VENUS * Math.cos(angle);
	const y = VENUS * Math.sin(angle);
	// A scale of 1 is the real one. Any other gives the same direction.
	return [scale * x, scale * y];
}

/** How much of it we see lit by the Sun: 0 is none, 1 is full */
export function lit([x, y]: number[]) {
	const earth = Math.hypot(x, y);
	const sun = Math.hypot(x - 1, y);
	return (1 + (earth ** 2 + sun ** 2 - 1) / (2 * earth * sun)) / 2;
}
// #endregion

/** Metres to a coin two centimetres wide that looks as large as an angle in seconds of arc */
export const coin = (seconds: number) => 0.02 / ((seconds / 3600) * (Math.PI / 180));
