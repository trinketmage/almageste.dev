/** Three ways to carry a planet round, for the page about the equant. Circles have a radius of 1. */

export type Sight = { bearing: number; distance: number };
const seen = (x: number, y: number): Sight => ({ bearing: Math.atan2(y, x), distance: Math.hypot(x, y) });

// #region equant
/** The angle at the equant grows steadily. The Earth is at 0. */
export function onEquant(angle: number, offset: number) {
	const [along, across] = [Math.cos(angle), Math.sin(angle)];
	// From the equant to the circle, in the direction of the planet
	const reach = Math.sqrt(1 - (offset * across) ** 2) - offset * along;
	// The centre is at offset, and the equant twice as far
	const x = 2 * offset + reach * along;
	const y = reach * across;
	return { bearing: Math.atan2(y, x), distance: Math.hypot(x, y) };
}
// #endregion

/** The angle at the centre grows steadily, and the Earth is off the centre */
export const offCentre = (angle: number, offset: number) => seen(offset + Math.cos(angle), Math.sin(angle));

/** The real motion, seen from the Sun. Like the others, it starts from the farthest point. */
export function onEllipse(angle: number, eccentricity: number): Sight {
	const mean = angle + Math.PI;
	let E = mean;
	for (let i = 0; i < 30; i++) E = mean + eccentricity * Math.sin(E);
	return seen(eccentricity - Math.cos(E), -Math.sqrt(1 - eccentricity ** 2) * Math.sin(E));
}

/** Eccentricity of the orbit of Mars, from NASA's fact sheet */
export const MARS = 0.0934;

/** The largest errors of a model of Mars over one turn, in degrees and in parts of the radius */
export function errors(model: (angle: number) => Sight) {
	let degrees = 0;
	let distance = 0;
	for (let step = 0; step < 720; step++) {
		const angle = (step * Math.PI) / 360;
		const [ours, real] = [model(angle), onEllipse(angle, MARS)];
		degrees = Math.max(degrees, Math.abs(Math.asin(Math.sin(ours.bearing - real.bearing))) * (180 / Math.PI));
		distance = Math.max(distance, Math.abs(ours.distance - real.distance));
	}
	return { degrees, distance };
}
