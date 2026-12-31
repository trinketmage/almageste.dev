/**
 * Pointing a spacecraft with quaternions. The articles print the regions below as they are,
 * and tests/attitude.test.ts checks them against three.js.
 *
 * Conventions: quaternions are [w, x, y, z]; x points to right ascension 0, z to the north
 * celestial pole; the telescope looks along the body's x axis.
 */
// #region types
export type Vec3 = [x: number, y: number, z: number];
export type Quat = [w: number, x: number, y: number, z: number];
// #endregion

const RAD = Math.PI / 180;

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const normalize = <T extends number[]>(v: T): T => {
	const length = Math.hypot(...v);
	return v.map((c) => c / length) as T;
};

// #region direction
/** Unit vector towards a point of the sky, angles in degrees. */
export function direction(ra: number, dec: number): Vec3 {
	const a = ra * RAD;
	const d = dec * RAD;
	return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}
// #endregion

// #region multiply
/** Hamilton product: the rotation b, then the rotation a. */
export function multiply(a: Quat, b: Quat): Quat {
	const [aw, ax, ay, az] = a;
	const [bw, bx, by, bz] = b;
	return [
		aw * bw - ax * bx - ay * by - az * bz,
		aw * bx + ax * bw + ay * bz - az * by,
		aw * by - ax * bz + ay * bw + az * bx,
		aw * bz + ax * by - ay * bx + az * bw,
	];
}
// #endregion

// #region rotate
/** Turns v by q: the product q v q*, where v has no scalar part. */
export function rotate(q: Quat, v: Vec3): Vec3 {
	const [w, x, y, z] = q;
	const [, rx, ry, rz] = multiply(multiply(q, [0, ...v]), [w, -x, -y, -z]);
	return [rx, ry, rz];
}
// #endregion

// #region between
/** The shortest rotation carrying unit vector a onto unit vector b. */
export function between(a: Vec3, b: Vec3): Quat {
	const w = 1 + dot(a, b);
	if (w < 1e-9) {
		// Opposite directions: any perpendicular axis will do
		const helper: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
		return [0, ...normalize(cross(a, helper))];
	}
	return normalize([w, ...cross(a, b)] as Quat);
}
// #endregion

// #region slerp
/** Goes from a to b at a constant angular speed, t from 0 to 1. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
	let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
	// q and -q are the same attitude: take the one on the near side
	const sign = cos < 0 ? -1 : 1;
	cos = Math.min(1, cos * sign);

	const angle = Math.acos(cos);
	if (angle < 1e-6) return a;
	const from = Math.sin((1 - t) * angle) / Math.sin(angle);
	const to = (sign * Math.sin(t * angle)) / Math.sin(angle);
	return normalize(a.map((c, i) => from * c + to * b[i]) as Quat);
}
// #endregion

/** The attitude that points at (ra, dec) with the body's z axis on the north side. */
export function pointing(ra: number, dec: number): Quat {
	const a = (ra * RAD) / 2;
	const d = (dec * RAD) / 2;
	return multiply([Math.cos(a), 0, 0, Math.sin(a)], [Math.cos(d), 0, -Math.sin(d), 0]);
}

/** A turn about one axis of length 1, angle in degrees. */
export function about(axis: Vec3, angle: number): Quat {
	const half = (angle * RAD) / 2;
	const s = Math.sin(half);
	return [Math.cos(half), axis[0] * s, axis[1] * s, axis[2] * s];
}

/** The attitude given by three angles in degrees: yaw to the left, then pitch upwards, then roll about the nose. */
export const fromAngles = (yaw: number, pitch: number, roll: number): Quat => multiply(pointing(yaw, pitch), about([1, 0, 0], roll));

/** The angle of the single turn from one attitude to another, degrees. */
export const angleBetween = (a: Quat, b: Quat) =>
	(2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])))) / RAD;

export interface SkyPoint {
	ra: number;
	dec: number;
}

/** Signed difference between two right ascensions the short way round, degrees. */
export const raDelta = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** Where a two-angle mount looks when both angles advance evenly from one star to the other. */
export function mountDirection(from: SkyPoint, to: SkyPoint, t: number): Vec3 {
	return direction(from.ra + raDelta(from.ra, to.ra) * t, from.dec + (to.dec - from.dec) * t);
}

/** The two ways from one star to another, in numbers (degrees). */
export function compare(from: SkyPoint, to: SkyPoint) {
	const a = direction(from.ra, from.dec);
	const b = direction(to.ra, to.dec);
	const separation = Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
	const slew = between(a, b);

	const steps = 2000;
	let mountPath = 0;
	let highest = 0;
	let previous = a;
	for (let i = 0; i <= steps; i++) {
		const next = mountDirection(from, to, i / steps);
		mountPath += Math.hypot(...next.map((c, k) => c - previous[k]));
		previous = next;
		const [, , z] = rotate(slerp([1, 0, 0, 0], slew, i / steps), a);
		highest = Math.max(highest, Math.abs(z));
	}
	return {
		/** Angle between the stars, which is also the angle of the quaternion slew */
		separation: separation / RAD,
		/** Length on the sky of the path of the two-angle mount */
		mountPath: mountPath / RAD,
		/** How close to a pole the direct path comes, as a declination */
		highest: Math.asin(Math.min(1, highest)) / RAD,
	};
}
