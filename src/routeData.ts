import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { DOMAINS } from './domains';
import { getArticles, getDefinitions, getPeople, isDefinition, type Article } from './lib/articles';
import { pageHistory } from './lib/history';
import { inScript, linkedData } from './lib/seo';

type Head = StarlightRouteData['head'];

/** Gives a tag of the head a new value, or adds it. */
function put(head: Head, name: 'name' | 'property', key: string, content: string) {
	const tag = head.find(({ tag, attrs }) => tag === 'meta' && attrs?.[name] === key);
	if (tag) tag.attrs!.content = content;
	else head.push({ tag: 'meta', attrs: { [name]: key, content }, content: '' });
}

/**
 * The sidebar: the encyclopedia page, then the articles by domain; one in several domains shows under each.
 * Then what search engines and social networks read in the head of the page.
 */
export const onRequest = defineRouteMiddleware(async ({ locals, url, site }) => {
	const route = locals.starlightRoute;
	const { t } = locals;
	const articles = await getArticles(route.locale);
	const here = url.pathname.replace(/\/?$/, '/');
	const link = (label: string, href: string) => ({
		type: 'link' as const,
		label,
		href,
		isCurrent: href === here,
		badge: undefined,
		attrs: {},
	});

	const domains = DOMAINS.map((domain) => ({
		type: 'group' as const,
		label: t(`domain.${domain}`),
		collapsed: false,
		badge: undefined,
		entries: articles
			.filter((article) => article.domains.includes(domain))
			.map(({ title, href }) => link(title, href)),
	})).filter((group) => group.entries.length > 0);

	const home = `/${route.locale ? `${route.locale}/` : ''}`;
	const encyclopedia = `${home}encyclopedia/`;
	route.sidebar = [link(t('encyclopedia.title'), encyclopedia), ...domains];

	const { head, entry, siteTitle } = route;
	const id = entry.id || 'index';
	if (id === '404') return;
	const { title, description = '', searchTitle = title, domains: own = [], aliases = [], wikipedia, person } = entry.data;
	const address = (path: string) => new URL(path, site).href;
	const card = address(`/cards/${id}.jpg`);
	const { published, modified } = pageHistory(id) ?? {};
	if (own.length && modified) route.lastUpdated = new Date(modified);

	head.find(({ tag }) => tag === 'title')!.content = searchTitle.includes(siteTitle) ? searchTitle : `${searchTitle} | ${siteTitle}`;
	put(head, 'property', 'og:title', searchTitle);
	put(head, 'property', 'og:type', own.length ? 'article' : 'website');
	put(head, 'property', 'og:image', card);
	put(head, 'property', 'og:image:width', '1200');
	put(head, 'property', 'og:image:height', '630');
	put(head, 'property', 'og:image:alt', `${title}. ${description}`);
	put(head, 'name', 'robots', 'max-image-preview:large');

	// The way here from the home page, and what the page lists
	const parents: { title: string; url: string }[] = [];
	if (isDefinition(id) || id === 'people') parents.push({ title: t('encyclopedia.title'), url: address(encyclopedia) });
	if (person) parents.push({ title: t('people.title'), url: address(`${home}people/`) });
	const listed = (pages: Article[]) => pages.map(({ title, description, href }) => ({ title, description, url: address(href) }));
	const data = linkedData(
		{
			id,
			url: address(here),
			title,
			description,
			language: route.lang,
			card,
			published,
			modified,
			domains: own.map((domain) => t(`domain.${domain}`)),
			aliases,
			wikipedia,
			person: person?.name,
			parents,
			words: id === 'encyclopedia' ? listed((await getDefinitions(route.locale)).filter(({ person }) => !person)) : undefined,
			people: id === 'people' ? listed(await getPeople(route.locale)) : undefined,
		},
		{ name: siteTitle, url: address(home), description }
	);
	head.push({ tag: 'script', attrs: { type: 'application/ld+json' }, content: inScript(data) });
});
