// @ts-check
import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { rehypeLinkWords } from './src/lib/link-words.ts';
import { locales } from './src/locales.mjs';

export default defineConfig({
	site: 'https://almageste.dev',
	markdown: {
		// Astro's default processor has no maths; remark and rehype render it at build time
		processor: unified({
			remarkPlugins: [remarkMath],
			// Words with a definition link to it. Before KaTeX, which would hide what is a formula
			rehypePlugins: [rehypeLinkWords, rehypeKatex],
			// Footnotes are the sources of an article: a visible heading, and an arrow that is not an emoji
			remarkRehype: { footnoteLabel: 'Sources', footnoteLabelProperties: {}, footnoteBackContent: '↑' },
		}),
	},
	integrations: [
		starlight({
			title: 'Almageste',
			description: 'An encyclopedia of mathematics, code, space and habitats, worked out in the browser.',
			locales,
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/trinketmage/almageste.dev' }],
			// The sidebar is built from each article's domains, not from folders
			routeMiddleware: './src/routeData.ts',
			pagination: false,
			// KaTeX writes each formula twice, once as TeX source; both would show up in search excerpts
			pagefind: { index: { excludeSelectors: ['.katex-mathml', '.katex-display'] } },
			customCss: [
				'@fontsource-variable/eb-garamond/wght.css',
				'@fontsource-variable/eb-garamond/wght-italic.css',
				'@fontsource/ibm-plex-mono/400.css',
				'@fontsource/ibm-plex-mono/500.css',
				'katex/dist/katex.min.css',
				'./src/styles/theme.css',
			],
			components: {
				Hero: './src/components/Hero.astro',
				PageTitle: './src/components/PageTitle.astro',
				Footer: './src/components/Footer.astro',
				PageFrame: './src/components/PageFrame.astro',
			},
			expressiveCode: {
				themes: ['vitesse-dark', 'vitesse-light'],
				useStarlightUiThemeColors: true,
				styleOverrides: { borderRadius: '2px', codeFontSize: '0.875rem' },
			},
			head: [
				{
					// Dark unless the reader chose otherwise; runs before Starlight reads the choice
					tag: 'script',
					content: "try{localStorage.getItem('starlight-theme')===null&&localStorage.setItem('starlight-theme','dark')}catch{}",
				},
			],
		}),
	],
});
