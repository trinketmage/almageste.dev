/**
 * Pages described as linked data (https://schema.org), for search engines. Google reads the
 * name of the site, the breadcrumbs, and the dates, author and picture of an article.
 */
export interface Page {
	/** File name: `quaternions` or `encyclopedia/quaternion`; `index` is the home page */
	id: string;
	url: string;
	title: string;
	description: string;
	language: string;
	/** Address of the picture shown with a link to the page */
	card: string;
	published?: string;
	modified?: string;
	/** Names of its domains; only articles and definitions have some */
	domains: string[];
	aliases: string[];
	wikipedia?: string;
	/** For somebody: their name in their own language */
	person?: string;
	/** The pages that lead to it from the home page; those of a definition start with the encyclopedia */
	parents: { title: string; url: string }[];
	/** For the encyclopedia: the words it defines */
	words?: Listed[];
	/** For the page that lists them: the people, in order */
	people?: Listed[];
}

interface Listed {
	title: string;
	description?: string;
	url: string;
}

export interface Site {
	name: string;
	url: string;
	description: string;
}

const AUTHOR = { '@type': 'Person', name: 'Rémi Tran', url: 'https://remitran.almageste.dev/' };

export function linkedData(page: Page, site: Site): object {
	const website = { '@type': 'WebSite', '@id': `${site.url}#website`, name: site.name, url: site.url };
	const { url, description, language, parents } = page;
	const about = { name: page.title, description, sameAs: page.wikipedia };
	const named = (names: string[]) => (names.length ? names : undefined);
	const common = { '@id': `${url}#page`, url, name: page.title, description, inLanguage: language, isPartOf: { '@id': website['@id'] } };

	const graph: object[] = [];
	if (page.id === 'index') {
		graph.push({ ...website, alternateName: new URL(site.url).host, description, inLanguage: language, author: AUTHOR });
	} else {
		graph.push(website);
		if (page.domains.length) {
			graph.push({
				...common,
				'@type': 'Article',
				headline: page.title,
				image: page.card,
				datePublished: page.published,
				dateModified: page.modified,
				author: AUTHOR,
				publisher: AUTHOR,
				articleSection: page.domains,
				isAccessibleForFree: true,
				about: page.person
					? { '@type': 'Person', ...about, alternateName: [...page.aliases, page.person] }
					: parents.length
						? { '@type': 'DefinedTerm', ...about, alternateName: named(page.aliases), inDefinedTermSet: parents[0].url }
						: undefined,
			});
		} else if (page.words) {
			graph.push({
				...common,
				'@type': 'DefinedTermSet',
				hasDefinedTerm: page.words.map(({ title, description, url }) => ({ '@type': 'DefinedTerm', name: title, description, url })),
			});
		} else if (page.people) {
			graph.push({
				...common,
				'@type': 'CollectionPage',
				mainEntity: {
					'@type': 'ItemList',
					itemListElement: page.people.map(({ title, description, url }, i) => ({
						'@type': 'ListItem',
						position: i + 1,
						item: { '@type': 'Person', name: title, description, url },
					})),
				},
			});
		} else graph.push({ ...common, '@type': 'WebPage' });

		const trail = [{ title: site.name, url: site.url }, ...parents, page];
		graph.push({
			'@type': 'BreadcrumbList',
			itemListElement: trail.map(({ title, url }, i) => ({ '@type': 'ListItem', position: i + 1, name: title, item: url })),
		});
	}
	return { '@context': 'https://schema.org', '@graph': graph };
}

/** For a script element: a `<` in the text must not end it. */
export const inScript = (data: object) => JSON.stringify(data).replaceAll('<', '\\u003c');
