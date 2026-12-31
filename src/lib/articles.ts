import { getCollection } from 'astro:content';
import type { Domain } from '../domains';
import { locales } from '../locales.mjs';

export interface Article {
	/** File name without its language: the same in every language */
	id: string;
	title: string;
	description?: string;
	domains: Domain[];
	href: string;
}

const prefixes = Object.keys(locales).filter((key) => key !== 'root');

/** Every article in a language, the English one standing in where there is no translation. */
export async function getArticles(locale?: string): Promise<Article[]> {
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
				domains: data.domains,
				href: `/${locale ? `${locale}/` : ''}${id}/`,
			};
		})
		.sort((a, b) => a.title.localeCompare(b.title, locale));
}

/** The articles named in a page's frontmatter; a name that does not exist stops the build. */
export async function getNamed(ids: string[] | undefined, page: string, locale?: string): Promise<Article[]> {
	if (!ids?.length) return [];
	const articles = await getArticles(locale);
	return ids.map((id) => {
		const found = articles.find((article) => article.id === id);
		if (!found) throw new Error(`${page} refers to "${id}", which is not an article`);
		return found;
	});
}
