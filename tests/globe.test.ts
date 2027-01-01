import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alongParallel, distance, type Place } from '../src/lib/globe.ts';

const close = (actual: number, expected: number, tolerance: number) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);
const paris: Place = [48.8566, 2.3522];
const newYork: Place = [40.7128, -74.006];

test('distance: a quarter and a half of the way round', () => {
	close(distance([90, 0], [0, 77]), (Math.PI / 2) * 6371, 1e-6);
	close(distance([0, -90], [0, 90]), Math.PI * 6371, 1e-6);
	assert.equal(distance(paris, paris), 0);
});

test('distance agrees with the haversine formula, also for places one metre apart', () => {
	const haversine = ([lat1, lon1]: Place, [lat2, lon2]: Place) => {
		const rad = Math.PI / 180;
		const h = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
		return 2 * 6371 * Math.asin(Math.sqrt(h));
	};
	close(distance(paris, newYork), haversine(paris, newYork), 1e-6);
	const metre: Place = [paris[0] + 0.001 / 111.195, paris[1]];
	close(distance(paris, metre), 0.001, 1e-8);
	close(distance(paris, metre), haversine(paris, metre), 1e-8);
});

test('a circle of latitude is longer than the great circle, except on the equator', () => {
	assert.ok(alongParallel([49, 0], [49, -125]) > distance([49, 0], [49, -125]));
	close(alongParallel([0, 170], [0, -170]), distance([0, 170], [0, -170]), 1e-6);
});
