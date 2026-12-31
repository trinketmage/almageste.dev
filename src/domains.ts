/** The four domains of the encyclopedia. Their names and descriptions are in src/content/i18n. */
export const DOMAINS = ['core', 'aesthetics', 'space', 'habitats'] as const;
export type Domain = (typeof DOMAINS)[number];
