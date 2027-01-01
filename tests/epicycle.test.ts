import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backwards, between, MARS, place } from '../src/lib/epicycle.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const bearing = (time: number) => {
	const [x, y] = place(MARS, time);
	return Math.atan2(y, x);
};

test('Mars is at its nearest at time 0, and at its farthest half a cycle later', () => {
	near(Math.hypot(...place(MARS, 0)), 60 - 39.5, 1e-9);
	near(Math.hypot(...place(MARS, between(MARS) / 2)), 60 + 39.5, 1e-9);
	near(between(MARS), 780, 0.5);
});

test('the length of the backward motion is the one the positions show', () => {
	const half = backwards(MARS) / 2;
	const turn = (time: number) => bearing(time + 0.01) - bearing(time - 0.01);
	near(half * 2, 72, 2); // the average in the sky
	assert.ok(turn(0) < 0 && turn(half - 0.1) < 0 && turn(-half + 0.1) < 0, 'backwards inside');
	assert.ok(turn(half + 0.1) > 0 && turn(-half - 0.1) > 0, 'forwards outside');
});

test('a small circle that turns too slowly never sends the point backwards', () => {
	assert.equal(backwards([{ radius: 60, period: 27 }, { radius: 5, period: 26 }]), 0);
});

test('two circles turning opposite ways at the same speed draw an ellipse', () => {
	for (let time = 0; time < 1; time += 0.05) {
		const [x, y] = place([{ radius: 3, period: 1 }, { radius: 1, period: -1 }], time);
		near((x / 4) ** 2 + (y / 2) ** 2, 1, 1e-12);
	}
});
