/**
 * What a thing is: one function that makes it, and one table of what may be asked of it. Whoever offers a thing, checks
 * what is asked for or tries it out reads the same table. All in numbers and names: metres, +y up, +z the front, its foot at
 * y = 0 and its middle over x = 0 and z = 0. How its stuffs are drawn is for whoever draws it.
 */
import type { Surface } from "../../algorithms/floors";
import { seeded } from "../../algorithms/limits";
import type { Mesh } from "../../algorithms/mesh";
import { randomOf } from "../../algorithms/random";
import type { Flat } from "../../algorithms/solid";
import {
	type Asked,
	understood,
	type WordedValues,
} from "../../algorithms/values";
import type { V } from "../../algorithms/vector";
import type { Written } from "../../algorithms/writing";
import type { StuffName } from "../../parts/household/kinds";
import type { Wash } from "./washes";

export type Part = {
	name: string;
	stuff: StuffName;
	shape: Mesh;
	/** The joint that it moves with. */
	on?: string;
	/** It looks the same when it is turned half round about this place of its front: a file needs only half of it. */
	turns?: Flat;
	/** Other colours that are laid over its own, one after the other (./washes.ts). */
	washes?: readonly Wash[];
	/**
	 * It is a floor, and this is its face: how it is laid, its pile, its pattern, the water on it, and what each of its
	 * eight colours is of. Its shape says of each corner where that lies on it (`extra.on`). Whoever knows nothing of
	 * floors has it all of its one stuff.
	 */
	laid?: { surface: Surface; tones: readonly StuffName[] };
};
/** Where a part turns, or is taken off if it does not turn. */
export type Joint = {
	name: string;
	at: V;
	/** The line it turns about, by the right hand, and by how much it does at the most, in radians. */
	turns?: { about: V; most: number };
};
/** A hand on it: where the palm lies, and which way the thing is from there; `about`: how thick it is there, if the fingers close round it. */
export type Grip = { palm: V; into: V; about?: number };
/**
 * The right hand of whoever stands before its front has it alone. `along`: which way the fingers point from the wrist, for
 * the thing is turned as the hand is; away from them, if it is not said. The thumb is then on the side of -x: of what has
 * a handle, the end that is used is there, and its edge or its face looks along the fingers. `hangs`: it is carried at the
 * end of a hanging arm, and not upright before one; and `low`, if it is so long that its end points at the ground.
 */
export type OneGrip = Grip & { along?: V; hangs?: true | "low" };
/**
 * The place on it that something is done with. It may be any so far from there, if that is `round`; and what is long has
 * its far end so many degrees down as it strikes (`leans`): so nobody has to kneel for what lies on the ground. Of what is
 * eaten, `bites` are the places where that is bitten off, one after the other, each so far `round`.
 */
export type Used = {
	at: V;
	round?: number;
	leans?: number;
	bites?: readonly V[];
};
/**
 * A hand that works it where it stands: turns it on, or draws its door open. `on`: the joint that the hand moves, and goes
 * with. `tips`: it is the tips of the fingers that are there, and not the palm. Of what it closes round, the left hand has
 * the same place from the other side.
 */
export type Working = Reach & {
	on?: string;
	tips?: true;
	/** Where it is that shuts it again, if not at the same place. */
	shuts?: Reach;
};
type Reach = Grip & { along: V };
/** What is there of it only as it is not to begin with, such as a flame: it grows from there to all of its size. */
export type Second = Omit<Part, "on"> & { from: V };
/** What it can be filled with: the wall inside, from its floor up to where it is full, as places so far out and so high. */
export type Fills = { inside: readonly Flat[]; stuff: StuffName };
/**
 * What is written by hand on a flat face of it: the middle of that, which way is up on it and which way it looks. `mark` is
 * what the other colour is of, and `wiped` how much of what was there before is left, 0 to 1.
 */
export type Face = Pick<Written, "wide" | "high"> & {
	at: V;
	up: V;
	out: V;
	with: "chalk" | "pen";
	ink: StuffName;
	mark: StuffName;
	wiped: number;
	/** Nothing, if there is nothing on it but that. */
	text?: Omit<Written, "wide" | "high"> & { seed: number };
};
/** Where something else may lie on it or in it: the middle of the place, how large that is, and how high it is if there is an end to it. */
export type Spot = { at: V; wide: number; deep: number; high?: number };

/** What comes out. */
export type Made = {
	parts: readonly Part[];
	joints?: readonly Joint[];
	/**
	 * `one`: for one hand. `left` and `right`: for both, the left one's at +x, as whoever looks the way that the thing does
	 * has it. `tilt`: how far whoever carries it has the far edge of it up, to look at it, in radians.
	 */
	grips?: {
		one?: OneGrip;
		both?: { left: Grip; right: Grip; tilt?: number };
	};
	spots?: Readonly<Record<string, Spot>>;
	/**
	 * Where people sit on it, side by side: the middle of their hips, as high as what is under them. If it is not said,
	 * one of them sits over the middle of it, as high as the spot called `seat`.
	 */
	seats?: readonly V[];
	/**
	 * What one can do with it who holds it, and with which place of it: to `drink`, what comes to the lips; to `call`, what
	 * comes to the ear; to `show`, the middle of what is to be seen; to `cut` its edge, to `swing` it what strikes, to
	 * `pour` its mouth, to `eat` it the edge that is bitten off, to `wipe` its underside, and to `stir` its end. To `wash`, its
	 * middle; of what has water in it or lets some run, where that is.
	 */
	uses?: Readonly<Record<string, Used>>;
	/** Where it pours from, and which way; and what, if that is not just what the cup is for. */
	pours?: { at: V; way: V; stuff?: StuffName };
	fills?: Fills;
	/** How much of its height is under water, of what is built to float. */
	draught?: number;
	works?: Working;
	/**
	 * One steers by it who sits on it: how far the middle of the rim is from that of the wheel, and how thick it is. It turns
	 * on the joint `wheel`, about the line that goes to whoever sits there; and all of it, on the joint `arm`, out of
	 * their way, as it stands while nobody does.
	 */
	steers?: { round: number; thick: number };
	/**
	 * It is a bow, and lies as it is strung. Its string goes from one of its `ends` to the other, the upper one first, and
	 * is drawn at the `nock` by so much as `far`, away from the handle; the `arrow` lies on it there, and on the hand at
	 * `rest`. Each half bends at the joints `up-0` and `down-0` and on, from the handle out, and moves `string-up` or `string-down` with it.
	 */
	strung?: {
		ends: readonly [V, V];
		nock: V;
		far: number;
		rest: V;
		arrow: readonly Omit<Part, "on">[];
	};
	seconds?: readonly Second[];
	faces?: readonly Face[];
	/** It lies on the floor, and nobody has it in their hands: people walk on it, or it is rolled up, or goes up steps, and is in their way. */
	underfoot?: "flat" | "rolled";
};
export type Thing = Made & {
	/** All that it takes up, shut: wide, high and deep. */
	size: V;
};

/** The two grips of a thing that is the same on both sides, from the left one. */
export const alike = ({ palm, into, ...grip }: Grip) => ({
	left: { palm, into, ...grip },
	right: {
		...grip,
		palm: [-palm[0], palm[1], palm[2]] as const,
		into: [-into[0], into[1], into[2]] as const,
	},
});

/** Metres of width that one takes who sits, and from their hips to the edge before them at the most: beyond, their knees do not bend. */
const EACH = 0.48;
const AHEAD = 0.27;
/** The seats side by side on something so wide and so high that goes as far as `front`. */
export function seatsOf(
	wide: number,
	high: number,
	front: number,
	many = Math.max(1, Math.floor(wide / EACH)),
): V[] {
	return Array.from({ length: many }, (_, i): V => [
		((i + 0.5) / many - 0.5) * wide,
		high,
		Math.max(0, front - AHEAD),
	]);
}

function sizeOf(parts: readonly Part[]): V {
	const low = [Infinity, Infinity, Infinity];
	const high = [-Infinity, -Infinity, -Infinity];
	for (const { shape } of parts)
		for (const [i, v] of shape.position.entries()) {
			const k = i % 3;
			low[k] = Math.min(low[k]!, v);
			high[k] = Math.max(high[k]!, v);
		}
	return high.map((v, k) => v - low[k]!) as unknown as V;
}

/**
 * A thing that can be made. `make` has to come to something whatever is asked of it within the table, all at once too:
 * what does not go together it sees to itself. A value called `high` is how high all of it is, to half a millimetre.
 */
export function thing<const T extends WordedValues>({
	means,
	values,
	make,
}: {
	/** What it is, in one sentence: whoever chooses among things goes by it. */
	means: string;
	values: T;
	make: (asked: Asked<T>, chance: () => number) => Made;
}) {
	return Object.assign(
		/** Makes one; the same values and seed make the same. */
		(asked: Partial<Asked<T>> = {}, seed = 0): Thing => {
			seeded(seed);
			const own = understood(values, asked);
			const made = make(own, randomOf(seed));
			return { ...made, size: sizeOf(made.parts) };
		},
		{ means, values },
	);
}

/** A thing as those see it who do not know which it is: what they ask of it is looked at when they do. */
export type Making = { means: string; values: WordedValues } & {
	make(asked?: Readonly<Record<string, unknown>>, seed?: number): Thing;
}["make"];
