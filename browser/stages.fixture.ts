/** Every stage, played on with somebody on every mark. */
import { WebGLRenderer } from "three";
import { check, type Registered, type StagePlan } from "../src/play";
import { createShow, type MakeStage, type Show } from "../src/player";
import type { StageDrawn } from "../src/player/drawn";
import { readModel } from "../scripts/play/acting/people";
import { createMakers } from "../scripts/play/makers";
import { registered } from "../scripts/play/registered";
import { createGardenPond } from "../src/stages/garden-pond";
import { gardenPond } from "../src/stages/garden-pond/plan";
import { createOldHouse } from "../src/stages/old-house";
import { oldHouse } from "../src/stages/old-house/plan";
import { createRiverBank } from "../src/stages/river-bank";
import { riverBank } from "../src/stages/river-bank/plan";
import { createStationPlatform } from "../src/stages/station-platform";
import { stationPlatform } from "../src/stages/station-platform/plan";
import { createStoneSquare } from "../src/stages/stone-square";
import { stoneSquare } from "../src/stages/stone-square/plan";
import { createTempleVeranda } from "../src/stages/temple-veranda";
import { templeVeranda } from "../src/stages/temple-veranda/plan";

const own: Record<string, [StagePlan, MakeStage]> = {
	"garden-pond": [gardenPond, createGardenPond],
	"old-house": [oldHouse, createOldHouse],
	"river-bank": [riverBank, createRiverBank],
	"station-platform": [stationPlatform, createStationPlatform],
	"stone-square": [stoneSquare, createStoneSquare],
	"temple-veranda": [templeVeranda, createTempleVeranda],
};
const times = ["morning", "day", "evening", "night"] as const;
const people = [
	{ seed: 12, sex: -1, age: 72 },
	{ seed: 5, sex: 1, age: 76 },
	{ seed: 3, sex: -1, age: 18 },
	{ seed: 8, sex: -1, age: 30 },
	{ seed: 21, sex: 1, age: 40 },
	{ seed: 33, sex: 1, age: 9 },
	{ seed: 41, sex: 1, age: 25 },
];

/** Somebody on each mark that one can stand on, at each time of day; `apart` only on the first so many. */
function workOn(
	name: string,
	plan: StagePlan,
	seed: number,
	many: number,
	people: readonly object[],
) {
	const stood = Object.keys(plan.marks)
		.filter((mark) => plan.ways.some(({ between }) => between.includes(mark)))
		.slice(0, Math.min(many, people.length));
	const cast = stood.map((_, i) => ({
		id: `p${i}`,
		name: `p${i}`,
		person: people[i]!,
	}));
	const at = Object.fromEntries(stood.map((mark, i) => [`p${i}`, mark]));
	return {
		format: 2,
		title: name,
		seed,
		cast,
		props: [],
		scenes: times.map((time) => ({
			id: time,
			title: time,
			stage: name,
			time,
			begins: { at },
			beats: [
				{
					id: `${time}-rest`,
					events: [{ id: `${time}-wait`, do: "wait", long: "long" }],
				},
			],
		})),
	};
}

const canvas = document.createElement("canvas");
let renderer: WebGLRenderer | undefined;
let show: Show | undefined;
let drawn: StageDrawn | undefined;
/** What is played now, for ./shading.fixture.ts. */
export const played = () => ({
	renderer: renderer!,
	show: show!,
	stage: drawn!,
});
/** What the canvas shows after a picture. */
export function pixels() {
	const gl = renderer!.getContext();
	const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
	const all = new Uint8Array(wide * high * 4);
	gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, all);
	return all;
}
const stages = {
	names: Object.keys(own),
	shots: (name: string) => Object.keys(own[name]![0].shots),
	async open(
		name: string,
		seed: number,
		size: [number, number],
		many = 7,
		who: readonly object[] = people,
	) {
		show?.dispose();
		document.body.replaceChildren(canvas);
		renderer ??= new WebGLRenderer({ canvas, antialias: true });
		const [plan, make] = own[name]!;
		const all: Registered = {
			stages: { [name]: plan },
			props: registered.props,
		};
		const model = await (await fetch("/people.bin")).arrayBuffer();
		show = createShow({
			renderer,
			registered: all,
			makers: {
				...createMakers(readModel(new Uint8Array(model))),
				stages: {
					[name]: (...asked) => (drawn = make(...asked)),
				},
			},
		});
		show.resize(...size, 1);
		const judged = check(workOn(name, plan, seed, many, who), all);
		if (!judged.work || judged.faults.length)
			throw new Error(JSON.stringify(judged.faults));
		const began = performance.now();
		await show.put(judged, 0);
		return Math.round(performance.now() - began);
	},
	/** The picture `second` seconds into the scene of that time of day. */
	picture(time: number, shot: string, second = 1) {
		show!.view.choose(shot);
		show!.draw(show!.tables()[time]!.from + second);
		return canvas.toDataURL("image/png");
	},
	/**
	 * Of the picture, the share that shows people, and how bright the brighter fifth of them is at the
	 * least, faces and light clothes: 0 to 255.
	 */
	people(time: number, shot: string) {
		show!.view.choose(shot);
		const second = show!.tables()[time]!.from + 1;
		const { actors } = drawn!;
		show!.draw(second);
		const all = pixels();
		actors.visible = false;
		show!.draw(second);
		const without = pixels();
		actors.visible = true;
		const bright: number[] = [];
		for (let i = 0; i < all.length; i += 4) {
			const off = [0, 1, 2].map((c) => Math.abs(all[i + c]! - without[i + c]!));
			if (Math.max(...off) > 6)
				bright.push(0.21 * all[i]! + 0.72 * all[i + 1]! + 0.07 * all[i + 2]!);
		}
		bright.sort((a, b) => a - b);
		return {
			share: bright.length / (all.length / 4),
			bright: bright[Math.floor(0.8 * bright.length)] ?? 0,
		};
	},
	/** Milliseconds that the middling and the longest of 48 pictures took, at the pace that they are shown. */
	async pace(time: number, shot: string) {
		const gl = renderer!.getContext();
		const pixel = new Uint8Array(4);
		show!.view.choose(shot);
		const list: number[] = [];
		for (let i = -8; i < 48; i++) {
			await new Promise((done) => setTimeout(done, 1000 / 24));
			const began = performance.now();
			show!.draw(show!.tables()[time]!.from + Math.max(0, i) / 24);
			gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			if (i >= 0) list.push(performance.now() - began);
		}
		list.sort((a, b) => a - b);
		return [list[24]!, list.at(-1)!] as const;
	},
	error: () => renderer!.getContext().getError(),
};
declare global {
	interface Window {
		stages: typeof stages;
	}
}
window.stages = stages;
