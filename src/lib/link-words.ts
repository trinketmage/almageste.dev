import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import type { ElementContent, Parents, Root } from 'hast';
import { locales } from '../locales.mjs';

export interface Word {
	href: string;
	definition: string;
	/** The word itself, then its aliases */
	names: string[];
}

/** Where a link would be wrong or in the way. Formulas are `code` until KaTeX has run. */
const SKIP = new Set(['a', 'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const key = (name: string) => name.toLowerCase().replace(/[\s-]+/g, ' ');

/** Links words to their definitions: the first mention of each in every section. */
export function linkWords(tree: Root, words: Word[]): void {
	const byName = new Map(words.flatMap((word) => word.names.map((name) => [key(name), { word, name }] as const)));
	if (!byName.size) return;
	// Longest first, so that “gimbal lock” wins over “gimbal”
	const names = [...byName.keys()]
		.sort((a, b) => b.length - a.length)
		.map((name) => name.replace(/[^\p{L}\p{N} ]/gu, '\\$&').replaceAll(' ', '[\\s-]+'));
	const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${names.join('|')})(s?)(?![\\p{L}\\p{N}])`, 'giu');
	let linked = new Set<Word>();

	const split = (text: string): ElementContent[] => {
		const parts: ElementContent[] = [];
		let end = 0;
		for (const match of text.matchAll(pattern)) {
			const { word, name } = byName.get(key(match[1]))!;
			// Short names are abbreviations: “RA” is right ascension, “Ra” is not
			if (linked.has(word) || (name.length <= 3 && match[0] !== name)) continue;
			linked.add(word);
			parts.push(
				{ type: 'text', value: text.slice(end, match.index) },
				{
					type: 'element',
					tagName: 'a',
					properties: { href: word.href, className: ['word'], title: word.definition, dataWord: word.names[0] },
					children: [{ type: 'text', value: match[0] }],
				}
			);
			end = match.index + match[0].length;
		}
		return [...parts, { type: 'text', value: text.slice(end) }];
	};

	const walk = (parent: Parents) => {
		parent.children = (parent.children as ElementContent[]).flatMap((node) => {
			if (node.type === 'text') return split(node.value);
			if (node.type === 'element') {
				if (node.tagName === 'h2') linked = new Set();
				if (SKIP.has(node.tagName) || 'dataFootnotes' in node.properties) return node;
			}
			if ('children' in node) walk(node);
			return node;
		});
	};
	walk(tree);
}

const DOCS = join(process.cwd(), 'src/content/docs');

/** Rehype plugin: links the words of a page that have a definition in the same language. */
export const rehypeLinkWords = () => (tree: Root, file: { path?: string }) => {
	const path = file.path && relative(DOCS, file.path).split(sep).join('/');
	if (!path || path.startsWith('..')) return;
	const language = path.split('/')[0];
	const base = language !== 'root' && language in locales ? `${language}/encyclopedia` : 'encyclopedia';
	const folder = join(DOCS, base);
	if (!existsSync(folder)) return;

	const words = readdirSync(folder)
		.filter((name) => /\.mdx?$/.test(name) && `${base}/${name}` !== path) // a page does not link to itself
		.map((name) => ({ name, data: parseFrontmatter(readFileSync(join(folder, name), 'utf8')).frontmatter }))
		.filter(({ data }) => import.meta.env?.DEV || !data.draft)
		.map(({ name, data }) => ({
			href: `/${base}/${name.replace(/\.mdx?$/, '')}/`,
			definition: data.description,
			names: [data.title, ...(data.aliases ?? [])],
		}));
	linkWords(tree, words);
};
