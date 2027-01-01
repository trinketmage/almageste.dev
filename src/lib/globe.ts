/** Distances on a globe. The great circle page prints the region below, and tests/globe.test.ts checks it. */
import { cross, direction, dot } from './attitude.ts';

/** In degrees */
export type Place = [latitude: number, longitude: number];

// #region distance
/** From one place to another, in km on the Earth. */
export function distance(from: Place, to: Place, radius = 6371): number {
	const a = direction(from[1], from[0]);
	const b = direction(to[1], to[0]);
	return radius * Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
}
// #endregion

/** The distance along a circle of latitude, the one halfway between the two places. */
export function alongParallel(from: Place, to: Place, radius = 6371): number {
	const rad = Math.PI / 180;
	const turn = Math.abs(((to[1] - from[1] + 540) % 360) - 180) * rad;
	return radius * turn * Math.cos(((from[0] + to[0]) / 2) * rad);
}
