/** The river's bank, a peach and people in numbers alone, to have a whole scene acted without a screen. */
import { expect } from "bun:test";
import { join } from "node:path";
import { Object3D, Vector3 } from "three";
import { acting, type Acted } from "../scripts/play/acting/act";
import { type Built, builtOf } from "../scripts/play/acting/built";
import { castOf } from "../scripts/play/acting/index";
import {
	bent,
	type Dressed,
	dresser,
	moved,
} from "../scripts/play/acting/people";
import { readModel } from "../scripts/people/model";
import { registered } from "../scripts/play/registered";
import {
	check,
	type Mood,
	sceneAt,
	tableAt,
	timetables,
	type Timetable,
} from "../src/play";
import type { PersonDrawn, PropDrawn } from "../src/player";
import { placing } from "../src/player/places";
import { BELOW, grips } from "../src/props/giant-peach/shape";
import { gridOf, standing } from "../src/stages/river-bank/land";

const file = join(import.meta.dir, "../scripts/people/people.bin");
const { rig, dress } = dresser(readModel(await Bun.file(file).bytes()));

/** The numbers 1 to 20 as they come, and those who are furthest from the middle. */
export const asked: Record<string, unknown>[] = [
	...Array.from({ length: 20 }, (_, i) => ({ seed: i + 1 })),
	{ seed: 21, sex: -1, age: 40, body: { height: -2.4 } },
	{ seed: 22, sex: 1, age: 30, body: { height: 2.4 } },
	{ seed: 23, sex: 1, age: 50, body: { weight: 3 } },
	{ seed: 12, sex: -1, age: 80 },
];

/** The same people, and some of them who walk slower or faster than usual. */
export const acts: { who: Record<string, unknown>; pace?: "slow" | "fast" }[] =
	[
		...asked.map((who) => ({ who })),
		...(["slow", "fast"] as const).flatMap((pace) =>
			[2, 11, 20, 21, 23].map((i) => ({ who: asked[i]!, pace })),
		),
	];

/** The ground of the river's bank itself: its slope, its stone and its bed. */
export const groundAt = standing(gridOf());
type Does = {
	/** Beats, each with what begins together; all of it is done by `one`. */
	beats: Record<string, unknown>[][];
	/** So many of the beats are the first scene; the rest is another, which goes on from it. */
	first: number;
};
const usual: Does = {
	first: 4,
	beats: [
		[{ do: "look", at: "peach" }],
		[{ do: "walk", to: "shallows" }],
		[{ do: "pickUp", what: "peach" }],
		[{ do: "say", text: "まあ、大きな桃だこと。" }],
		[{ do: "walk", to: "bank" }],
		[{ do: "putDown", what: "peach" }],
		[{ do: "say", text: "ここに置いておきましょう。" }],
		[{ do: "look", at: "washing-place" }],
		[{ do: "walk", to: "washing-place" }],
	],
};
const long =
	"まあ、なんて大きな桃だこと。重くて、重くて、どこかに置かないと、とても家までは持って帰れそうにないねえ。";
/** What is said goes on when what is done with it is over; and who walks off looks at nothing. */
export const talkative: Does = {
	first: 2,
	beats: [
		[
			{ do: "walk", to: "shallows" },
			{ do: "say", text: long },
		],
		[
			{ do: "pickUp", what: "peach" },
			{ do: "say", text: long },
		],
		[
			{ do: "walk", to: "bank" },
			{ do: "say", text: long },
		],
		[
			{ do: "putDown", what: "peach" },
			{ do: "say", text: long },
		],
		[{ do: "walk", to: "washing-place" }],
		[{ do: "say", text: "ああ、重かった。" }],
	],
};

/** How it lies in the water: the peach's own numbers, without its shape. */
const peach: PropDrawn = {
	object: new Object3D(),
	grips: grips as PropDrawn["grips"],
	lies: BELOW,
	floats: 0.045,
	bulks: () => [],
	dispose() {},
};

export type Player = {
	dressed: Dressed;
	built: Built;
	/** Of both scenes. */
	table: Pick<Timetable, "events"> & { seconds: number };
	/** All of a second, worked out by `act`: one of their own if none is given. */
	at(second: number, act?: ReturnType<typeof acting>): Acted;
	/** What the scene says of them, and what is round them. */
	scene(second: number): {
		now: Parameters<ReturnType<typeof acting>>[0];
		around: Parameters<ReturnType<typeof acting>>[2];
	};
	/** How the first scene ends and how the second begins. */
	meeting(): [Acted, Acted];
};
export function player(
	who: Record<string, unknown>,
	{ beats, first }: Does = usual,
	pace: "slow" | "usual" | "fast" = "usual",
): Player {
	const dressed = dress(castOf(who));
	const built = builtOf(rig, dressed);
	let id = 0;
	const written = beats.map((events, i) => ({
		id: `b${i}`,
		events: events.map((event) => ({
			id: `e${++id}`,
			who: "one",
			...event,
			...(event.do === "walk" && { pace }),
		})),
	}));
	const scene = { title: "", stage: "river-bank", time: "day" };
	const at = { one: "washing-place", peach: "shallows" };
	const judged = check(
		{
			format: 2,
			title: "",
			seed: 1,
			cast: [{ id: "one", name: "", person: who }],
			props: [{ id: "peach", name: "", prop: "giant-peach" }],
			scenes: [
				{ ...scene, id: "s1", begins: { at }, beats: written.slice(0, first) },
				{ ...scene, id: "s2", begins: "as-left", beats: written.slice(first) },
			],
		},
		registered,
	);
	if (!judged.work || judged.faults.length)
		throw new Error(JSON.stringify(judged.faults));
	const tables = timetables(judged, registered, {
		bodies: { one: built.body },
	});
	const drawn = { eyes: built.eyes } as PersonDrawn;
	const places = placing(
		registered.stages["river-bank"]!,
		{ groundAt, waterAt: () => 0 },
		new Map([["one", drawn]]),
		new Map([["peach", peach]]),
	);
	const own = acting(built);
	const now = (second: number, table = tableAt(tables, second)!) => {
		const all = sceneAt(table, second);
		return { now: all.people.get("one")!, around: places(all, second).around };
	};
	return {
		dressed,
		built,
		table: {
			events: tables.flatMap(({ events }) => events),
			seconds: tables.at(-1)!.to,
		},
		scene: now,
		at(second, act = own) {
			const { now: one, around } = now(second);
			return act(one, second, around);
		},
		meeting() {
			const [before, after] = tables;
			return [before!, after!].map((table) => {
				const { now: one, around } = now(after!.from, table);
				return acting(built)(one, after!.from, around);
			}) as [Acted, Acted];
		},
	};
}

type Shape = { at: Float32Array; of: Uint8Array; hold: Uint8Array };
/** Some corners of all that somebody is and wears, those that `wanted` says, with the bones that hold them. */
function corners(
	{ dressed: { made, pieces } }: Pick<Player, "dressed">,
	bones: RegExp,
	wanted: (x: number, y: number, z: number) => boolean,
	{ clothes = false, every = 1 } = {},
): Shape {
	const own = new Set(
		rig.names.flatMap((name, j) => (bones.test(name) ? [j] : [])),
	);
	const hips = rig.names.indexOf("hips");
	const [at, of, hold]: [number[], number[], number[]] = [[], [], []];
	for (const piece of [made, ...pieces]) {
		// (What hangs from the head alone is no clothes. A bone may be named for nothing, with no weight.)
		if (clothes && !piece.of.some((j, i) => j === hips && piece.hold[i]))
			continue;
		for (let v = 0, k = 0; v < piece.at.length / 3; v++) {
			const place = piece.at.subarray(v * 3, v * 3 + 3);
			if (!wanted(place[0]!, place[1]!, place[2]!)) continue;
			let held = 0;
			for (let i = v * 4; i < v * 4 + 4; i++)
				if (own.has(piece.of[i]!)) held += piece.hold[i]!;
			if (held < 247 || k++ % every) continue;
			at.push(...place);
			of.push(...piece.of.subarray(v * 4, v * 4 + 4));
			hold.push(...piece.hold.subarray(v * 4, v * 4 + 4));
		}
	}
	return {
		at: Float32Array.from(at),
		of: Uint8Array.from(of),
		hold: Uint8Array.from(hold),
	};
}
/** The underside of a shoe, or of a foot that wears none. */
export function soleOf(one: Pick<Player, "dressed">, side: "left" | "right") {
	const { lift } = one.dressed;
	return corners(
		one,
		new RegExp(`^${side}_(foot|toe_base)$`),
		(_, y) => y < 0.004 - lift,
	);
}
/** Belly and breast with all that is worn on them, a corner here and there. */
export const frontOf = (one: Pick<Player, "dressed">) =>
	corners(one, /hips|spine/, (x, _, z) => z > 0 && Math.abs(x) < 0.25, {
		clothes: true,
		every: 9,
	});
/** Head and trunk with what they have on, a corner here and there: but not their hair, that gives. */
export const trunkOf = (one: Pick<Player, "dressed">) =>
	corners(one, /hips|spine|neck|head/, () => true, { clothes: true, every: 5 });
/** The four corners of the skin round the middle of a palm. */
export function palmOf(
	{ dressed: { made } }: Pick<Player, "dressed">,
	side: "left" | "right",
) {
	const joint = (name: string) => {
		const j = rig.names.indexOf(`${side}_hand${name}`) * 3;
		return new Vector3().fromArray(made.joints, j);
	};
	const g = side === "left" ? 1 : -1;
	const [wrist, middle] = [joint(""), joint("_middle_1")];
	const long = middle.clone().sub(wrist);
	const looks = joint("_index_1")
		.sub(joint("_pinky_1"))
		.cross(long)
		.multiplyScalar(-g)
		.normalize();
	const heart = wrist.addScaledVector(long, 0.68);
	const near: { v: number; aside: number }[] = [];
	for (let v = 0; v < made.at.length / 3; v++) {
		const normal = new Vector3().fromArray(made.normal, v * 3);
		if (normal.dot(looks) < 0.7) continue;
		const off = new Vector3().fromArray(made.at, v * 3).sub(heart);
		if (off.length() > 0.06) continue;
		const aside = off.addScaledVector(looks, -off.dot(looks)).length();
		near.push({ v, aside });
	}
	near.sort((a, b) => a.aside - b.aside);
	const some = near.slice(0, 4).map(({ v }) => v);
	const all = (of: Float32Array | Uint8Array, size: number) =>
		some.flatMap((v) => [...of.subarray(v * size, v * size + size)]);
	return {
		at: Float32Array.from(all(made.at, 3)),
		of: Uint8Array.from(all(made.of, 4)),
		hold: Uint8Array.from(all(made.hold, 4)),
	};
}
/** Where bones and corners are on the stage at a time. */
export function placed(
	{ built }: Pick<Player, "built">,
	{ stance, root }: Acted,
) {
	const bones = moved(rig, built.joints, stance).map((it) =>
		it.premultiply(root),
	);
	return {
		/** All of the joints, in the order of their names. */
		joints: () =>
			bones.map((bone, j) =>
				new Vector3().fromArray(built.joints, j * 3).applyMatrix4(bone),
			),
		joint: (name: string) => {
			const j = rig.names.indexOf(name);
			return new Vector3()
				.fromArray(built.joints, j * 3)
				.applyMatrix4(bones[j]!);
		},
		shape: (shape: Shape) => bent(shape.at, shape, bones),
	};
}

/** The same scene by somebody who feels so all the while. */
export const felt = (mood: Mood): Does => ({
	first: usual.first + 1,
	beats: [[{ do: "feel", mood }], ...usual.beats],
});
/** All of `acts`, each with how they go and their place in it; and some of them who walk as they feel. */
export const walking = [
	...acts.map(
		({ who, pace }, i) =>
			[pace ?? "usual", i, () => player(who, undefined, pace)] as const,
	),
	...(["troubled", "angry"] as const).flatMap((mood) =>
		[2, 20, 21, 23].map(
			(i) => [mood, i, () => player(asked[i]!, felt(mood))] as const,
		),
	),
];
export const both = ["left", "right"] as const;
export const FRAME = 1 / 60;
/** Every so many seconds of somebody's scene, or of one kind of what they do in it. */
export function* times(
	{ table }: Player,
	step: number,
	from = 0,
	to = table.seconds,
) {
	for (let second = from; second < to; second += step) yield second;
}
/** The largest of what a test has measured, and whose and when it was, to be read where it fails. */
export function largest() {
	const worst = { much: 0, who: "" };
	return {
		put(much: number, who: number, second: number) {
			if (!(much <= worst.much))
				Object.assign(worst, {
					much,
					who: `${JSON.stringify(acts[who])} at ${second.toFixed(3)}`,
				});
		},
		below(most: number) {
			if (process.env.ACTING) console.log(worst, most);
			expect(worst.much < most ? "" : `${worst.who}: ${worst.much}`).toBe("");
		},
	};
}
