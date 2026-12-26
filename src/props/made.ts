/**
 * A thing that a function makes (../things), as people on a stage have to do with it: where its middle is, where hands go,
 * how it opens, and how much room it takes and has. Numbers alone; ./made-drawn.ts draws it.
 *
 * It is turned round: its front looks at whoever stands before it, and its left is on the side of their left.
 */
import { mended, type WordedValues } from "../algorithms/values";
import { about, add, clamp, scale, sub, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import type { Grip, Grips, Hold, Used, Working } from "../player/drawn";
import type { State, Worn } from "../play";
import type { Joint, Making, OneGrip, Thing } from "../things/kit/thing";
import type { HouseholdFile } from "./household";

type Asked = Readonly<Record<string, unknown>>;
type Ends = Readonly<Record<string, number>>;
export type Held = {
	thing: Thing;
	/** From a place on the thing to the same as it is on the stage, from its middle; and from a way on it to the same there. */
	placed(at: V): V;
	turned(way: V): V;
	/** All that it takes up there: wide, high and deep. */
	size: V;
	grips: Hold;
	/** The places on it that something is done with. */
	uses?: Readonly<Record<string, Used>>;
	/** How far its middle is above its foot. */
	middle: number;
	/** There if a hand works it where it stands: where that is when it is so far on, or open. */
	works?(much: number, shuts?: boolean): Working;
	/** There if one steers by it: where each hand is on the wheel when that is so near, 0 to 1, and turned so far to the left. */
	steers?(near: number, turned: number): { left: Grip; right: Grip };
	/** There if it has a lid that turns and a place in it. */
	opens?: {
		joint: Joint & { turns: NonNullable<Joint["turns"]> };
		grips(much: number): Grips;
		/** What something in it lies on. */
		inside: V;
		/** Wide, high and deep. */
		room: V;
	};
};

/**
 * A thing as a stage has it: with `hand`, whoever holds it has it in one alone; `wears`: where somebody has it on from the
 * beginning of a scene; with `file`, its look is in that (./household.ts), and `within` is what one sees of it where it is
 * bitten off. `grained`: one sees on it what it is of, as grain and veins and gleam (./grain-glsl.ts). `away`: its front
 * looks away from whoever has it, at those who watch.
 */
export type Staged = Making & {
	grained?: true;
	away?: true;
	hand?: "one";
	wears?: Worn;
	file?: HouseholdFile;
	within?: StuffName;
};

/** Metres between it and whoever holds it; and how far off something small is, for the hands themselves take room. */
const CLEAR = 0.01;
const HANDS = 0.12;
/** The same of what one hand has: it is beside them, and may come near. */
const SMALL = 0.05;
/** Away from whoever stands before its front: there the fingers of one hand point. */
const AHEAD: V = [0, 0, -1];
/** Metres that hands are above or below the middle, at the most. */
const NEAR = 0.1;
/** Turned half round, and that alone: ways, and places from its middle. */
const round = ([x, y, z]: V): V => [-x, y, -z];
/** Not turned: its front looks away from whoever stands there. */
const ahead = (it: V): V => it;
/** A quarter: what looks at its left there looks away from whoever stands before it here, and its front at their left. */
const aside = ([x, y, z]: V): V => [z, y, -x];
/** What the hand has from above has a handle across it: the fingers point away from its owner, whichever way it goes. */
const across = ({ into, along = AHEAD, hangs }: OneGrip) =>
	!hangs && into[1] < -0.9 && along[0] < -0.9;
/** Metres from the middle of a lid to each hand that opens it, at the most: about as far apart as shoulders are. */
const APART = 0.2;
/** Where hands take hold of what turns on a joint: at its edge in front, on either side of the middle. */
function edgeOf({ parts }: Thing, joint: string): { left: V; right: V } {
	const corners = parts
		.filter(({ on }) => on === joint)
		.flatMap(({ shape: { position } }) =>
			Array.from(
				{ length: position.length / 3 },
				(_, i) => Array.from(position.subarray(i * 3, i * 3 + 3)) as never as V,
			),
		);
	const front = Math.max(...corners.map(([, , z]) => z));
	const edge = corners.filter(([, , z]) => z > front - 0.002);
	const heights = edge.map(([, y]) => y);
	const high = (Math.min(...heights) + Math.max(...heights)) / 2;
	const wide = Math.max(...edge.map(([x]) => x));
	const out = Math.min(APART, wide * 0.6);
	return { left: [out, high, front], right: [-out, high, front] };
}

/** How far open a lid is when the hands leave it to go on by itself, and over how much of the way they come to rest. */
const LEFT = 0.25;
const REST = 0.12;
/** How far the hands are with a lid that is so far open. */
export function followed(much: number) {
	const over = Math.min(2 * REST, Math.max(0, much - LEFT));
	return Math.min(much, LEFT) + over - over ** 2 / (4 * REST);
}

/** How far a lid that goes on until it is flat has gone over, when it is so far open: not before the hands have left it. */
export const overOf = (much: number) =>
	Math.max(0, (much - LEFT - 2 * REST) / (1 - LEFT - 2 * REST)) ** 2;

/** Radians over the middle of a wheel at which each hand has hold of it. */
const HANDS_ON = 0.3;
/** Which way a palm lies on it: so much of it to the middle, and so much away from whoever drives. */
const [INWARD, AHEAD_OF] = [0.8, 0.6];
/** Where hands are on a wheel, as the thing itself has it. */
function steering({ joints = [], steers }: Thing) {
	const [arm, wheel] = ["arm", "wheel"].map((it) =>
		joints.find(({ name }) => name === it),
	) as [Joint, Joint];
	const { round: far, thick } = steers!;
	const { about: axis } = wheel.turns!;
	/** Up along the wheel: square to its axis, and to what is beside it. */
	const up: V = [0, -axis[2], axis[1]];
	return (g: number, near: number, turned: number): Grip => {
		const at = HANDS_ON * g + (g > 0 ? 0 : Math.PI) - turned;
		const out: V = [Math.cos(at), Math.sin(at) * up[1], Math.sin(at) * up[2]];
		const by = arm.turns!.most * (1 - near);
		const turn = (it: V) => about(arm.turns!.about, by, it);
		// (The palm is on the side that looks at them and a little outside, and the fingers go round behind it.)
		const into = add(scale(out, -INWARD), axis, -AHEAD_OF);
		const place = add(add(wheel.at, out, far), into, -thick / 2);
		return {
			palm: add(arm.at, turn(sub(place, arm.at))),
			into: turn(into),
			along: turn(add(scale(out, AHEAD_OF), axis, -INWARD)),
			about: thick,
		};
	};
}

/** What a function made, or nothing if two hands cannot take hold of it, or `hand` alone cannot. */
export function held(
	thing: Thing,
	{ hand, away }: Pick<Staged, "hand" | "away"> = {},
): Held | undefined {
	const { grips = {}, size, joints = [], spots = {}, uses = {}, works } = thing;
	const { one, both } = grips;
	/** Worked where it stands, afloat, or walked on: nobody has it in their hands. */
	const stays =
		works !== undefined || thing.draught !== undefined || !!thing.underfoot;
	if (!stays && (hand ? !one : !both)) return undefined;
	const way = hand && across(one!) ? aside : away ? ahead : round;
	// (Hands far above it or below it would have to reach round it.)
	const by = both?.left.palm[1] ?? 0;
	const middle = hand ? size[1] / 2 : clamp(size[1] / 2, by - NEAR, by + NEAR);
	const placed = (at: V) => way(sub(at, [0, middle, 0]));
	const turned = ({ palm, into, along, about: thick }: Grip): Grip => ({
		palm: placed(palm),
		into: way(into),
		...(thick !== undefined && { about: thick }),
		...(along && { along: way(along) }),
	});
	const own: Held = {
		thing,
		placed,
		turned: way,
		size: way === aside ? [size[2], size[1], size[0]] : size,
		grips: stays
			? {}
			: hand
				? {
						right: turned({ along: AHEAD, ...one! }),
						thick: SMALL,
						...(one!.hangs && { hangs: one!.hangs }),
						...(way === aside && { over: true }),
					}
				: {
						// (Turned round, what was its right is on the left.)
						left: turned(away ? both!.left : both!.right),
						right: turned(away ? both!.right : both!.left),
						thick: Math.max(HANDS, size[2] / 2 + CLEAR),
						...(both!.tilt && { tilt: both!.tilt }),
					},
		uses: Object.fromEntries(
			Object.entries(uses).map(([how, { at, bites, ...used }]) => [
				how,
				{ ...used, at: placed(at), ...(bites && { bites: bites.map(placed) }) },
			]),
		),
		middle,
		...(works && {
			works(much, shuts) {
				const { on, shuts: other, ...own } = works;
				const { palm, into, along, ...more } = (shuts && other) || own;
				const joint = joints.find(({ name }) => name === on);
				const { at = [0, 0, 0], turns } = joint ?? {};
				const turn = (it: V) =>
					turns ? about(turns.about, turns.most * much, it) : it;
				return {
					...more,
					palm: placed(add(at, turn(sub(palm, at)))),
					into: way(turn(into)),
					along: way(turn(along)),
				};
			},
		}),
	};
	if (thing.steers) {
		const at = steering(thing);
		// (Turned round, what was its left is still that of whoever sits on it: they have their back to where one stands before it.)
		own.steers = (near, by) => ({
			left: turned(at(1, near, by)),
			right: turned(at(-1, near, by)),
		});
	}
	const lid = joints.find(({ name }) => name === "lid");
	const { inside } = spots;
	if (!lid?.turns || !inside) return own;
	const { at, turns } = lid;
	const edge = edgeOf(thing, lid.name);
	const onLid = (from: V, much: number): Grip => {
		const turn = (it: V) => about(turns.about, turns.most * followed(much), it);
		return turned({
			palm: add(at, turn(sub(from, at))),
			// (Against its edge and a little toward each other: so no wrist has to turn far.)
			into: turn([from[0] < 0 ? 0.8 : -0.8, 0, -0.6]),
		});
	};
	return {
		...own,
		opens: {
			joint: { ...lid, turns },
			grips: (much) => ({
				left: onLid(edge.right, much),
				right: onLid(edge.left, much),
			}),
			inside: placed(inside.at),
			room: [inside.wide, inside.high ?? Infinity, inside.deep],
		},
	};
}

/** The same furniture, so far further from whoever stands before it: nothing that opens, runs or is held in one hand. */
function setBack(
	{ parts, grips, spots = {}, seats, faces, ...rest }: Thing,
	by: number,
) {
	const back = ([x, y, z]: V): V => [x, y, z - by];
	const held = ({ palm, ...grip }: Grip) => ({ ...grip, palm: back(palm) });
	return {
		...rest,
		parts: parts.map(({ shape, ...part }) => ({
			...part,
			shape: {
				...shape,
				position: shape.position.map((v, i) => (i % 3 === 2 ? v - by : v)),
			},
		})),
		...(grips?.both && {
			grips: {
				both: { left: held(grips.both.left), right: held(grips.both.right) },
			},
		}),
		spots: Object.fromEntries(
			Object.entries(spots).map(([name, it]) => [
				name,
				{ ...it, at: back(it.at) },
			]),
		),
		...(seats && { seats: seats.map(back) }),
		...(faces && {
			faces: faces.map((it) => ({ ...it, at: back(it.at) })),
		}),
	};
}

/** How far down from the top of a table its edge goes, at the most, where it is measured how far that stands out. */
const EDGE = 0.06;
/**
 * The same thing for a stage: told of otherwise, no larger than people there can hold, or `usual` as one of its kinds. Of
 * what cannot be had it makes the nearest that can: a stage goes on with a work that has something wrong in it. `front`:
 * how far before its place its front may be, in metres; furniture that is deeper than that goes further back instead.
 * `only`: which words of a value there are here. Of a value that can be but one thing nobody is told, for there is nothing
 * to choose.
 */
export function onStage(
	make: Making,
	{
		means = make.means,
		least = {},
		most = {},
		usual = {},
		only = {},
		front = Infinity,
		grained,
		away,
		hand,
		wears,
		within,
	}: {
		means?: string;
		least?: Ends;
		most?: Ends;
		usual?: Readonly<Record<string, number | string>>;
		only?: Readonly<Record<string, readonly string[]>>;
		front?: number;
		grained?: true;
		away?: true;
		hand?: Staged["hand"];
		wears?: Worn;
		within?: StuffName;
	} = {},
): Staged {
	/** What is usual here, but not elsewhere. */
	const other: Record<string, number | string> = {};
	const values = Object.fromEntries(
		Object.entries(make.values).flatMap(([name, was]) => {
			const own = narrowed(name, was);
			if (own.usual !== was.usual) other[name] = own.usual;
			const isSet =
				"of" in own
					? own.of.length === 1
					: "least" in own && own.least === own.most;
			return isSet ? [] : [[name, own]];
		}),
	);
	function narrowed(
		name: string,
		own: WordedValues[string],
	): WordedValues[string] {
		const of = only[name];
		const wanted = usual[name] ?? of?.[0] ?? own.usual;
		if ("of" in own) return { ...own, usual: String(wanted), of: of ?? own.of };
		if ("longest" in own) return { ...own, usual: String(wanted) };
		const [from, to] = [least[name] ?? own.least, most[name] ?? own.most];
		return {
			...own,
			usual: Math.min(to, Math.max(from, Number(wanted))),
			least: from,
			most: to,
		};
	}
	return Object.assign(
		(asked: Asked = {}, seed?: number) => {
			const own = make({ ...other, ...mended(values, asked) }, seed);
			if (front === Infinity) return own;
			// (Of a table that is its top: a cloth hangs before that in folds.)
			const top = own.spots?.top?.at[1] ?? 0;
			let far = 0;
			for (const { shape } of own.parts)
				for (let i = 0; i < shape.position.length; i += 3)
					if (shape.position[i + 1]! > top - EDGE)
						far = Math.max(far, shape.position[i + 2]!);
			return far > front ? setBack(own, far - front) : own;
		},
		{
			means,
			values,
			...(grained && { grained }),
			...(away && { away }),
			...(hand && { hand }),
			...(wears && { wears }),
			...(within && { within }),
		},
	);
}

/** The same of whatever is asked for. */
export function heldOf(make: Staged, asked?: Asked): Held {
	const own = held(make(asked), make);
	if (!own) throw new RangeError(`nobody can hold this: ${make.means}`);
	return own;
}

/** Whether one walks on it as on the floor itself. */
export const isUnderfoot = ({ thing }: Held) => thing.underfoot === "flat";
/** What a thing has to have round its middle to lie anywhere, however far it stands out to one side; and what there is in it. */
export function roomOf(held: Held) {
	const {
		thing: { parts },
		size,
		turned,
		opens,
	} = held;
	// (What lies flat on the floor takes no room of anybody's: it is but so high where its middle is.)
	if (isUnderfoot(held)) {
		const { spots } = held.thing;
		return { size: [0, spots?.top?.at[1] ?? size[1] / 2, 0] as V };
	}
	let [wide, deep] = [0, 0];
	for (const { shape } of parts)
		for (let i = 0; i < shape.position.length; i += 3) {
			const [x, z] = [shape.position[i]!, shape.position[i + 2]!];
			const [a, , b] = turned([x, 0, z]);
			wide = Math.max(wide, Math.abs(a));
			deep = Math.max(deep, Math.abs(b));
		}
	const own: V = [2 * wide, size[1], 2 * deep];
	return { size: own, ...(opens && { in: opens.room }) };
}

/** How much of a thing is under water when it floats: wood, or a vessel with air in it. */
const UNDER = 0.55;
const draughtOf = ({ thing: { size, draught = UNDER * size[1] } }: Held) =>
	draught;
export const floatsOf = (held: Held) => held.middle - draughtOf(held);
/** Metres that it stands out of the water then. */
export const risesOf = (held: Held) => held.thing.size[1] - draughtOf(held);

/** The two states that it has, if any: it can be filled, it is drawn open, or it is turned on. */
export function statesOf({
	thing: { fills, works, strung, joints = [] },
}: Held): readonly [State, State] | undefined {
	if (fills) return ["empty", "full"];
	if (strung) return ["strung", "unstrung"];
	if (!works) return undefined;
	return joints.some(({ name }) => name === "door")
		? ["closed", "open"]
		: ["off", "on"];
}
