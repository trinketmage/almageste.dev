import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coin, lit, PTOLEMY, VENUS, venus } from '../src/lib/phases.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const turn = Array.from({ length: 719 }, (_, i) => ((i + 1) * Math.PI) / 360);

test('both models show Venus in the same direction, with the same changes of size', () => {
	near(VENUS, 0.7233, 0.0005);
	for (const angle of turn) {
		const [[x, y], [px, py]] = [venus(angle, 1), venus(angle, PTOLEMY)];
		near(Math.atan2(y, x), Math.atan2(py, px), 1e-12);
		near(Math.hypot(px, py) / Math.hypot(x, y), PTOLEMY, 1e-12);
	}
});

test('around the Sun Venus shows every phase; under the Sun never as much as half', () => {
	const real = turn.map((angle) => lit(venus(angle, 1)));
	assert.ok(Math.max(...real) > 0.9999 && Math.min(...real) < 0.0001);
	// However near Ptolemy puts it
	for (const scale of [0.05, 0.2, 0.4, PTOLEMY]) for (const angle of turn) assert.ok(lit(venus(angle, scale)) < 0.5);
	for (const angle of turn) assert.ok(Math.hypot(...venus(angle, PTOLEMY)) <= 1);
});

test('Venus is half lit when it is farthest from the Sun in the sky', () => {
	const [x, y] = venus(Math.acos(-VENUS), 1);
	near(lit([x, y]), 0.5, 1e-12);
	near((Math.atan2(y, x) * 180) / Math.PI, 46.3, 0.1);
});

test('a coin as large as the yearly shift of the stars', () => {
	near(coin(20.5), 201, 1);
	near(coin(0.314), 13_138, 10);
});
