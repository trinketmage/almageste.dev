import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backwards, seen, wanderers } from '../src/lib/wanderers.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const all = wanderers(new Date('2027-01-01T12:00Z'));
const body = Object.fromEntries(all.map((one) => [one.name, one]));
const distance = (name: string, time: number, from: number) => Math.hypot(...seen(body[name], body.Earth, time, from));

test('distances from the Sun, by the third law of Kepler', () => {
	for (const [name, radius] of [['Mercury', 0.387], ['Venus', 0.723], ['Earth', 1], ['Mars', 1.524], ['Jupiter', 5.203], ['Saturn', 9.54]] as const) {
		near(body[name].radius, radius, radius * 0.003);
	}
});

test('whoever is chosen stands still, and the other goes round once a year', () => {
	for (const time of [0, 0.3, 7.7]) {
		near(distance('Earth', time, 1), 0, 1e-12);
		near(distance('Sun', time, 0), 0, 1e-12);
		near(distance('Sun', time, 1), 1, 1e-12);
		near(distance('Earth', time, 0), 1, 1e-12);
	}
});

test('seen from the Sun every path is a circle; seen from the Earth none is', () => {
	for (const { name, radius } of all.filter(({ name }) => !['Sun', 'Earth'].includes(name))) {
		const times = Array.from({ length: 400 }, (_, i) => i * 0.02);
		const from = (place: number) => times.map((time) => distance(name, time, place));
		near(Math.max(...from(0)) - Math.min(...from(0)), 0, 1e-9);
		near(Math.max(...from(1)) - Math.min(...from(1)), 2 * Math.min(radius, 1), 0.02);
	}
});

test('Venus comes back to the same place after eight years', () => {
	const [x, y] = seen(body.Venus, body.Earth, 0, 1);
	const [later, laterY] = seen(body.Venus, body.Earth, -8, 1);
	near(Math.hypot(x - later, y - laterY), 0, 0.05);
});

test('from the Sun nothing goes backwards; from the Earth Mercury does, one day in five', () => {
	const bodies = wanderers(new Date('2027-01-01T12:00Z'));
	const [mercury, earth] = ['Mercury', 'Earth'].map((name) => bodies.find((body) => body.name === name)!);
	const times = Array.from({ length: 20_000 }, (_, i) => i / 1000);
	assert.equal(times.filter((time) => backwards(mercury, earth, time, 0)).length, 0);
	const share = times.filter((time) => backwards(mercury, earth, time, 1)).length / times.length;
	assert.ok(share > 0.17 && share < 0.22, String(share));
	// And seen from Mercury, the Earth goes backwards at the same moments
	for (const time of times) assert.equal(backwards(mercury, earth, time, 1), backwards(earth, mercury, time, 1));
});
