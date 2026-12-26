/**
 * What goes on with a thing by itself, as in a film of it: its parts go, turn, grow and come and go by the second. The
 * seconds count from when it comes open; those before that have what it did till then.
 */
import { Euler, Group, Matrix4, Quaternion, Vector3 } from "three";
import type { V } from "../../algorithms/vector";

/** How a part is so many seconds after; what is not said is as it was at the one before. */
export type Key = {
	at: number;
	/** Metres from where it is in its file. */
	to?: V;
	/** Degrees that it is turned, with the clock as those see it who watch. */
	turn?: number;
	/** So many times as large as in its file, or so along each of its sides. */
	size?: number | V;
	seen?: boolean;
	/** How it comes to be so from the one before: slowly at first, slowly at last, or all at once; without it as fast all the way. */
	way?: "in" | "out" | "jump";
};
export type Played = {
	/** What it turns about and grows from, as it lies in its file. */
	about?: V;
	/** It goes along with this other part. */
	with?: string;
	keys: readonly Key[];
	/** Besides, it goes a little larger and smaller, or to and fro by so many degrees, once in so many seconds. */
	breathes?: { every: number; by: number };
	sways?: { every: number; by: number };
};
/** By the names of its parts in its file; what is not among them stays as it is. */
export type Plays = Readonly<Record<string, Played>>;

export type Now = { to: V; turn: number; size: V; seen: boolean };
const WHOLE: Now = { to: [0, 0, 0], turn: 0, size: [1, 1, 1], seen: true };
const sized = (it: number | V): V =>
	typeof it === "number" ? [it, it, it] : it;
const eased = { in: (t: number) => t * t, out: (t: number) => t * (2 - t) };

/** How a part is after so many seconds. */
export function playedAt({ keys, breathes, sways }: Played, seconds: number) {
	let [was, is, since, till]: [Now, Now, number, Key | undefined] = [
		WHOLE,
		WHOLE,
		-Infinity,
		undefined,
	];
	for (const [i, key] of keys.entries()) {
		// (Before the first of them it is as that one has it.)
		if (i && key.at > seconds) {
			till = key;
			const { to = was.to, turn = was.turn, size, seen = was.seen } = key;
			is = { to, turn, size: size === undefined ? was.size : sized(size), seen };
			break;
		}
		const { to = was.to, turn = was.turn, size, seen = was.seen } = key;
		was = { to, turn, size: size === undefined ? was.size : sized(size), seen };
		since = key.at;
	}
	const now = { ...was };
	if (till && till.way !== "jump" && seconds > since) {
		const part = (seconds - since) / (till.at - since);
		const much = till.way ? eased[till.way](part) : part;
		const mixed = (a: V, b: V) =>
			a.map((it, k) => it + (b[k]! - it) * much) as unknown as V;
		now.to = mixed(was.to, is.to);
		now.size = mixed(was.size, is.size);
		now.turn = was.turn + (is.turn - was.turn) * much;
	}
	const wave = ({ every, by }: { every: number; by: number }) =>
		Number.isFinite(seconds)
			? by * Math.sin((2 * Math.PI * seconds) / every)
			: 0;
	if (breathes) {
		const much = 1 + wave(breathes);
		now.size = now.size.map((it) => it * much) as unknown as V;
	}
	if (sways) now.turn += wave(sways);
	return now;
}

export type Playing = {
	object: Group;
	/** Where what is of this part is to be drawn, if that moves. */
	groups: ReadonlyMap<string, Group>;
	set(seconds: number): void;
};
/** `middle`: where the middle of the whole is in its file. */
export function playing(plays: Plays, middle: V): Playing {
	const object = new Group();
	const groups = new Map(
		Object.keys(plays).map((name) => {
			const group = new Group();
			group.matrixAutoUpdate = false;
			return [name, group];
		}),
	);
	for (const [name, { with: along }] of Object.entries(plays))
		(along === undefined ? object : groups.get(along)!).add(groups.get(name)!);
	return {
		object,
		groups,
		set(seconds) {
			for (const [name, part] of Object.entries(plays)) {
				const group = groups.get(name)!;
				const { to, turn, size, seen } = playedAt(part, seconds);
				// (What is as small as nothing is not drawn.)
				group.visible = seen && size.every((it) => it > 0.001);
				const about = (part.about ?? middle).map(
					(it, k) => it - middle[k]!,
				) as unknown as V;
				group.matrix
					.compose(
						new Vector3(...about).add(new Vector3(...to)),
						new Quaternion().setFromEuler(
							new Euler(0, 0, (-turn * Math.PI) / 180),
						),
						new Vector3(...size),
					)
					.multiply(
						new Matrix4().makeTranslation(-about[0], -about[1], -about[2]),
					);
				group.matrixWorldNeedsUpdate = true;
			}
		},
	};
}
