/** The trial of Mercury: what it is accused of, and where it was on the day. */
import { car, isRetrograde, mercury, pace, stretch } from './retrograde.ts';

/** What happened, and whom the court suspects instead */
export const CHARGES = {
	ex: ['My ex texted me', 'your ex, who has a phone and your number'],
	printer: ['The printer died', 'the printer. It is always the printer'],
	all: ['I replied to all', 'whoever put those two buttons side by side'],
	flight: ['My flight was cancelled', 'the airline'],
	contract: ['I signed something silly', 'page 14, which you did not read'],
	hair: ['I cut my own hair', 'the person holding the scissors'],
} as const;
export type Charge = keyof typeof CHARGES;

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** `9 February to 3 March 2027` */
export function between(start: Date, end: Date): string {
	const first = day.format(start);
	return `${start.getUTCFullYear() === end.getUTCFullYear() ? first.replace(/ \d+$/, '') : first} to ${day.format(end)}`;
}

/** Both days at noon, UTC */
export function judge(charge: Charge, date: Date, today: Date) {
	const back = isRetrograde(date);
	const late = Math.sign(date.getTime() - today.getTime());
	const [was, looked] = late < 0 ? ['was', 'looked'] : late > 0 ? ['will be', 'will look'] : ['is', 'looks'];
	const { distance } = mercury(date);
	const far = `${Math.round(distance / 1e6)} million km`;
	const where = back
		? `On ${day.format(date)} Mercury ${looked} as if it were going backwards. It ${late > 0 ? 'will also be' : `${was} also`} ${far} away.`
		: `On ${day.format(date)} Mercury ${was} going forwards, minding its own business ${far} away.`;
	const { start, end } = stretch(date);
	return {
		verdict: late > 0 ? 'Not guilty, in advance' : back ? 'Still not guilty' : 'Not guilty',
		reason: `${where} The court suspects ${CHARGES[charge][1]}.`,
		direction: back ? 'Backwards, it seems' : 'Forwards',
		pace: `${Math.abs(pace(date)).toFixed(1)}° a day`,
		far,
		car: `${Math.round(car(distance))} metres away`,
		dates: between(start, end),
		back,
	};
}
