import assert from 'node:assert/strict';
import { test } from 'node:test';
import { history } from '../src/lib/history.ts';
import { inScript, linkedData, type Page } from '../src/lib/seo.ts';

const site = { name: 'Almageste', url: 'https://almageste.dev/', description: 'An encyclopedia.' };
const page: Page = {
	id: 'quaternions',
	url: 'https://almageste.dev/quaternions/',
	title: 'Quaternions',
	description: 'Four numbers.',
	language: 'en',
	card: 'https://almageste.dev/cards/quaternions.jpg',
	published: '2026-12-31T10:00:00+01:00',
	modified: '2027-01-01T10:00:00+01:00',
	domains: ['Space'],
	aliases: [],
	parents: [],
};
const encyclopedia = { title: 'Encyclopedia', url: 'https://almageste.dev/encyclopedia/' };
/** What a search engine reads: the graph after a trip through the page, by type */
const read = (page: Page) => {
	const { '@graph': graph } = JSON.parse(inScript(linkedData(page, site)));
	return Object.fromEntries(graph.map((node: { '@type': string }) => [node['@type'], node]));
};
const trail = (node: { itemListElement: { position: number; name: string }[] }) => node.itemListElement.map(({ position, name }) => `${position} ${name}`);

test('the home page names the site', () => {
	const { WebSite, ...others } = read({ ...page, id: 'index', domains: [] });
	assert.equal(WebSite.name, 'Almageste');
	assert.equal(WebSite.url, 'https://almageste.dev/');
	assert.deepEqual(others, {});
});

test('an article has its dates, its picture and its breadcrumbs', () => {
	const { Article, BreadcrumbList } = read(page);
	assert.deepEqual([Article.datePublished, Article.dateModified, Article.image], [page.published, page.modified, page.card]);
	assert.equal(Article.about, undefined);
	assert.deepEqual(trail(BreadcrumbList), ['1 Almageste', '2 Quaternions']);
});

test('a definition is about a term of the encyclopedia', () => {
	const { Article, BreadcrumbList } = read({ ...page, aliases: ['versor'], wikipedia: 'https://en.wikipedia.org/wiki/Quaternion', parents: [encyclopedia] });
	assert.deepEqual(Article.about, {
		'@type': 'DefinedTerm',
		name: 'Quaternions',
		alternateName: ['versor'],
		description: 'Four numbers.',
		sameAs: 'https://en.wikipedia.org/wiki/Quaternion',
		inDefinedTermSet: encyclopedia.url,
	});
	assert.deepEqual(trail(BreadcrumbList), ['1 Almageste', '2 Encyclopedia', '3 Quaternions']);
});

test('somebody is a person, not a term', () => {
	const people = { title: 'People', url: 'https://almageste.dev/people/' };
	const { Article, BreadcrumbList } = read({ ...page, title: 'Hypatia', aliases: ['Hypatia of Alexandria'], person: 'Ὑπατία', parents: [encyclopedia, people] });
	assert.deepEqual(Article.about, { '@type': 'Person', name: 'Hypatia', description: 'Four numbers.', alternateName: ['Hypatia of Alexandria', 'Ὑπατία'] });
	assert.deepEqual(trail(BreadcrumbList), ['1 Almageste', '2 Encyclopedia', '3 People', '4 Hypatia']);
});

test('the page of the people lists them in order', () => {
	const people = ['Ptolemy', 'Hypatia'].map((title) => ({ title, url: `https://almageste.dev/encyclopedia/${title.toLowerCase()}/` }));
	const { CollectionPage } = read({ ...page, id: 'people', domains: [], parents: [encyclopedia], people });
	assert.deepEqual(
		CollectionPage.mainEntity.itemListElement.map(({ position, item }: { position: number; item: { '@type': string; name: string } }) => [position, item['@type'], item.name]),
		[[1, 'Person', 'Ptolemy'], [2, 'Person', 'Hypatia']]
	);
});

test('text cannot end the script it is written in', () => {
	const text = inScript({ name: '</script><b>' });
	assert.ok(!text.includes('<'));
	assert.equal(JSON.parse(text).name, '</script><b>');
});

test('a file that was never committed has no date', () => assert.equal(history('no-such-file.mdx'), undefined));
