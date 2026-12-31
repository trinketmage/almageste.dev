import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Euler, Quaternion, Vector3 } from 'three';
import { star } from '../src/data/named-stars.ts';
import { about, angleBetween, between, compare, direction, dot, fromAngles, multiply, pointing, rotate, slerp, type Quat, type Vec3 } from '../src/lib/attitude.ts';

const near = (actual: number[], expected: number[], tolerance = 1e-9) =>
	actual.forEach((c, i) => assert.ok(Math.abs(c - expected[i]) < tolerance, `${actual} is not ${expected}`));
const three = ([w, x, y, z]: Quat) => new Quaternion(x, y, z, w);
const ours = (q: Quaternion): Quat => [q.w, q.x, q.y, q.z];

const X: Vec3 = [1, 0, 0];
const vega = star('Vega');
const capella = star('Capella');
const a = direction(vega.ra, vega.dec);
const b = direction(capella.ra, capella.dec);
const qa = pointing(vega.ra, vega.dec);
const qb = pointing(capella.ra, capella.dec);

test('direction: the axes of the sky', () => {
	near(direction(0, 0), [1, 0, 0]);
	near(direction(90, 0), [0, 1, 0]);
	near(direction(123, 90), [0, 0, 1]);
});

test('pointing puts the telescope on the star', () => near(rotate(qa, X), a));

test('multiply, rotate and slerp agree with three.js', () => {
	near(multiply(qa, qb), ours(three(qa).multiply(three(qb))));
	near(rotate(qa, b), new Vector3(...b).applyQuaternion(three(qa)).toArray());
	for (const t of [0, 0.25, 0.5, 0.9, 1]) near(slerp(qa, qb, t), ours(three(qa).slerp(three(qb), t)), 1e-7);
});

test('between carries one star onto the other, and agrees with three.js', () => {
	near(rotate(between(a, b), a), b);
	near(between(a, b), ours(new Quaternion().setFromUnitVectors(new Vector3(...a), new Vector3(...b))));
});

test('between handles opposite directions', () => {
	for (const v of [X, [0, 1, 0], [0, 0, 1], a] as Vec3[]) near(rotate(between(v, v.map((c) => -c) as Vec3), v), v.map((c) => -c));
});

test('q and -q are the same attitude', () => {
	const minus = qb.map((c) => -c) as Quat;
	near(rotate(minus, X), rotate(qb, X));
	near(rotate(slerp(qa, minus, 0.5), X), rotate(slerp(qa, qb, 0.5), X));
});

test('the slew stays on the great circle, at a constant speed', () => {
	const slew = between(a, b);
	const { separation } = compare(vega, capella);
	for (const t of [0.1, 0.5, 0.8]) {
		const p = rotate(slerp([1, 0, 0, 0], slew, t), a);
		assert.ok(Math.abs((Math.acos(dot(a, p)) * 180) / Math.PI - separation * t) < 1e-6);
	}
});

test('the direct path is never the longer one', () => {
	const { separation, mountPath } = compare(vega, capella);
	assert.ok(mountPath > separation);
});

test('three angles and a single axis agree with three.js', () => {
	const rad = Math.PI / 180;
	near(fromAngles(40, 25, -70), ours(new Quaternion().setFromEuler(new Euler(-70 * rad, -25 * rad, 40 * rad, 'ZYX'))));
	near(about(a, 130), ours(new Quaternion().setFromAxisAngle(new Vector3(...a), 130 * rad)));
	assert.ok(Math.abs(angleBetween(qa, multiply(about(b, 50), qa)) - 50) < 1e-9);
});

test('gimbal lock: with the nose straight up, opposite yaw and roll cancel out', () => {
	assert.ok(angleBetween(fromAngles(0, 90, 0), fromAngles(60, 90, -60)) < 1e-5);
	assert.ok(angleBetween(fromAngles(60, 90, 0), fromAngles(0, 90, 60)) < 1e-5);
	assert.ok(angleBetween(fromAngles(0, 40, 0), fromAngles(60, 40, -60)) > 10);
});
