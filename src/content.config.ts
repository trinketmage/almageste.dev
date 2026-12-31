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
				/** An article can belong to several domains; it is listed under each */
				domains: z.array(z.enum(DOMAINS)).default([]),
				/** Articles to read first, by file name: `quaternions` */
				prerequisites: z.array(z.string()).default([]),
				related: z.array(z.string()).default([]),
			}),
		}),
	}),
	i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema({ extend: z.object(labels) }) }),
};
