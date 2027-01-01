import { execFileSync } from 'node:child_process';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const known = new Map<string, History | undefined>();

export interface History {
	published: string;
	modified: string;
}

function read(path: string): History | undefined {
	try {
		// A copy without its history would date every page to the last commit: better no date than a wrong one
		if (git('rev-parse', '--is-shallow-repository') === 'true') return;
		const dates = git('log', '--format=%cI', '--', path).split('\n');
		return dates[0] ? { published: dates.at(-1)!, modified: dates[0] } : undefined;
	} catch {
		return; // not a git repository
	}
}

/** When a file, or anything in a folder, was first and last committed. */
export function history(path: string): History | undefined {
	if (!known.has(path)) known.set(path, read(path));
	return known.get(path);
}

const DOCS = 'src/content/docs';

/** The dates of a page, by file name. A page that lists others changes when they do. */
export const pageHistory = (id: string) =>
	history(id === 'index' ? DOCS : id === 'encyclopedia' ? `${DOCS}/encyclopedia` : `${DOCS}/${id}.mdx`);
