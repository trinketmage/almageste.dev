/**
 * Where the planets are on average, as the gears of an orrery show them: in circles, at a constant speed.
 * Mean longitude at J2000 in degrees, and degrees per century, from JPL's approximate elements for
 * 1800 to 2050: https://ssd.jpl.nasa.gov/planets/approx_pos.html. Pluto is from an earlier edition of that table.
 */
export const PLANETS = {
	Mercury: [252.2503235, 149472.67411175],
	Venus: [181.9790995, 58517.81538729],
	Earth: [100.46457166, 35999.37244981],
	Mars: [-4.55343205, 19140.30268499],
	Jupiter: [34.39644051, 3034.74612775],
	Saturn: [49.95424423, 1222.49362201],
	Uranus: [313.23810451, 428.48202785],
	Neptune: [-55.12002969, 218.45945325],
	Pluto: [238.92903833, 145.20780515],
} as const;
export type Planet = keyof typeof PLANETS;

const J2000 = Date.UTC(2000, 0, 1, 12);
const DAY = 86_400_000;
const CENTURY = 36525;

/** Angle round the Sun from the March equinox, anticlockwise seen from the north, 0 to 360 degrees. */
export function meanLongitude(planet: Planet, date: Date): number {
	const [start, rate] = PLANETS[planet];
	const centuries = (date.getTime() - J2000) / DAY / CENTURY;
	return (((start + rate * centuries) % 360) + 360) % 360;
}

/** Days a planet takes to go round the Sun once. */
export const period = (planet: Planet) => (360 / PLANETS[planet][1]) * CENTURY;
