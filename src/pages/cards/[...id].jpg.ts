import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { card } from '../../lib/card';
import { isDefinition } from '../../lib/articles';

/** One card for each page, at the address of the page: /cards/encyclopedia/quaternion.jpg */
export const getStaticPaths = async () =>
	(await getCollection('docs', ({ data }) => import.meta.env.DEV || !data.draft)).map(({ id, data }) => ({ params: { id: id || 'index' }, props: { data } }));

export const GET: APIRoute = async ({ params, props, locals }) => {
	const { title, description, domains, person } = props.data;
	const { t } = locals;
	const label = person ? t('people.title') : isDefinition(params.id!) ? t('encyclopedia.title') : domains.map((domain: string) => t(`domain.${domain}` as 'domain.core')).join(', ');
	return new Response(await card({ id: params.id!, title, description, label }), { headers: { 'Content-Type': 'image/jpeg' } });
};
