import assert from 'node:assert/strict';
import { test } from 'node:test';
import { another } from '../src/lib/random-word.ts';

const words: [string, string][] = [
	['Orrery', '/encyclopedia/orrery/'],
	['Slerp', '/encyclopedia/slerp/'],
	['Quaternion', '/encyclopedia/quaternion/'],
];

test('every word can be proposed, except those to avoid', () => {
	const proposed = (avoid: string[]) => new Set([0, 0.34, 0.5, 0.67, 0.999].map((value) => another(words, avoid, () => value)![0]));
	assert.deepEqual(proposed([]), new Set(['Orrery', 'Slerp', 'Quaternion']));
	assert.deepEqual(proposed(['/encyclopedia/slerp/']), new Set(['Orrery', 'Quaternion']));
});

test('no word is left to propose', () => {
	assert.equal(another(words.slice(0, 1), ['/encyclopedia/orrery/']), undefined);
	assert.equal(another([], []), undefined);
});
