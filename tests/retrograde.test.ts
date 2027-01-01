import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AU, car, isRetrograde, mercury, pace, share, stretch, stretches } from '../src/lib/retrograde.ts';

const near = (actual: number, expected: number, tolerance: number, what = '') =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${what} ${actual} is not within ${tolerance} of ${expected}`);

test('Mercury is where NASA puts it', () => {
	// JPL Horizons, 199 from 500@399, at 0h UT: angle from the equinox of the date, and distance
	const rows: [string, number, number][] = [
		['2027-01-01', 279.9019759, 1.44043047705878],
		['2027-02-10', 335.9748179, 0.77673645134163],
		['2027-03-04', 320.9354328, 0.72701272604293],
		['2027-06-22', 92.4328247, 0.55481316156075],
		['2027-10-08', 214.9186136, 0.76203486561917],
		['2027-12-11', 258.181359, 1.45078745790331],
	];
	for (const [day, angle, distance] of rows) {
		const date = new Date(`${day}T00:00Z`);
		const found = mercury(date);
		const shift = ((date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86_400_000 / 36525) * 1.397; // the equinox has moved since 2000
		near(found.longitude + shift, angle, 0.05, day);
		near(found.distance / AU, distance, 0.001, day);
	}
});

test('the published dates of 2027, to half a day', () => {
	const published = [['2027-02-09T17:36Z', '2027-03-03T12:32Z'], ['2027-06-10T18:15Z', null], ['2027-10-07T14:37Z', null]] as const;
	const found = stretches(2027);
	assert.equal(found.length, 3);
	published.forEach(([start, end], i) => {
		near(found[i].start.getTime(), Date.parse(start), 43_200_000, start);
		if (end) near(found[i].end.getTime(), Date.parse(end), 43_200_000, end);
	});
	assert.deepEqual(found.map(({ end }) => end.toISOString().slice(0, 10)), ['2027-03-03', '2027-07-04', '2027-10-28']);
});

test('the stretch that is on, or the next one', () => {
	assert.equal(isRetrograde(new Date('2027-01-01T12:00Z')), false);
	assert.equal(isRetrograde(new Date('2027-02-20T12:00Z')), true);
	assert.deepEqual(stretch(new Date('2027-01-01T12:00Z')), stretch(new Date('2027-02-20T12:00Z')));
});

test('three or four times a year, for some three weeks, one day in five', () => {
	for (let year = 1990; year < 2040; year++) {
		const all = stretches(year);
		assert.ok(all.length === 3 || all.length === 4, `${year}: ${all.length}`);
		for (const { start, end } of all) near((end.getTime() - start.getTime()) / 86_400_000, 22, 3, String(year));
	}
	near(share(), 0.19, 0.01);
});

test('across the zero of the zodiac it does not jump', () => {
	for (let day = 0; day < 365; day++) assert.ok(Math.abs(pace(new Date(Date.UTC(2027, 0, 1 + day)))) < 2.5);
});

test('a parked car pulls as hard as Mercury', () => {
	const G = 6.674e-11;
	const distance = 83e6;
	near((G * 1500) / car(distance) ** 2 / ((G * 3.301e23) / (distance * 1000) ** 2), 1, 1e-9);
	near(car(distance), 5.6, 0.1);
});
