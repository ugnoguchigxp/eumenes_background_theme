/** Which horses are looked at together, and from where. */
import {
	breeds,
	coats,
	type HorseAsked,
	stars,
	tacks,
} from "../../src/algorithms/horse";
import {
	type GaitName,
	type HorseAct,
	tapping,
} from "../../src/algorithms/horse/motion";
import type { Shown, View } from "./page";

type Asked = Partial<HorseAsked>;
type Sheet = {
	wide: number;
	high: number;
	across: number;
	pictures: readonly Shown[];
};
const side: View = { turn: Math.PI / 2 };
const before: View = { turn: 0.75 };
const HEAD = [0, 1.06, 0.84] as const;
const from = (...views: readonly View[]) => views;
const HANS: Asked = {
	breed: "trotter",
	coat: "black",
	star: "star",
	tack: "halter",
};
/** One act at some of its seconds. */
const acting = (
	asked: Asked,
	act: Omit<HorseAct, "from">,
	seconds: readonly number[],
	view: View,
) => ({
	wide: 520,
	high: 460,
	across: Math.min(5, seconds.length),
	pictures: seconds.map((second) => ({
		asked: { ...HANS, ...asked },
		view,
		now: { second, acts: [{ ...act, from: 0 }] },
	})),
});
const walking =
	(gait: GaitName) =>
	(asked: Asked): Sheet => ({
		wide: 520,
		high: 440,
		across: 4,
		pictures: Array.from({ length: 12 }, (_, i) => ({
			asked: { ...HANS, ...asked },
			view: { turn: -Math.PI / 2, far: 3.6 },
			now: {
				second: i * 0.1,
				acts: [],
				going: { gait, gone: i < 4 ? i * 0.2 : 5 + i * 0.16, total: 12 },
			},
		})),
	});
const front: View = { turn: -0.8, far: 3.6 };
const acts: Record<string, (asked: Asked) => Sheet> = {
	walk: walking("walk"),
	trot: walking("trot"),
	canter: walking("canter"),
	tap: (asked) =>
		acting(
			asked,
			{ how: "tap", ...tapping(3) },
			[0, 0.25, 0.45, 0.6, 0.85, 1.1, 1.3, 1.38, 2.5, 2.7],
			front,
		),
	deeds: (asked) => ({
		...acting(asked, { how: "nod", lasts: 1 }, [], front),
		across: 5,
		pictures: (
			[
				["nod", 1.6, 0.4],
				["shake", 1.6, 0.35],
				["look", 4, 2, [-2, 1.5, 0.5]],
				["eat", 4, 0.9, [-0.35, 1.15, 1.7]],
				["nuzzle", 4, 2, [-0.7, 1.35, 1.35]],
				["graze", 6, 3],
				["shy", 3, 0.5, [2, 1, 1]],
				["nip", 1.6, 0.5, [-0.8, 1.3, 1.5]],
				["strain", 5, 1.1, [-2, 1.5, 0.3]],
				["strain", 5, 2.2, [-2, 1.5, 0.3]],
				["droop", 6, 3],
				["neigh", 2.4, 1.2],
				["rear", 2.6, 1.3],
				["snort", 1.2, 0.5],
				["paw", 3, 1],
			] as const
		).map(([how, lasts, second, to]) => ({
			asked: { ...HANS, ...asked },
			view: front,
			now: { second, acts: [{ how, lasts, from: 0, ...(to && { to }) }] },
		})),
	}),
};
export const sheets: Record<string, (asked: Asked) => Sheet> = {
	...acts,
	/** One from all sides. */
	one: (asked) => ({
		wide: 760,
		high: 640,
		across: 3,
		pictures: from(
			side,
			before,
			{ turn: 0 },
			{ turn: 2.5 },
			{ turn: 0.9, up: 0.9 },
			{ turn: 1.2, up: -0.06, at: [0, 0.35, 0], far: 2 },
		).map((view) => ({ asked, view })),
	}),
	head: (asked) => ({
		wide: 760,
		high: 640,
		across: 3,
		pictures: from(
			{ turn: Math.PI / 2, at: HEAD, far: 1.5 },
			{ turn: 0.7, at: HEAD, far: 1.5 },
			{ turn: 0, at: HEAD, far: 1.5 },
			{ turn: 1.1, at: [0.05, 1.12, 0.84], far: 0.75 },
			{ turn: 2.4, at: HEAD, far: 1.5 },
			{ turn: 0.35, up: 0.5, at: HEAD, far: 1.5 },
		).map((view) => ({ asked, view })),
	}),
	breeds: (asked) => ({
		wide: 620,
		high: 520,
		across: 4,
		pictures: Object.keys(breeds).map((breed) => ({
			asked: { ...asked, breed: breed as HorseAsked["breed"] },
			view: { turn: -1.2, scale: 1.65 },
		})),
	}),
	coats: (asked) => ({
		wide: 560,
		high: 480,
		across: 5,
		pictures: coats.map((coat, i) => ({
			asked: { ...asked, coat },
			seed: i + 1,
			view: { turn: 1.15 },
		})),
	}),
	faces: (asked) => ({
		wide: 480,
		high: 480,
		across: 3,
		pictures: stars.map((star) => ({
			asked: { ...asked, star },
			view: { turn: 0.4, up: 0.12, at: HEAD, far: 1.5 },
		})),
	}),
	tack: (asked) => ({
		wide: 620,
		high: 520,
		across: 3,
		pictures: tacks.map((tack) => ({
			asked: { ...asked, tack },
			view: { turn: 0.95, at: [0, 0.85, 0.35], far: 2.7 },
		})),
	}),
	builds: (asked) => ({
		wide: 560,
		high: 480,
		across: 4,
		pictures: [
			{ age: 0.2 },
			{ age: 1.2 },
			{ age: 28 },
			{ heavy: 1 },
			{ heavy: -1 },
			{ fat: 1 },
			{ mane: "standing" as const },
			{ mane: "plaited" as const },
		].map((own) => ({ asked: { ...asked, ...own }, view: side })),
	}),
};
