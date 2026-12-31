import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Element, ElementContent, Root } from 'hast';
import { linkWords, type Word } from '../src/lib/link-words.ts';

const words: Word[] = [
	{ href: '/lock/', definition: 'Axes line up.', names: ['Gimbal lock', 'gimbal'] },
	{ href: '/q/', definition: 'Four numbers.', names: ['Quaternion', 'unit quaternion'] },
	{ href: '/ra/', definition: 'A longitude.', names: ['Right ascension', 'RA'] },
	{ href: '/c/', definition: 'A language.', names: ['C++'] },
];
const el = (tagName: string, ...children: (string | Element)[]): Element => ({
	type: 'element',
	tagName,
	properties: {},
	children: children.map((child) => (typeof child === 'string' ? { type: 'text', value: child } : child)),
});
/** The page as text, with links as [text](href) */
const show = (node: Root | ElementContent): string => {
	if (node.type === 'text') return node.value;
	if (!('children' in node)) return '';
	const inside = node.children.map((child) => show(child as ElementContent)).join('');
	return node.type === 'element' && node.tagName === 'a' ? `[${inside}](${node.properties.href})` : inside;
};
const link = (...children: Element[]) => {
	const tree: Root = { type: 'root', children };
	linkWords(tree, words);
	return show(tree);
};

test('a word that has a definition becomes a link, with the definition as its title', () => {
	const tree: Root = { type: 'root', children: [el('p', 'Store a quaternion.')] };
	linkWords(tree, words);
	assert.equal(show(tree), 'Store a [quaternion](/q/).');
	const { title, dataWord } = ((tree.children[0] as Element).children[1] as Element).properties;
	assert.deepEqual([title, dataWord], ['Four numbers.', 'Quaternion']);
});

test('plurals, capitals, hyphens and line breaks', () => {
	assert.equal(link(el('p', 'Quaternions')), '[Quaternions](/q/)');
	assert.equal(link(el('p', 'gimbal\nlock')), '[gimbal\nlock](/lock/)');
	assert.equal(link(el('p', 'gimbal-lock')), '[gimbal-lock](/lock/)');
});

test('the longest name wins, and only whole words count', () => {
	assert.equal(link(el('p', 'a unit quaternion in gimbal lock')), 'a [unit quaternion](/q/) in [gimbal lock](/lock/)');
	assert.equal(link(el('p', 'biquaternion, gimballed')), 'biquaternion, gimballed');
});

test('abbreviations have to be written exactly', () => {
	assert.equal(link(el('p', 'Ra and RA')), 'Ra and [RA](/ra/)');
});

test('names with signs in them', () => assert.equal(link(el('p', 'in C++ code')), 'in [C++](/c/) code'));

test('once per section', () => {
	assert.equal(
		link(el('p', 'quaternion, quaternion'), el('p', 'quaternion'), el('h2', 'Next'), el('p', 'quaternion')),
		'[quaternion](/q/), quaternionquaternionNext[quaternion](/q/)'
	);
});

test('not in links, code, formulas or headings', () => {
	const inside = (tag: string) => link(el('p', el(tag, 'quaternion')));
	assert.equal(inside('em'), '[quaternion](/q/)');
	for (const tag of ['code', 'pre', 'h2', 'h3']) assert.equal(inside(tag), 'quaternion');
	assert.equal(show(el('p', el('a', 'quaternion'))), link(el('p', el('a', 'quaternion'))));
});
