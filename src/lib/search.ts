/** The words of a text in lower case, without accents: `Poincaré’s disc` is `poincare`, `s`, `disc` */
const split = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);

const singular = (word: string) => (word.length > 3 ? word.replace(/(?<!s)s$/, '') : word);

/**
 * What a query is about: `What is a quaternion?` asks for `quaternion`.
 * `ignore` lists the words that only make it a question. If there is nothing else, the last one counts.
 */
export function terms(query: string, ignore = ''): string[] {
	const words = split(query);
	const ignored = split(ignore);
	const kept = words.filter((word) => !ignored.includes(word));
	return kept.length ? kept : words.slice(-1);
}

/** Whether each term starts some word of a text, in any order. A plural finds the singular. */
export function matches(terms: string[], text: string): boolean {
	const words = split(text);
	return terms.every((term) => words.some((word) => word.startsWith(singular(term))));
}

/** Whether the terms are the whole of a name, and not only a part of it. */
export function isName(asked: string[], name: string, ignore = ''): boolean {
	const key = (words: string[]) => words.map(singular).join(' ');
	return key(asked) === key(terms(name, ignore));
}
