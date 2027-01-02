type Link = [title: string, href: string];

/** One of the words, but none of those to avoid; undefined if that leaves none. */
export function another(words: Link[], avoid: (string | null)[], random = Math.random): Link | undefined {
	const others = words.filter(([, href]) => !avoid.includes(href));
	return others[Math.floor(random() * others.length)];
}

/**
 * Puts a new word in a RandomWord.astro: not the one it shows, nor the page being read.
 * The link is made here, with its address: an empty one in the page would be a dead end for search engines.
 */
export function propose(proposal: HTMLElement): void {
	const shown = proposal.querySelector('a');
	const word = another(JSON.parse(proposal.dataset.words!), [shown?.getAttribute('href') ?? null, location.pathname]);
	if (word) {
		const link = shown ?? document.createElement('a');
		[link.textContent, link.href] = word;
		if (!shown) proposal.append(' ', link);
	}
	proposal.hidden = !word && !shown;
}
