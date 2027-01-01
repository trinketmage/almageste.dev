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
};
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
	const parent = { title: 'Encyclopedia', url: 'https://almageste.dev/encyclopedia/' };
	const { Article, BreadcrumbList } = read({ ...page, aliases: ['versor'], wikipedia: 'https://en.wikipedia.org/wiki/Quaternion', parent });
	assert.deepEqual(Article.about, {
		'@type': 'DefinedTerm',
		name: 'Quaternions',
		alternateName: ['versor'],
		description: 'Four numbers.',
		sameAs: 'https://en.wikipedia.org/wiki/Quaternion',
		inDefinedTermSet: parent.url,
	});
	assert.deepEqual(trail(BreadcrumbList), ['1 Almageste', '2 Encyclopedia', '3 Quaternions']);
});

test('text cannot end the script it is written in', () => {
	const text = inScript({ name: '</script><b>' });
	assert.ok(!text.includes('<'));
	assert.equal(JSON.parse(text).name, '</script><b>');
});

test('a file that was never committed has no date', () => assert.equal(history('no-such-file.mdx'), undefined));
