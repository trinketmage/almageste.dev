import { getCollection } from 'astro:content';
import type { Domain } from '../domains';
import { locales } from '../locales.mjs';
import { year, type Life } from './people.ts';

export interface Article {
	/** File name without its language: the same in every language */
	id: string;
	title: string;
	description?: string;
	/** Other words a definition is found by */
	aliases: string[];
	/** Address of the same subject on Wikipedia */
	wikipedia?: string;
	/** For somebody: when they lived */
	person?: Life;
	domains: Domain[];
	href: string;
}

const prefixes = Object.keys(locales).filter((key) => key !== 'root');

/** Definitions are the pages in src/content/docs/encyclopedia/ */
export const isDefinition = (id: string) => /(^|\/)encyclopedia\//.test(id);

/** Every article and definition in a language, the English one standing in where there is no translation. */
async function getAll(locale?: string): Promise<Article[]> {
	const entries = await getCollection('docs', ({ data }) => import.meta.env.DEV || !data.draft);
	const byId = new Map(entries.map((entry) => [entry.id, entry]));
	return entries
		.filter(({ id, data }) => data.domains.length > 0 && !prefixes.includes(id.split('/')[0]))
		.map(({ id, data }) => {
			const local = (locale && byId.get(`${locale}/${id}`)?.data) || data;
			return {
				id,
				title: local.title,
				description: local.description,
				aliases: local.aliases,
				wikipedia: local.wikipedia,
				person: local.person,
				domains: data.domains,
				href: `/${locale ? `${locale}/` : ''}${id}/`,
			};
		})
		.sort((a, b) => a.title.localeCompare(b.title, locale));
}

export const getArticles = async (locale?: string) => (await getAll(locale)).filter(({ id }) => !isDefinition(id));

/** The words of the encyclopedia. The description of each is its definition, so a missing one stops the build. */
export async function getDefinitions(locale?: string): Promise<Article[]> {
	const definitions = (await getAll(locale)).filter(({ id }) => isDefinition(id));
	for (const { id, description } of definitions) if (!description) throw new Error(`${id} needs a description: it is the definition`);
	return definitions;
}

/** The people of the encyclopedia, the earliest first */
export async function getPeople(locale?: string): Promise<(Article & { person: Life })[]> {
	return (await getDefinitions(locale))
		.flatMap((article) => (article.person ? [{ ...article, person: article.person }] : []))
		.sort((a, b) => year(a.person.born) - year(b.person.born));
}

/** The articles and definitions named in a page's frontmatter; a name that does not exist stops the build. */
export async function getNamed(ids: string[] | undefined, page: string, locale?: string): Promise<Article[]> {
	if (!ids?.length) return [];
	const articles = await getAll(locale);
	return ids.map((id) => {
		const found = articles.find((article) => article.id === id);
		if (!found) throw new Error(`${page} refers to "${id}", which is not an article`);
		return found;
	});
}
