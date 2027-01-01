/** When somebody lived. Dates are written as in a sentence: `415`, `about 100`, `384 BC`. */
export interface Life {
	/** The name in the language it was first written in */
	name: string;
	/** That language, as a web page names it: `grc` is ancient Greek */
	language: string;
	born: string;
	died: string;
}

/** The year in a date, below zero for BC, to put people in order */
export function year(date: string): number {
	const number = date.match(/\d+/);
	if (!number) throw new Error(`There is no year in "${date}"`);
	return Number(number[0]) * (/\bBC\b/.test(date) ? -1 : 1);
}

/** `about 100 – about 170`. A century BC is said once: `384 – 322 BC` */
export function lifespan({ born, died }: Pick<Life, 'born' | 'died'>): string {
	return `${/\bBC\b/.test(died) ? born.replace(/\s*\bBC\b/, '') : born} – ${died}`;
}
