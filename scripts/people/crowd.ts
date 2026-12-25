/** Many people who belong in one picture: no two alike, and of every sort as many as there should be. */
import { type Asked, dice, type Person, settled } from "./asked";
import { blends } from "./choices";

/** Every card once in each round, in an order of its own. */
function deck<T>(d: ReturnType<typeof dice>, cards: readonly T[]) {
	let left: T[] = [];
	return () => {
		if (!left.length) {
			left = cards.slice();
			for (let i = left.length - 1; i > 0; i--) {
				const k = Math.floor(d.next() * (i + 1));
				[left[i], left[k]] = [left[k]!, left[i]!];
			}
		}
		return left.pop()!;
	};
}
const built = ({ body: { weight = 0, height = 0, muscle = 0 } }: Person) =>
	muscle > 0.8
		? "strong"
		: weight > 1.2
			? "heavy"
			: weight < -1
				? "thin"
				: height > 0.8
					? "tall"
					: height < -0.8
						? "short"
						: "middling";
/** What a colour is called at a glance: a few words do for all clothes. */
function called(colour: string) {
	const [r, g, b] = [1, 3, 5].map(
		(i) => Number.parseInt(colour.slice(i, i + 2), 16) / 255,
	) as [number, number, number];
	const [low, high] = [Math.min(r, g, b), Math.max(r, g, b)];
	if (high < 0.27) return "black";
	if ((high - low) / high < 0.14) return high > 0.72 ? "white" : "grey";
	if (high === b) return r > g * 1.15 ? "plum" : "blue";
	if (high === g) return "green";
	return b > g * 0.9
		? "red"
		: low > 0.6
			? "white"
			: g > r * 0.62
				? "tan"
				: "red";
}
/** What of two people looks the same from across a street. */
function alike(a: Person, b: Person) {
	const outer = (p: Person) =>
		p.wear.over === "none" ? p.wear.top : p.wear.over;
	const colour = (p: Person) =>
		p.wear.over === "none" ? p.wear.topColour : p.wear.overColour;
	const legs = ({ wear }: Person) =>
		called(wear.bottom === "none" ? wear.topColour : wear.bottomColour);
	const [hair, over, bottom] = [
		a.hair.kind === b.hair.kind && a.hair.hat === b.hair.hat,
		outer(a) === outer(b),
		a.wear.bottom === b.wear.bottom,
	];
	return (
		(hair ? 3 : 0) +
		(over ? 3 : 0) +
		(bottom ? 1 : 0) +
		(hair && over ? 20 : 0) +
		(called(colour(a)) === called(colour(b)) ? 1.5 : 0) +
		// Left to chance most would go in blue.
		(legs(a) === legs(b) ? 2.5 : 0) +
		(Math.abs(a.look.skin - b.look.skin) < 0.06 ? 0.7 : 0) +
		// Hats make people differ so well that most would wear one.
		(a.hair.hat !== "none" && b.hair.hat !== "none" ? 2.5 : 0) +
		(a.look.hair === b.look.hair ? 0.5 : 0) +
		(built(a) !== "middling" && built(a) === built(b) ? 2 : 0) +
		(a.pose === b.pose ? 0.5 : 0)
	);
}

/** The same number gives the same people, and the first of many are those of few. */
export function crowd(seed: number, count: number): Asked[] {
	const d = dice(seed * 17 + 9);
	const sexes = deck(d, [-1, -1, 1, 1]);
	const ages = deck<[from: number, to: number]>(d, [
		[19, 25],
		[22, 30],
		[25, 34],
		[27, 38],
		[30, 42],
		[33, 45],
		[20, 40],
		[24, 45],
		[45, 58],
		[50, 66],
		[60, 74],
		[66, 82],
	]);
	const looks = deck(d, blends);
	const all: { asked: Asked; person: Person }[] = [];
	while (all.length < count) {
		const same: Asked = {
			sex: sexes() * d.in(0.7, 1),
			age: Math.round(d.in(...ages())),
			blend: looks().name,
		};
		const near = all.slice(-23);
		let best: (typeof all)[number] | undefined;
		let least = Number.POSITIVE_INFINITY;
		for (let i = 0; i < 16; i++) {
			const asked = { seed: Math.floor(d.next() * 1e6), ...same };
			const person = settled(asked);
			const much = near.reduce(
				(a, other, k) =>
					a + alike(person, other.person) * (near.length - k <= 11 ? 1 : 0.35),
				0,
			);
			if (much < least) {
				least = much;
				best = { asked, person };
			}
		}
		all.push(best!);
	}
	return all.map(({ asked }) => asked);
}
