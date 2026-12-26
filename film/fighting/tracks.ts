/** Numbers that go from key to key: fast into a blow, all at once out of one, and never past what a key says. */

/**
 * How a key is come to and left. `flow`: on the way to the next. `hit`: at full speed, and there it stops. `burst`: from
 * rest, all at once. `stop`: at rest on both sides.
 */
export type Ease = "flow" | "hit" | "burst" | "stop";
export type Keyed<T> = { at: number; ease: Ease; is: T };

/** How many times as fast as on average one is at the fast end of a way; over 3 it would go past its end. */
const FAST = 2.6;

/** The two keys that a second lies between, and those next to them. */
function around(keys: readonly { at: number }[], second: number) {
	let k = 0;
	while (k < keys.length - 2 && keys[k + 1]!.at <= second) k++;
	return k;
}
/**
 * The numbers at a second. `of` says what they are at a key: that may itself go with the second, as a hand does that is
 * held before a breast that turns.
 */
export function sampled<T>(
	keys: readonly Keyed<T>[],
	second: number,
	of: (is: T, key: number) => readonly number[],
): number[] {
	const first = keys[0]!;
	if (keys.length < 2 || second <= first.at) return [...of(first.is, 0)];
	const last = keys.length - 1;
	if (second >= keys[last]!.at) return [...of(keys[last]!.is, last)];
	const k = around(keys, second);
	const at = (i: number) => of(keys[i]!.is, i);
	const [a, b] = [at(k), at(k + 1)];
	const before = k > 0 ? at(k - 1) : undefined;
	const after = k + 2 <= last ? at(k + 2) : undefined;
	const long = keys[k + 1]!.at - keys[k]!.at;
	const x = (second - keys[k]!.at) / long;
	return a.map((from, i) => {
		const to = b[i]!;
		const slope = (to - from) / long;
		/** Through a key without a corner, and at rest where it turns back (Fritsch and Butland). */
		const through = (other: number | undefined, gap: number) => {
			if (other === undefined || other * slope <= 0) return 0;
			const [near, far] = [2 * gap + long, gap + 2 * long];
			return (near + far) / (near / other + far / slope);
		};
		const [leaves, comes] = [keys[k]!.ease, keys[k + 1]!.ease];
		const start =
			leaves === "burst"
				? FAST * slope
				: leaves === "flow" && before
					? through(
							(from - before[i]!) / (keys[k]!.at - keys[k - 1]!.at),
							keys[k]!.at - keys[k - 1]!.at,
						)
					: 0;
		const end =
			comes === "hit"
				? FAST * slope
				: comes === "flow" && after
					? through(
							(after[i]! - to) / (keys[k + 2]!.at - keys[k + 1]!.at),
							keys[k + 2]!.at - keys[k + 1]!.at,
						)
					: 0;
		const [xx, xxx] = [x * x, x * x * x];
		return (
			from * (2 * xxx - 3 * xx + 1) +
			start * long * (xxx - 2 * xx + x) +
			to * (3 * xx - 2 * xxx) +
			end * long * (xxx - xx)
		);
	});
}

/** From one second of the fight to another it goes so many times as fast as it would. */
export type Pace = { from: number; to: number; rate: number };
/** Which second of the fight is seen at a second of the film, and how long the whole of it lasts there. */
export function clockOf(paces: readonly Pace[], long: number) {
	const edges = [...new Set([0, long, ...paces.flatMap((p) => [p.from, p.to])])]
		.filter((at) => at >= 0 && at <= long)
		.sort((a, b) => a - b);
	let film = 0;
	const parts = edges.slice(1).map((to, i) => {
		const from = edges[i]!;
		const middle = (from + to) / 2;
		const rate = paces.find((p) => middle > p.from && middle < p.to)?.rate ?? 1;
		const part = { from, rate, begins: film };
		film += (to - from) / rate;
		return part;
	});
	return {
		long: film,
		fight(second: number) {
			const part = parts.findLast((it) => it.begins <= second) ?? parts[0]!;
			return Math.min(long, part.from + (second - part.begins) * part.rate);
		},
		film(fight: number) {
			const part = parts.findLast((it) => it.from <= fight) ?? parts[0]!;
			return part.begins + (fight - part.from) / part.rate;
		},
	};
}
