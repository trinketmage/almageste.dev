import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, average, breakup, critical, generator, hits, place, rates, SHIP, simulate, STATION, through, YEARS } from '../src/lib/kessler.ts';

const near = (actual: number, expected: number, tolerance: number) =>
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('fragments over 10 cm from one and two tonnes', () => {
	near(breakup(1000, 0.1), 912, 1);
	near(breakup(2000, 0.1), 1534, 1);
});

test('twice the satellites, four times the collisions between them', () => {
	const [few, many] = [1000, 2000].map((n) => rates(n, 0, 800).betweenSatellites);
	near(many / few, 4, 0.01);
	near(1 / few, 20, 1); // about one in twenty years
});

test('at the critical number, a collision leads to one more', () => {
	const satellites = critical(800);
	near(satellites, 1403, 5);
	// Its fragments thin out over 200 years, which adds up to 200 years at full number
	near(rates(satellites, breakup(1000, 0.1), 800).withFragments * 200, 1, 1e-9);
	near(critical(550) / critical(1000), 200 * (6921 / 7371) ** 2, 1e-6);
});

test('crossing a layer is brief, staying in it is not', () => {
	const pieces = average({ height: 800, satellites: 3000, removed: 0 }).fragments * (breakup(1000, 0.01) / breakup(1000, 0.1));
	near(pieces / 1e6, 10.8, 0.2);
	near(1 / hits(pieces, 800, SHIP.area, SHIP.years) / 1e5, 1, 0.05); // one in 100,000
	near(hits(pieces, 800, STATION.area, STATION.years), 26, 1); // a station, every year
});

test('a run repeats with its seed, and keeps count', () => {
	const settings = { height: 800, satellites: 3000, removed: 4 } as const;
	const run = simulate(settings, 7);
	assert.deepEqual(simulate(settings, 7), run);
	assert.notDeepEqual(simulate(settings, 8), run);
	const destroyed = run.collisions.reduce((sum, { destroyed }) => sum + destroyed, 0);
	const end = at(run, YEARS);
	assert.equal(end.satellites, 3000 - 4 * YEARS - destroyed);
	assert.equal(end.collisions, run.collisions.length);
	assert.ok(end.fragments < run.collisions.reduce((sum, { fragments }) => sum + fragments, 0));
});

test('fragments clear at 550 km and pile up at 800 km', () => {
	const low = average({ height: 550, satellites: 3000, removed: 0 }, 40);
	const high = average({ height: 800, satellites: 3000, removed: 0 }, 40);
	assert.ok(high.fragments > 20 * low.fragments, `${high.fragments} against ${low.fragments}`);
	assert.ok(high.collisions > 1.3 * low.collisions, `${high.collisions} against ${low.collisions}`);
});

test('removing satellites leaves fewer collisions', () => {
	const left = average({ height: 800, satellites: 3000, removed: 0 }, 40);
	const cleared = average({ height: 800, satellites: 3000, removed: 10 }, 40);
	assert.ok(cleared.collisions < 0.7 * left.collisions, `${cleared.collisions} against ${left.collisions}`);
});

test('an orbit laid through a point passes over it', () => {
	const random = generator(1);
	for (let i = 0; i < 500; i++) {
		const point = place({ node: random() * 7, tilt: random() * Math.PI, along: random() * 7 });
		for (const north of [true, false]) {
			const orbit = through(point, random() * Math.PI, north);
			place(orbit).forEach((value, axis) => near(value, point[axis], 1e-9));
			const later = place({ ...orbit, along: orbit.along + 1e-4 });
			if (Math.abs(point[2]) < Math.sin(orbit.tilt) - 0.01) assert.equal(later[2] > point[2], north);
		}
	}
});
