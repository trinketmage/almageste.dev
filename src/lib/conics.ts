/**
 * A cone cut by a plane. Its tip is at 0, its axis is upright, and every line on it leans by LEAN.
 * The plane goes through one fixed place on the cone, and tilts about it.
 */
const RAD = Math.PI / 180;

/** Degrees between the axis and the lines of the cone */
export const LEAN = 30;
/** How high the fixed place is */
export const PIVOT = 0.9;

// #region cut
/**
 * How far from the tip the plane meets one line of the cone, the line at
 * an angle round the axis. Below zero it is on the other half of the cone.
 */
export function cut(around: number, tilt: number) {
	const [lean, slope] = [LEAN * RAD, tilt * RAD];
	const [up, along] = [Math.cos(slope), Math.sin(slope)];
	const height = PIVOT * (up + along * Math.tan(lean));
	const [rise, reach] = [Math.cos(lean), Math.sin(lean)];
	return height / (up * rise + along * reach * Math.cos(around));
}

/** 0 for a circle, 1 for a parabola, more for a hyperbola */
export const eccentricity = (tilt: number) =>
	Math.sin(tilt * RAD) / Math.cos(LEAN * RAD);
// #endregion

export type Curve = 'Circle' | 'Ellipse' | 'Parabola' | 'Hyperbola';

export function curve(tilt: number): Curve {
	const e = eccentricity(tilt);
	if (e < 1e-3) return 'Circle';
	if (Math.abs(e - 1) < 1e-3) return 'Parabola';
	return e < 1 ? 'Ellipse' : 'Hyperbola';
}

/** A place on the cone: how far along a line, and which line */
export function onCone(along: number, around: number): [number, number, number] {
	const out = along * Math.sin(LEAN * RAD);
	return [out * Math.cos(around), along * Math.cos(LEAN * RAD), out * Math.sin(around)];
}
