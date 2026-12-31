import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meanLongitude, period } from '../src/lib/planets.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('periods in days', () => {
	near(period('Mercury'), 87.97, 0.01);
	near(period('Earth'), 365.256, 0.01);
	near(period('Mars'), 686.98, 0.01);
	near(period('Pluto') / 365.25, 247.9, 0.2);
});

test('the gears of the Orrery page: 79/42 is right to one part in 10,000', () => {
	near(79 / 42 / (period('Mars') / period('Earth')), 1, 1e-4);
});

test('the Earth is opposite the Sun of the equinox, and back a year later', () => {
	const equinox = new Date('2026-03-20T14:46Z');
	near(meanLongitude('Earth', equinox), 180, 2.5); // the real Earth is up to 2 degrees off its average
	near(meanLongitude('Earth', new Date(equinox.getTime() + period('Earth') * 86_400_000)), meanLongitude('Earth', equinox), 1e-6);
});

test('Jupiter and Saturn stood together at the end of 2020', () => {
	const date = new Date('2020-12-21T18:00Z');
	near(meanLongitude('Jupiter', date), meanLongitude('Saturn', date), 6);
});
