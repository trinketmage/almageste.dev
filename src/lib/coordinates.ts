/** The two orders of a pair of coordinates. The article prints the regions below, and tests/coordinates.test.ts checks them. */
import { distance } from './globe.ts';

const RAD = Math.PI / 180;

export interface LatLng {
	lat: number;
	lng: number;
}

// #region order
/** A latitude stops at 90, so a larger number gives the order away. */
export function order([first, second]: [number, number]) {
	if (Math.abs(first) > 90) return 'lng, lat';
	if (Math.abs(second) > 90) return 'lat, lng';
	return 'unknown';
}
// #endregion

/** Two figures for the degrees of latitude, three for longitude. */
export function position({ lat, lng }: LatLng): string {
	const write = (angle: number, figures: number, letter: string) => {
		const total = Math.round(Math.abs(angle) * 6000); // 1/100 minutes
		const degrees = String(Math.floor(total / 6000));
		const minutes = ((total % 6000) / 100).toFixed(2);
		const padded = degrees.padStart(figures, '0');
		return `${padded}°${minutes.padStart(5, '0')}′${letter}`;
	};
	const latitude = write(lat, 2, lat < 0 ? 'S' : 'N');
	const longitude = write(lng, 3, lng < 0 ? 'W' : 'E');
	return `${latitude} ${longitude}`;
}

// #region course
/** The course at the start of a great circle, clockwise from north. */
export function course(from: LatLng, to: LatLng): number {
	const a = from.lat * RAD;
	const b = to.lat * RAD;
	const turn = (to.lng - from.lng) * RAD;
	const east = Math.cos(b) * Math.sin(turn);
	const along = Math.sin(a) * Math.cos(b) * Math.cos(turn);
	const north = Math.cos(a) * Math.sin(b) - along;
	return (Math.atan2(east, north) / RAD + 360) % 360;
}
// #endregion

/** The place that the same two numbers give in the other order; its latitude may not exist. */
export const swapped = ({ lat, lng }: LatLng): LatLng => ({ lat: lng, lng: lat });

/** In km on the Earth */
export const apart = (from: LatLng, to: LatLng) => distance([from.lat, from.lng], [to.lat, to.lng]);

/** Places to try, and where their numbers lead in the other order, if anywhere */
export const PLACES: (LatLng & { name: string; lands?: string })[] = [
	{ name: 'The Eiffel Tower', lat: 48.8584, lng: 2.2945, lands: 'In the Indian Ocean, off Somalia' },
	{ name: 'Cairo', lat: 30.0444, lng: 31.2357, lands: 'In Alexandria' },
	{ name: 'Delhi', lat: 28.6139, lng: 77.209, lands: 'In the Barents Sea, near Svalbard' },
	{ name: 'Nairobi', lat: -1.2921, lng: 36.8219, lands: 'In the Mediterranean, off Spain' },
	{ name: 'New York', lat: 40.7128, lng: -74.006, lands: 'On the ice of Antarctica' },
	{ name: 'Rio de Janeiro', lat: -22.9068, lng: -43.1729, lands: 'In the South Atlantic' },
	{ name: 'Sydney', lat: -33.8688, lng: 151.2093 },
	{ name: 'Tokyo', lat: 35.6762, lng: 139.6503 },
];

/** What the map says about a place, read in both orders */
export function readings(place: LatLng & { name?: string; lands?: string }) {
	const other = swapped(place);
	const exists = Math.abs(other.lat) <= 90;
	return {
		pair: `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`,
		right: position(place),
		where: place.name ?? 'The point you chose',
		wrong: exists ? position(other) : `Latitude ${other.lat.toFixed(4).replace('-', '−')}°`,
		lands: exists ? (place.lands ?? `${Math.round(apart(place, other)).toLocaleString('en-GB')} km away`) : 'Nowhere: a latitude stops at 90°',
		apart: exists ? `${Math.round(apart(place, other)).toLocaleString('en-GB')} km` : '–',
		exists,
	};
}
