import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from '../src/content/i18n/en.json' with { type: 'json' };
import { isName, matches, terms } from '../src/lib/search.ts';

const ignore = en['encyclopedia.ignore'];
const ask = (query: string) => terms(query, ignore);

test('a question is about its subject', () => {
	for (const query of ['quaternion', 'What is a quaternion?', 'what’s a quaternion', "what's a quaternion", 'define quaternion', 'definition of quaternion', 'meaning of quaternion', 'what does quaternion mean', 'why does quaternion exist'])
		assert.deepEqual(ask(query), ['quaternion'], query);
	assert.deepEqual(ask('What is the gimbal lock?'), ['gimbal', 'lock']);
});

test('a question word on its own is a word', () => {
	assert.deepEqual(ask('mean'), ['mean']);
	assert.deepEqual(ask('what is the mean'), ['mean']);
	assert.deepEqual(ask(' ?'), []);
});

test('a name is recognised whole, also in the plural', () => {
	assert.ok(isName(ask('What are quaternions?'), 'Quaternion', ignore));
	assert.ok(isName(ask('great circles'), 'Great circle', ignore));
	assert.ok(isName(ask('the law of sines'), 'Law of sines', ignore));
	assert.ok(!isName(ask('gimbal'), 'Gimbal lock', ignore));
	assert.ok(!isName(ask('quat'), 'Quaternion', ignore));
	assert.ok(!isName([], 'Quaternion', ignore));
});

test('every term has to be there, in any order, at the start of a word', () => {
	const title = 'Quaternions in stellar navigation';
	assert.ok(matches(ask('navigation quaternion'), title));
	assert.ok(matches(ask('quat'), title));
	assert.ok(!matches(ask('quaternions orbits'), title));
	assert.ok(!matches(ask('ion'), title));
});

test('case and accents do not matter', () => {
	assert.ok(matches(ask('POINCARE'), 'The Poincaré disc'));
	assert.ok(matches(ask('Poincaré'), 'The Poincare disc'));
});

test('no terms match everything', () => assert.ok(matches([], 'Quaternion')));
