import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import en from './content/i18n/en.json';
import { DOMAINS } from './domains';

const labels = Object.fromEntries(Object.keys(en).map((key) => [key, z.string().optional()])) as Record<
	keyof typeof en,
	z.ZodOptional<z.ZodString>
>;

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				/** The title in search results, where the page's own would not say enough. Google shows about 60 characters */
				searchTitle: z.string().optional(),
				/** An article can belong to several domains; it is listed under each */
				domains: z.array(z.enum(DOMAINS)).default([]),
				/** For a definition: other words that lead to it */
				aliases: z.array(z.string()).default([]),
				/** For a definition: the address of the same subject on Wikipedia */
				wikipedia: z.url().optional(),
				/** For somebody: when they lived, in words, such as `about 100` or `384 BC`, and their name in their own language */
				person: z.object({ name: z.string(), language: z.string(), born: z.coerce.string(), died: z.coerce.string() }).optional(),
				/** Articles to read first, by file name: `quaternions` or `encyclopedia/quaternion` */
				prerequisites: z.array(z.string()).default([]),
				related: z.array(z.string()).default([]),
			}),
		}),
	}),
	i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema({ extend: z.object(labels) }) }),
};
