import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { DOMAINS } from './domains';
import { getArticles } from './lib/articles';

/** Lists the articles by domain in the sidebar; one in several domains shows under each. */
export const onRequest = defineRouteMiddleware(async ({ locals, url }) => {
	const route = locals.starlightRoute;
	const articles = await getArticles(route.locale);
	const here = url.pathname.replace(/\/?$/, '/');

	route.sidebar = DOMAINS.map((domain) => ({
		type: 'group' as const,
		label: locals.t(`domain.${domain}`),
		collapsed: false,
		badge: undefined,
		entries: articles
			.filter((article) => article.domains.includes(domain))
			.map(({ title, href }) => ({
				type: 'link' as const,
				label: title,
				href,
				isCurrent: href === here,
				badge: undefined,
				attrs: {},
			})),
	})).filter((group) => group.entries.length > 0);
});
