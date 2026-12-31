import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { DOMAINS } from './domains';
import { getArticles } from './lib/articles';

/** The sidebar: the encyclopedia page, then the articles by domain; one in several domains shows under each. */
export const onRequest = defineRouteMiddleware(async ({ locals, url }) => {
	const route = locals.starlightRoute;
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
		label: locals.t(`domain.${domain}`),
		collapsed: false,
		badge: undefined,
		entries: articles
			.filter((article) => article.domains.includes(domain))
			.map(({ title, href }) => link(title, href)),
	})).filter((group) => group.entries.length > 0);

	const encyclopedia = `/${route.locale ? `${route.locale}/` : ''}encyclopedia/`;
	route.sidebar = [link(locals.t('encyclopedia.title'), encyclopedia), ...domains];
});
