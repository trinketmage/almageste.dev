import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart, course, order, PLACES, position, readings, swapped } from '../src/lib/coordinates.ts';

const close = (actual: number, expected: number, tolerance: number) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);
const named = (name: string) => PLACES.find((place) => place.name === name)!;
const tower = named('The Eiffel Tower');

test('a second swap undoes the first', () => {
	assert.deepEqual(swapped(tower), { lat: 2.2945, lng: 48.8584 });
	assert.deepEqual(swapped(swapped(tower)), { lat: tower.lat, lng: tower.lng });
});

test('only a number beyond 90 gives the order away', () => {
	assert.equal(order([35.6762, 139.6503]), 'lat, lng');
	assert.equal(order([139.6503, 35.6762]), 'lng, lat');
	assert.equal(order([-122.4194, 37.7749]), 'lng, lat');
	assert.equal(order([48.8584, 2.2945]), 'unknown');
	assert.equal(order([90, -90]), 'unknown');
});

test('a position has two figures for the latitude and three for the longitude', () => {
	assert.equal(position(tower), '48°51.50′N 002°17.67′E');
	assert.equal(position(named('Rio de Janeiro')), '22°54.41′S 043°10.37′W');
	assert.equal(position({ lat: 0, lng: 180 }), '00°00.00′N 180°00.00′E');
	// Sixty minutes make a degree, also after rounding
	assert.equal(position({ lat: 9.99999, lng: -99.99999 }), '10°00.00′N 100°00.00′W');
});

test('the course: along a meridian, along the equator, and a published one', () => {
	close(course({ lat: 10, lng: 5 }, { lat: 20, lng: 5 }), 0, 1e-9);
	close(course({ lat: 0, lng: 5 }, { lat: 0, lng: 6 }), 90, 1e-9);
	close(course({ lat: 10, lng: 5 }, { lat: -20, lng: 5 }), 180, 1e-9);
	close(course({ lat: 0, lng: -170 }, { lat: 0, lng: 170 }), 270, 1e-9);
	// Baghdad to Osaka, the usual worked example, is 60°
	close(course({ lat: 35, lng: 45 }, { lat: 35, lng: 135 }), 60.16, 0.01);
});

test('swapped places: Cairo and Alexandria change places, Tokyo falls off the map', () => {
	const cairo = named('Cairo');
	const alexandria = { lat: 31.2001, lng: 29.9187 };
	assert.ok(apart(swapped(cairo), alexandria) < 15);
	assert.ok(apart(swapped(alexandria), cairo) < 15);
	assert.ok(apart(cairo, alexandria) > 170);
	for (const place of PLACES) {
		const { exists } = readings(place);
		assert.equal(exists, order([place.lat, place.lng]) === 'unknown', place.name);
		assert.equal(exists, place.lands !== undefined, place.name);
	}
});
