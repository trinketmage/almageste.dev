import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, CHARGES, judge, type Charge } from '../src/lib/trial.ts';

const noon = (day: string) => new Date(`${day}T12:00Z`);
const today = noon('2027-01-01');

test('Mercury is never guilty', () => {
	for (const charge of Object.keys(CHARGES) as Charge[])
		for (let day = 0; day < 800; day += 7) assert.match(judge(charge, new Date(Date.UTC(2026, 0, 1, 12) + day * 86_400_000), today).verdict, /not guilty/i);
});

test('the court checks the day, in the right tense', () => {
	const now = judge('printer', today, today);
	assert.equal(now.verdict, 'Not guilty');
	assert.match(now.reason, /^On 1 January 2027 Mercury is going forwards, .* 21\d million km away\. The court suspects the printer\. It is always the printer\.$/);
	assert.equal(now.dates, '9 February to 3 March 2027');

	const past = judge('ex', noon('2026-07-10'), today);
	assert.equal(past.verdict, 'Still not guilty');
	assert.match(past.reason, /^On 10 July 2026 Mercury looked as if it were going backwards\. It was also /);
	assert.equal(past.back, true);

	const future = judge('flight', noon('2027-02-20'), today);
	assert.equal(future.verdict, 'Not guilty, in advance');
	assert.match(future.reason, /Mercury will look as if it were going backwards\. It will also be /);
});

test('dates on both sides of a new year', () => assert.equal(between(noon('2025-12-28'), noon('2026-01-17')), '28 December 2025 to 17 January 2026'));
