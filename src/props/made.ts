/**
 * A thing that a function makes (../things), as people on a stage have to do with it: where its middle is, where hands go,
 * how it opens, and how much room it takes and has. Numbers alone; ./made-drawn.ts draws it.
 *
 * It is turned round: its front looks at whoever stands before it, and its left is on the side of their left.
 */
import { type Choice, mended, type Range } from "../algorithms/values";
import { about, add, clamp, sub, type V } from "../algorithms/vector";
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
 * bitten off.
 */
export type Staged = Making & {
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

/** What a function made, or nothing if two hands cannot take hold of it, or `hand` alone cannot. */
export function held(thing: Thing, hand?: Staged["hand"]): Held | undefined {
	const { grips = {}, size, joints = [], spots = {}, uses = {}, works } = thing;
	const { one, both } = grips;
	if (!works && (hand ? !one : !both)) return undefined;
	const way = hand && across(one!) ? aside : round;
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
		grips: works
			? {}
			: hand
				? {
						right: turned({ along: AHEAD, ...one! }),
						thick: SMALL,
						...(one!.hangs && { hangs: true }),
						...(way === aside && { over: true }),
					}
				: {
						// (Turned round, what was its right is on the left.)
						left: turned(both!.right),
						right: turned(both!.left),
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
	{ parts, grips, spots = {}, seats, ...rest }: Thing,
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
	};
}

/**
 * The same thing for a stage: told of otherwise, no larger than people there can hold, or `usual` as one of its kinds. Of
 * what cannot be had it makes the nearest that can: a stage goes on with a work that has something wrong in it. `front`:
 * how far before its place its front may be, in metres; furniture that is deeper than that goes further back instead.
 */
export function onStage(
	make: Making,
	{
		means = make.means,
		least = {},
		most = {},
		usual = {},
		front = Infinity,
		hand,
		wears,
	}: {
		means?: string;
		least?: Ends;
		most?: Ends;
		usual?: Readonly<Record<string, number | string>>;
		front?: number;
		hand?: Staged["hand"];
		wears?: Worn;
	} = {},
): Staged {
	/** What is usual here, but not elsewhere. */
	const other: Record<string, number | string> = {};
	const values = Object.fromEntries(
		Object.entries(make.values).map(([name, was]) => {
			const own = narrowed(name, was);
			if (own.usual !== was.usual) other[name] = own.usual;
			return [name, own];
		}),
	);
	function narrowed(name: string, own: Range | Choice): Range | Choice {
		const wanted = usual[name] ?? own.usual;
		if ("of" in own) return { ...own, usual: String(wanted) };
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
			let far = 0;
			for (const { shape } of own.parts)
				for (let i = 2; i < shape.position.length; i += 3)
					far = Math.max(far, shape.position[i]!);
			return far > front ? setBack(own, far - front) : own;
		},
		{ means, values, ...(hand && { hand }), ...(wears && { wears }) },
	);
}

/** The same of whatever is asked for. */
export function heldOf(make: Staged, asked?: Asked): Held {
	const own = held(make(asked), make.hand);
	if (!own) throw new RangeError(`nobody can hold this: ${make.means}`);
	return own;
}

/** What a thing has to have round its middle to lie anywhere, however far it stands out to one side; and what there is in it. */
export function roomOf({ thing: { parts }, size, turned, opens }: Held) {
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
export const floatsOf = ({ middle, thing: { size } }: Held) =>
	middle - UNDER * size[1];

/** The two states that it has, if any: it can be filled, it is drawn open, or it is turned on. */
export function statesOf({
	thing: { fills, works, joints = [] },
}: Held): readonly [State, State] | undefined {
	if (fills) return ["empty", "full"];
	if (!works) return undefined;
	return joints.some(({ name }) => name === "door")
		? ["closed", "open"]
		: ["off", "on"];
}
