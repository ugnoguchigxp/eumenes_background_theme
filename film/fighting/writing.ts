/** Writes the keys of what somebody does, as they have them whose left side is ahead; and the same for the other side. */
import {
	type Foot,
	type Late,
	type Moves,
	parts,
	type Tracks,
	type V,
} from "./body";
import type { Ease } from "./tracks";

const over = ([x, y, z]: V): V => [-x, y, -z];
const footOver = (foot: Foot): Foot => ({
	...foot,
	// (A place on the stage is where it is, whichever side is ahead.)
	at: typeof foot.at === "function" ? foot.at : [foot.at[0], -foot.at[1]],
	yaw: -(foot.yaw ?? 0),
	roll: -(foot.roll ?? 0),
});
/** Where a foot stands. */
export function spot({ at }: Foot) {
	if (typeof at === "function") throw new RangeError("that foot is in the air");
	return at;
}
/** What the left does, the right does, and the other way round. */
export function mirrored(moves: Moves): Moves {
	const { hips, turn, chest, head, left, right, leftHand, rightHand, ...same } =
		moves;
	return {
		...same,
		...(hips && {
			hips: typeof hips === "function" ? hips : [hips[0], -hips[1], hips[2]],
		}),
		...(turn && { turn: over(turn) }),
		...(chest && { chest: over(chest) }),
		...(head && { head: [-head[0], head[1], -head[2], head[3]] }),
		...(left && { right: footOver(left) }),
		...(right && { left: footOver(right) }),
		...(leftHand && { rightHand: leftHand }),
		...(rightHand && { leftHand: rightHand }),
	};
}

/** Puts keys in the tracks of what they say something of. */
export function writing(side: "left" | "right") {
	const tracks = Object.fromEntries(
		parts.map((it) => [it, []]),
	) as unknown as Record<string, { at: number; ease: Ease; is: unknown }[]>;
	/** What is said of their left is of their left. */
	function plain(
		at: number,
		moves: Moves,
		ease: Ease = "flow",
		late: Late = {},
	) {
		for (const [part, is] of Object.entries(moves))
			tracks[part]!.push({
				at: at + (late[part as keyof Late] ?? 0),
				ease,
				is,
			});
	}
	/** One foot goes from where it was last to somewhere else: until then it stays. */
	function step(
		foot: "left" | "right",
		[from, to]: readonly [number, number],
		there: Foot,
		up = 0.07,
	) {
		const last = tracks[foot]!.at(-1) as { at: number; is: Foot };
		if (last.at < from - 0.01) plain(from, { [foot]: last.is }, "stop");
		const middle = (a = 0, b = 0) => (a + b) / 2;
		if (up)
			plain(from + 0.5 * (to - from), {
				[foot]: {
					...there,
					at: [
						middle(spot(last.is)[0], spot(there)[0]),
						middle(spot(last.is)[1], spot(there)[1]),
					],
					up: Math.max(up, middle(last.is.up, there.up)),
					yaw: middle(last.is.yaw, there.yaw),
					heel: Math.max(14, middle(last.is.heel, there.heel)),
				} satisfies Foot,
			});
		plain(to, { [foot]: there }, "stop");
	}
	return {
		plain,
		step,
		/** Said of somebody whose left is ahead, whichever is. */
		key(at: number, moves: Moves, ease?: Ease, late: Late = {}) {
			if (side === "left") return plain(at, moves, ease, late);
			const { left, right, leftHand, rightHand, ...same } = late;
			plain(at, mirrored(moves), ease, {
				...same,
				...(left !== undefined && { right: left }),
				...(right !== undefined && { left: right }),
				...(leftHand !== undefined && { rightHand: leftHand }),
				...(rightHand !== undefined && { leftHand: rightHand }),
			});
		},
		tracks(): Tracks {
			for (const [part, keys] of Object.entries(tracks)) {
				keys.sort((a, b) => a.at - b.at);
				if (!keys.length) throw new RangeError(`nothing is said of ${part}`);
				for (const [i, { at }] of keys.entries())
					if (i && at - keys[i - 1]!.at < 0.005)
						throw new RangeError(`two keys of ${part} at ${at.toFixed(3)}`);
			}
			return tracks as unknown as Tracks;
		},
	};
}
