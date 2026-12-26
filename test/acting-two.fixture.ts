/** Two who hand things to each other and open them, on a flat floor with a table, in numbers alone. */
import { Matrix4, Vector3 } from "three";
import { acting, type Acted } from "../scripts/play/acting/act";
import { builtOf } from "../scripts/play/acting/built";
import { LET } from "../scripts/play/acting/lifting";
import { castOf } from "../scripts/play/acting/index";
import { dresser } from "../scripts/play/acting/people";
import { readModel } from "../scripts/people/model";
import { made } from "../scripts/play/made";
import { registered } from "../scripts/play/registered";
import {
	check,
	sceneAt,
	timetables,
	type PersonNow,
	type StagePlan,
} from "../src/play";
import { endsOf } from "../src/algorithms/values";
import type { Around, Hold, PersonDrawn, PropDrawn } from "../src/player";
import { placing } from "../src/player/places";
import { createBaby } from "../src/props/baby";
import { createGiantPeach } from "../src/props/giant-peach";
import { drawnBy } from "../src/props/made-drawn";
import type { Making } from "../src/things/kit/thing";
import { asked, palmOf, placed, soleOf } from "./acting.fixture";

const file = `${import.meta.dir}/../scripts/people/people.bin`;
export const { rig, dress } = dresser(readModel(await Bun.file(file).bytes()));

/** What a function makes, by its name (../scripts/play/made.ts). */
export const names = [
	"chest",
	"stool",
	"chair",
	"kettle",
	"tub",
	"letter",
	"sword",
	"blade",
	"staff",
	"bow",
	"pistol",
	"shield",
	"barrel",
	"basket",
	"hammer",
	"mug",
	"knife",
	"phone",
	"plate",
	"bread",
	"apple",
	"milk",
	"coffee-tin",
	"spoon",
	"cutting-board",
	"dish-towel",
	"pen",
	"wrench",
] as const;
/** And what is built into stages. */
export const builtIn = [
	"tap",
	"hob",
	"fridge",
	"toggle",
	"toilet",
	"settle",
	"sofa",
	"bed",
	"table",
	"drivingseat",
] as const;
type MadeName = (typeof names | typeof builtIn)[number];
/** The same, as large and as full as it can be asked for. */
type Largest = `largest-${MadeName}`;
const largest = ({ values }: Making) =>
	Object.fromEntries(
		Object.entries(values).map(([name, own]) => [name, endsOf(own).at(-1)!]),
	);
export const things = {
	peach: createGiantPeach(),
	baby: createBaby(),
	...(Object.fromEntries(
		Object.entries(made).flatMap(([name, { make }]) => [
			[name, drawnBy(make)()],
			[`largest-${name}`, drawnBy(make)(largest(make))],
		]),
	) as Record<MadeName | Largest, PropDrawn>),
};
export type Thing = keyof typeof things;

const tall = { seed: 22, sex: 1, age: 30, body: { height: 2.4 } };
const short = { seed: 21, sex: -1, age: 40, body: { height: -2.4 } };
const old = { seed: 12, sex: -1, age: 85 };
const child = { seed: 5, age: 6 };
/** Who are furthest from the middle: very tall, very short, very old and a child. */
export const extremes = { tall, short, old, child };
const some = (i: number) => asked[i]!;
/** Twenty pairs of differing builds: the first of each gives first. */
export const pairs: [Record<string, unknown>, Record<string, unknown>][] = [
	[tall, short],
	[short, tall],
	[tall, child],
	[child, tall],
	[old, child],
	[child, old],
	[short, child],
	[tall, old],
	[old, short],
	[tall, some(21)],
	[child, { seed: 8, age: 9 }],
	[some(0), some(1)],
	[some(2), some(3)],
	[some(4), some(5)],
	[some(6), some(7)],
	[some(8), some(9)],
	[some(10), child],
	[some(22), tall],
	[old, some(15)],
	[short, some(17)],
];

const stage: StagePlan = {
	version: 1,
	means: "A flat floor with a table",
	marks: {
		here: { means: "", at: [0, 0], spot: [0, 0.6] },
		beside: { means: "", at: [0.95, 0], spot: [0.95, 0.6] },
		table: { means: "", at: [0, 3], spot: [0, 3.6], high: 0.6 },
		there: { means: "", at: [2.6, 1.3], spot: [3.2, 1.3] },
	},
	ways: [
		{ between: ["here", "beside"] },
		{ between: ["beside", "there"] },
		{ between: ["here", "table"], by: [[1, 1.5]] },
		{ between: ["there", "table"] },
	],
	reach: [["here", "beside"]],
	streams: {},
	shots: {
		wide: { means: "", eye: [0, 1.5, 5], to: [0, 1, 0], fov: 40 },
		medium: { means: "", eye: [0, 1.5, 3], to: [0, 1, 0], fov: 30 },
		above: { means: "", eye: [0, 8, 1], to: [0, 0, 0], fov: 40 },
	},
	opening: "wide",
};

type Event = Record<string, unknown>;
/** One hands it over, the other carries it off the wrong way round, puts it down, and hands it back. */
export const handingOn = (what: Thing): Event[] => [
	{ do: "pickUp", who: "one", what },
	{ do: "give", who: "one", what, to: "two" },
	{ do: "walk", who: "two", to: "there" },
	{ do: "putDown", who: "two", what },
	{ do: "pickUp", who: "two", what },
	{ do: "walk", who: "two", to: "beside" },
	{ do: "give", who: "two", what, to: "one" },
	{ do: "putDown", who: "one", what },
];
/** One opens the peach, takes the baby out of it and hands it over, and it is laid down. */
export const openingUp: Event[] = [
	{ do: "open", who: "one", what: "peach" },
	{ do: "pickUp", who: "one", what: "baby" },
	{ do: "give", who: "one", what: "baby", to: "two" },
	{ do: "putDown", who: "two", what: "baby" },
];
export const onTable: Event[] = [
	{ do: "open", who: "one", what: "peach" },
	{ do: "pickUp", who: "one", what: "baby" },
	{ do: "walk", who: "one", to: "there" },
	{ do: "putDown", who: "one", what: "baby" },
];

export type One = ReturnType<typeof one>;
export function one(who: Record<string, unknown>) {
	const dressed = dress(castOf(who));
	const built = builtOf(rig, dressed);
	return { dressed, built };
}
export type Id = "one" | "two";

export type Scene2 = ReturnType<typeof played>;
export function played(
	pair: [Record<string, unknown>, Record<string, unknown>],
	/** One after the other; those of a list at once. */
	events: (Event | Event[])[],
	at: Record<string, string>,
	{
		floor = stage,
		are,
		groundAt = () => 0,
	}: {
		floor?: StagePlan;
		are?: Record<string, string>;
		groundAt?: (x: number, z: number) => number;
	} = {},
) {
	/** All that may be there, and what is built into the stage. */
	const there: Record<string, PropDrawn> = {
		...things,
		...Object.fromEntries(
			Object.entries(floor.fixtures ?? {}).map(([id, { prop, values }]) => [
				id,
				drawnBy(made[prop]!.make)(values),
			]),
		),
	};
	const all = { ...registered, stages: { floor } };
	const cast = { one: one(pair[0]), two: one(pair[1]) };
	const written = events.map((event, i) => ({
		id: `b${i}`,
		events: [event].flat().map((it, k) => ({
			id: k ? `e${i}-${k}` : `e${i}`,
			...it,
		})),
	}));
	const judged = check(
		{
			format: 2,
			title: "",
			seed: 1,
			cast: (["one", "two"] as const).map((id) => ({
				id,
				name: "",
				person: {},
			})),
			props: Object.keys(things)
				.filter((id) => id in at)
				.map((id) => ({
					id,
					name: "",
					prop: id === "peach" ? "giant-peach" : id.replace("largest-", ""),
				})),
			scenes: [
				{
					id: "s1",
					title: "",
					stage: "floor",
					time: "day",
					begins: { at, ...(are && { are }) },
					beats: written,
				},
			],
		},
		all,
	);
	if (!judged.work || judged.faults.length)
		throw new Error(JSON.stringify(judged.faults));
	const [table] = timetables(judged, all, {
		bodies: { one: cast.one.built.body, two: cast.two.built.body },
	});
	const drawn = new Map(
		Object.entries(cast).map(([id, { built }]) => [
			id,
			{ eyes: built.eyes, stature: built.stature } as PersonDrawn,
		]),
	);
	const places = placing(
		floor,
		{ groundAt, waterAt: () => 0 },
		drawn,
		new Map(Object.entries(there)),
	);
	const acts = { one: acting(cast.one.built), two: acting(cast.two.built) };
	const scene = (second: number) => {
		const all = sceneAt(table!, second);
		for (const [id, { opens }] of Object.entries(there)) {
			const { open = 0, ...it } = all.things.get(id) ?? {};
			opens?.set(open, "flat" in it);
		}
		return { all, ...places(all, second) };
	};
	return {
		cast,
		there,
		events: table!.events,
		moves: table!.people,
		seconds: table!.to,
		scene,
		at(id: Id, second: number) {
			const { all, around } = scene(second);
			const now = all.people.get(id)!;
			return { now, around, acted: acts[id](now, second, around) };
		},
	};
}

export type Now = { now: PersonNow; around: Around; acted: Acted };
/** The middle of the skin of a palm, as `palmOf` picks its corners. */
export function middleOf(corners: Float32Array) {
	const out = new Vector3();
	for (let i = 0; i < corners.length; i += 3)
		out.add(new Vector3().fromArray(corners, i));
	return out.divideScalar(corners.length / 3);
}
export const at = (place: Matrix4) =>
	new Vector3().setFromMatrixPosition(place);

const SIDES = ["left", "right"] as const;
/** Metres that a palm is off where it has a thing, or nothing if that hand has no part in it. */
export function offGrip(
	grips: Hold,
	turned: boolean | undefined,
	side: (typeof SIDES)[number],
	palm: Vector3,
	thing: Matrix4,
): number | undefined {
	const grip = grips[turned ? (side === "left" ? "right" : "left") : side];
	if (!grip) return undefined;
	const at = palm.clone().applyMatrix4(thing.clone().invert());
	if (!grips.hangs) return at.distanceTo(new Vector3(...grip.palm));
	// What has a handle may be any way round in the hand: this goes by how far the palm is from the middle of that.
	const into = new Vector3(...grip.into);
	const half = grip.about! / 2;
	const axis = new Vector3(...grip.along!).cross(into).normalize();
	const own = at.sub(new Vector3(...grip.palm).addScaledVector(into, half));
	const along = own.dot(axis);
	return Math.hypot(along, own.addScaledVector(axis, -along).length() - half);
}
/** Seconds from one picture to the next, as they are shown at the least. */
export const PICTURE = 1 / 24;

export type Worst = {
	/** Metres that a palm is off its grip while the hands are on it. */
	palm: number;
	/** Metres that a wrist goes from one picture to the next while something is handed over or opened. */
	wrist: number;
	/** Metres and turn by which what is handed over differs between the two who have it, as it changes hands. */
	swap: number;
	/** Metres that a sole that is down goes over the floor from one picture to the next. */
	slide: number;
};

/**
 * The worst that happens where one of the pair hands something over or opens it: and, if `feet`, to their feet in the
 * whole scene.
 */
export function measured(
	pair: [Record<string, unknown>, Record<string, unknown>],
	events: Event[],
	where: Record<string, string>,
	feet = false,
): Worst {
	const s = played(pair, events, where);
	const worst: Worst = { palm: 0, wrist: 0, swap: 0, slide: 0 };
	// (Not a number is the worst of all.)
	const put = (of: keyof Worst, much: number) => {
		if (!(much <= worst[of])) worst[of] = much;
	};
	const palms = {
		one: SIDES.map((side) => palmOf(s.cast.one, side)),
		two: SIDES.map((side) => palmOf(s.cast.two, side)),
	};
	for (const event of s.events) {
		const written = events[Number(event.id.slice(1))]!;
		if (written.do !== "give" && written.do !== "open") continue;
		const prop = things[written.what as Thing];
		for (const id of [written.who, written.to].filter(Boolean) as Id[]) {
			const move = s.moves
				.get(id)!
				.moves.find(
					(it) =>
						it.act !== "walk" &&
						it.from >= event.from - 1e-6 &&
						it.to <= event.to + 1e-6,
				)!;
			let last: Vector3[] | undefined;
			for (
				let second = move.from - PICTURE;
				second <= move.to + PICTURE;
				second += PICTURE
			) {
				const { now, around, acted } = s.at(id, second);
				const body = placed(s.cast[id], acted);
				const wrists = SIDES.map((side) => body.joint(`${side}_hand`));
				if (last && !now.walk)
					for (const [i, wrist] of wrists.entries())
						put("wrist", wrist.distanceTo(last[i]!));
				last = now.walk ? undefined : wrists;
				const onto = held(now, around, acted, prop);
				if (!onto) continue;
				for (const [i, side] of SIDES.entries()) {
					const palm = middleOf(body.shape(palms[id][i]!));
					const off = offGrip(onto.grips, onto.turned, side, palm, onto.thing);
					if (off !== undefined) put("palm", off);
				}
			}
		}
		if (written.do !== "give") continue;
		const [giver, taker] = [written.who as Id, written.to as Id];
		const move = s.moves
			.get(giver)!
			.moves.find(
				(it) =>
					it.act === "give" &&
					it.from >= event.from - 1e-6 &&
					it.to <= event.to + 1e-6,
			) as { has: number };
		const before = s.at(giver, move.has - 1e-5).acted.holds!;
		const after = s.at(taker, move.has + 1e-5).acted.holds!;
		put("swap", at(before).distanceTo(at(after)));
		for (const [i, much] of before.elements.entries())
			put("swap", Math.abs(much - after.elements[i]!));
	}
	if (feet)
		for (const id of ["one", "two"] as const)
			for (const side of SIDES) put("slide", slid(s, id, side));
	return worst;
}

/**
 * The most that a palm is off its grip while either of the two walks with a thing, stands with it, takes it up or lays
 * it down, whichever way round it is.
 */
export function carriedOff(
	pair: [Record<string, unknown>, Record<string, unknown>],
	what: Thing,
	where: Record<string, string>,
) {
	const s = played(pair, handingOn(what), where);
	let most = 0;
	for (const id of ["one", "two"] as const) {
		const palms = SIDES.map((side) => palmOf(s.cast[id], side));
		for (let second = 0; second < s.seconds; second += 1 / 8) {
			const { now, acted } = s.at(id, second);
			const { hands, holds, lift } = now;
			if (hands || !holds) continue;
			// (Not while the hands are on their way to it, or from it.)
			if (lift && (lift.act === "pickUp") === lift.how <= lift.grasp) continue;
			const turned = now.turned || lift?.lies.turned;
			const body = placed(s.cast[id], acted);
			for (const [i, side] of SIDES.entries()) {
				const palm = middleOf(body.shape(palms[i]!));
				const { grips } = things[what];
				// (A sheet is got with one hand: the other comes to it as it is up before them.)
				if (lift && grips.tilt !== undefined && side === "left") continue;
				const far = offGrip(grips, turned, side, palm, acted.holds!);
				if (far !== undefined && !(far <= most)) most = far;
			}
		}
	}
	return most;
}

/** What the hands of somebody have to be on at this moment, if anything. */
function held(
	now: PersonNow,
	around: Around,
	acted: Acted,
	prop: (typeof things)[Thing],
) {
	const { hands, lift, holds } = now;
	if (hands) {
		const has =
			hands.act === "give" ? hands.how < 0.5 : hands.how > 0.87 && !!holds;
		if (!holds || !has) return;
		return { thing: acted.holds!, grips: prop.grips, turned: hands.turned };
	}
	if (lift?.act !== "open" || lift.how < lift.grasp) return;
	if ((lift.how - lift.grasp) / (1 - lift.grasp) > LET) return;
	return {
		thing: around.lying(lift.what, lift.lies),
		grips: prop.opens!.grips(lift.open ?? 0),
		turned: lift.lies.turned,
	};
}

/** The most that a sole goes over the floor while it is down. */
function slid(s: Scene2, id: Id, side: "left" | "right") {
	const sole = soleOf(s.cast[id], side);
	let most = 0;
	let last: { at: Float32Array; touch: number[] } | undefined;
	for (let second = 0; second < s.seconds; second += PICTURE) {
		const { acted } = s.at(id, second);
		if (!acted.down[side]) {
			last = undefined;
			continue;
		}
		const at = placed(s.cast[id], acted).shape(sole);
		const gaps = Array.from(
			{ length: at.length / 3 },
			(_, v) => at[v * 3 + 1]!,
		);
		const gap = Math.max(Math.min(...gaps), 0);
		if (last) {
			// Whatever of it stays put is what it stands on.
			const moved = last.touch.map((v) =>
				Math.hypot(
					at[v * 3]! - last!.at[v * 3]!,
					at[v * 3 + 2]! - last!.at[v * 3 + 2]!,
				),
			);
			most = Math.max(most, Math.min(...moved));
		}
		last = {
			at,
			touch: gaps.flatMap((it, v) => (it < gap + 0.0025 ? [v] : [])),
		};
	}
	return most;
}
