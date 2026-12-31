/**
 * Languages of the site. English sits at the root, so its addresses never change. To add French:
 *   fr: { label: 'Français', lang: 'fr' },
 * then translate pages into src/content/docs/fr/ under the same file names, and the labels into
 * src/content/i18n/fr.json. Pages without a translation show the English one with a notice.
 */
export const locales = {
	root: { label: 'English', lang: 'en' },
};
