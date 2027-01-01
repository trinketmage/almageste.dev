import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curve, cut, eccentricity, LEAN, onCone, PIVOT } from '../src/lib/conics.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const RAD = Math.PI / 180;
const out = PIVOT * Math.tan(LEAN * RAD);

test('every point of the cut is on the plane, which goes through the fixed place', () => {
	for (const tilt of [0, 20, 45, 59, 75, 90]) {
		for (let around = 0; around < 6.28; around += 0.37) {
			const [x, y] = onCone(cut(around, tilt), around);
			near(Math.sin(tilt * RAD) * (x - out) + Math.cos(tilt * RAD) * (y - PIVOT), 0, 1e-9);
		}
		near(onCone(cut(0, tilt), 0)[1], PIVOT, 1e-12);
	}
});

test('the four curves, in the order the plane meets them', () => {
	assert.deepEqual([0, 30, 60, 90].map(curve), ['Circle', 'Ellipse', 'Parabola', 'Hyperbola']);
	near(eccentricity(60), 1, 1e-12);
});

test('only a hyperbola reaches the other half of the cone', () => {
	const sides = (tilt: number) => new Set(Array.from({ length: 90 }, (_, i) => Math.sign(cut(i * 4 * RAD + 0.01, tilt)))).size;
	assert.deepEqual([0, 30, 59, 61, 90].map(sides), [1, 1, 1, 2, 2]);
});

test('the eccentricity is that of the curve itself, measured on its points', () => {
	for (const tilt of [15, 35, 50]) {
		const near0 = onCone(cut(0, tilt), 0);
		const far = onCone(cut(Math.PI, tilt), Math.PI);
		const long = Math.hypot(near0[0] - far[0], near0[1] - far[1]) / 2;
		const wide = Math.max(...Array.from({ length: 20000 }, (_, i) => onCone(cut((i * Math.PI) / 20000, tilt), (i * Math.PI) / 20000)[2]));
		near(Math.sqrt(1 - (wide / long) ** 2), eccentricity(tilt), 1e-5);
	}
});
