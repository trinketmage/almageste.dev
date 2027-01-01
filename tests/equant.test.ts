import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errors, MARS, offCentre, onEllipse, onEquant } from '../src/lib/equant.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const turn = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);
const point = ({ bearing, distance }: { bearing: number; distance: number }) => [distance * Math.cos(bearing), distance * Math.sin(bearing)];

test('the planet stays on the circle, and turns steadily seen from the equant', () => {
	for (const angle of turn) {
		const [x, y] = point(onEquant(angle, 0.2));
		near(Math.hypot(x - 0.2, y), 1, 1e-12);
		near(Math.sin(Math.atan2(y, x - 0.4) - angle), 0, 1e-12);
	}
});

test('nearest and farthest are where they should be in all three', () => {
	near(onEquant(0, 0.1).distance, 1.1, 1e-12);
	near(onEquant(Math.PI, 0.1).distance, 0.9, 1e-12);
	near(offCentre(Math.PI, 0.1).distance, 0.9, 1e-12);
	near(onEllipse(0, 0.1).distance, 1.1, 1e-12);
	near(onEllipse(Math.PI, 0.1).distance, 0.9, 1e-12);
});

test('the ellipse follows the law of areas', () => {
	const step = 1e-4;
	const sweep = (angle: number) => {
		const [a, b] = [onEllipse(angle - step, MARS), onEllipse(angle + step, MARS)];
		return a.distance * b.distance * Math.sin(b.bearing - a.bearing);
	};
	for (const angle of turn) near(sweep(angle) / sweep(0), 1, 1e-6);
});

test('the figures of the page: how far each model of Mars is from the real motion', () => {
	const centred = errors((angle) => offCentre(angle, 0));
	const moved = errors((angle) => offCentre(angle, 2 * MARS));
	const equant = errors((angle) => onEquant(angle, MARS));
	near(centred.degrees, 10.71, 0.01);
	near(moved.degrees, 0.45, 0.01);
	near(equant.degrees, 0.15, 0.01);
	near(moved.distance, MARS, 1e-4);
	near(equant.distance, 0.0043, 1e-4);
});

test('seen from the empty focus, a planet turns almost steadily', () => {
	for (const angle of turn) {
		const [x, y] = point(onEllipse(angle, MARS));
		near(Math.sin(Math.atan2(y, x - 2 * MARS) - angle), 0, 0.0025); // 0.14 degrees
	}
});
