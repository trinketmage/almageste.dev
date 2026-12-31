import stars from './stars.json' with { type: 'json' };

/** The stars the site calls by name, by Hipparcos number. */
const NAMES: Record<number, string> = {
	7588: 'Achernar',
	21421: 'Aldebaran',
	97649: 'Altair',
	80763: 'Antares',
	69673: 'Arcturus',
	27989: 'Betelgeuse',
	30438: 'Canopus',
	24608: 'Capella',
	746: 'Caph',
	102098: 'Deneb',
	54061: 'Dubhe',
	113368: 'Fomalhaut',
	11767: 'Polaris',
	37826: 'Pollux',
	37279: 'Procyon',
	49669: 'Regulus',
	24436: 'Rigel',
	32349: 'Sirius',
	65474: 'Spica',
	91262: 'Vega',
};

export interface NamedStar {
	name: string;
	/** Right ascension, degrees */
	ra: number;
	/** Declination, degrees */
	dec: number;
}

export const namedStars: NamedStar[] = stars
	.filter(([hip]) => hip in NAMES)
	.map(([hip, ra, dec]) => ({ name: NAMES[hip], ra, dec }))
	.sort((a, b) => a.name.localeCompare(b.name));

export function star(name: string): NamedStar {
	const found = namedStars.find((s) => s.name === name);
	if (!found) throw new Error(`No star called ${name} in named-stars.ts`);
	return found;
}
