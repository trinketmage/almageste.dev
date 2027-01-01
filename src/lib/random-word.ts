type Link = [title: string, href: string];

/** One of the words, but none of those to avoid; undefined if that leaves none. */
export function another(words: Link[], avoid: (string | null)[], random = Math.random): Link | undefined {
	const others = words.filter(([, href]) => !avoid.includes(href));
	return others[Math.floor(random() * others.length)];
}

/** Puts a new word in a RandomWord.astro: not the one it shows, nor the page being read. */
export function propose(proposal: HTMLElement): void {
	const link = proposal.querySelector('a')!;
	const word = another(JSON.parse(proposal.dataset.words!), [link.getAttribute('href'), location.pathname]);
	if (word) [link.textContent, link.href] = word;
	proposal.hidden = !link.href;
}
