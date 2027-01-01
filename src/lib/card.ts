import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';

/** The picture shown with a link to a page on social networks and in search results. */
export const CARD = { width: 1200, height: 630 };
const INK = '#0a1120'; // the background of the 3D scenes
const SIDE = CARD.height;

const file = (path: string) => readFileSync(join(process.cwd(), path));
const face = (style: 'normal' | 'italic') => ({
	name: 'EB Garamond',
	style,
	data: file(`node_modules/@fontsource-variable/eb-garamond/files/eb-garamond-latin-wght-${style}.woff2`),
});
const fonts = [face('normal'), face('italic')];
const mark = `data:image/svg+xml;base64,${file('public/favicon.svg').toString('base64')}`;

type Style = Record<string, string | number>;
const box = (style: Style, children: unknown) => ({ type: 'div', key: null, props: { style: { display: 'flex', ...style }, children } });

/** A page with a picture in src/pictures, under its own file name, shows it; the others show the star chart. */
const picture = (id: string) => [id, 'chart'].map((name) => `src/pictures/${name}.jpg`).find((path) => existsSync(path))!;

export async function card({ id, title, description, label }: { id: string; title: string; description: string; label: string }): Promise<Uint8Array<ArrayBuffer>> {
	const words = box(
		{
			width: '100%',
			height: '100%',
			boxSizing: 'border-box',
			padding: '56px 64px',
			flexDirection: 'column',
			justifyContent: 'space-between',
			color: '#f3eee2',
			// The picture fades in from behind the words
			backgroundImage: `linear-gradient(90deg, ${INK} 47.5%, rgba(10, 17, 32, 0.82) 56%, rgba(10, 17, 32, 0) 72%)`,
		},
		[
			box({ fontStyle: 'italic', fontSize: 34, color: '#ec6a4c' }, label),
			box({ flexDirection: 'column', width: 620, gap: 22 }, [
				box({ fontSize: title.length > 24 ? 76 : 96, lineHeight: 1, letterSpacing: '-0.02em' }, title),
				box({ fontSize: 33, lineHeight: 1.3, color: '#dedbd3' }, description),
			]),
			box({ alignItems: 'center', gap: 16, fontSize: 32 }, [{ type: 'img', key: null, props: { src: mark, width: 44, height: 44 } }, 'almageste.dev']),
		]
	);
	const svg = await satori(words, { ...CARD, fonts });
	const image = await sharp({ create: { ...CARD, channels: 3, background: INK } })
		.composite([{ input: picture(id), left: CARD.width - SIDE, top: 0 }, { input: Buffer.from(svg) }])
		.jpeg({ quality: 86, mozjpeg: true })
		.toBuffer();
	return new Uint8Array(image);
}
