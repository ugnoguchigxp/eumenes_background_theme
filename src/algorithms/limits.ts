/**
 * What stops a value that nothing sound would come of. Values may come from a file or from a page, so what is
 * no number at all is stopped too.
 */

/** Stops a value that is out of its range, and says which it is and how far it may go. */
export function within(what: string, value: number, low: number, high: number) {
	if (typeof value === "number" && value >= low && value <= high) return;
	const [from, to] = [low, high].map((end) => Number(end.toPrecision(6)));
	throw new RangeError(`${what} goes from ${from} to ${to}, not ${value}`);
}
/** The same for how many there are of something. */
export function counted(
	what: string,
	value: number,
	low: number,
	high: number,
) {
	if (!Number.isInteger(value))
		throw new RangeError(`${what} is a whole number, not ${value}`);
	within(what, value, low, high);
}
/** Stops what is not two values, each in its range. */
export function both(
	what: string,
	pair: readonly [number, number],
	low: number,
	high: number,
) {
	if (!Array.isArray(pair) || (pair as unknown[]).length !== 2)
		throw new RangeError(`${what} is two numbers, not ${pair}`);
	for (const value of pair) within(what, value, low, high);
}

/** Metres: far past anything made here, and well within what 32 bits hold. */
const LEAST = 1e-6;
const MOST = 1e9;
/** Stops what is no length. */
export function positive(what: string, value: number) {
	if (!(typeof value === "number" && value >= LEAST && value <= MOST))
		throw new RangeError(`${what} is a length, not ${value}`);
}
/** Stops what is no list, or has too few or too many in it. */
export function listed(
	what: string,
	list: readonly unknown[],
	low: number,
	high: number,
) {
	if (!Array.isArray(list))
		throw new RangeError(`${what} is a list, not ${list}`);
	counted(`how many ${what}`, (list as unknown[]).length, low, high);
}
/** Stops what is no number, or no place on anything made here. */
export const placed = (what: string, value: number) =>
	within(what, value, -MOST, MOST);
/** Stops what is no seed. */
export function seeded(seed: number) {
	if (!Number.isSafeInteger(seed))
		throw new RangeError(`the seed is a whole number, not ${seed}`);
}
