import type { ImageMetadata } from 'astro';

const pictures = import.meta.glob<{ default: ImageMetadata }>('../pictures/**/*.jpg', { eager: true });

/** The picture of a page, by its file name: `encyclopedia/ptolemy` */
export const picture = (id: string): ImageMetadata | undefined => pictures[`../pictures/${id}.jpg`]?.default;
