import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lifespan, year } from '../src/lib/people.ts';

test('the year in a date puts people in order', () => {
	assert.deepEqual(['415', 'about 100', '384 BC', 'about 240 BC'].map(year), [415, 100, -384, -240]);
	assert.throws(() => year('unknown'), /no year/);
});

test('a lifetime, with BC said once', () => {
	assert.equal(lifespan({ born: 'about 100', died: 'about 170' }), 'about 100 – about 170');
	assert.equal(lifespan({ born: '384 BC', died: '322 BC' }), '384 – 322 BC');
	assert.equal(lifespan({ born: '63 BC', died: '14' }), '63 BC – 14');
});

test('every person has a scene of their own', () => {
	const folder = 'src/content/docs/encyclopedia';
	const people = readdirSync(folder).filter((name) => /^person:/m.test(readFileSync(`${folder}/${name}`, 'utf8').split('\n---')[0]));
	assert.ok(people.length > 0);
	for (const file of people) {
		const name = file.replace(/\.mdx$/, '');
		const text = readFileSync(`${folder}/${file}`, 'utf8');
		const component = text.match(/components\/people\/(\w+)\.astro/)?.[1];
		assert.equal(component?.toLowerCase(), name, `${file} has to show src/components/people/${name}.astro`);
		assert.ok(existsSync(`src/demos/people/${name}.ts`), `src/demos/people/${name}.ts is missing`);
		assert.match(text, new RegExp(`<${component} />`));
	}
});
