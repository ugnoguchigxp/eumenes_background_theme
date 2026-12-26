/** Every stage, played on with somebody on every mark. */
import { PerspectiveCamera, Vector3, WebGLRenderer } from "three";
import {
	check,
	type Registered,
	type StagePlan,
	weathers,
	type Work,
} from "../src/play";
import { createShow, type MakeStage, type Show } from "../src/player";
import type { Seen, StageDrawn } from "../src/player/drawn";
import { readModel } from "../scripts/play/acting/people";
import { createMakers } from "../scripts/play/makers";
import { registered } from "../scripts/play/registered";
import { createBambooPath } from "../src/stages/bamboo-path";
import { bambooPath } from "../src/stages/bamboo-path/plan";
import { createCockpit } from "../src/stages/rooms/cockpit";
import { cockpitStages } from "../src/stages/rooms/cockpit-plan";
import { createGardenPond } from "../src/stages/garden-pond";
import { gardenPond } from "../src/stages/garden-pond/plan";
import { createGround } from "../src/stages/grounds";
import { grounds, type PresetName } from "../src/stages/grounds/presets";
import { createKitchen } from "../src/stages/kitchen";
import { kitchen } from "../src/stages/kitchen/plan";
import { createOldHouse } from "../src/stages/old-house";
import { oldHouse } from "../src/stages/old-house/plan";
import { createRiverBank } from "../src/stages/river-bank";
import { riverBank } from "../src/stages/river-bank/plan";
import { styleNames } from "../src/rooms";
import { createRoom } from "../src/stages/rooms";
import { roomStages } from "../src/stages/rooms/plan";
import { createStation } from "../src/stages/station";
import { stations, stationStages } from "../src/stages/station/plan";
import { createMountainTrail } from "../src/stages/mountain-trail";
import { mountainTrail } from "../src/stages/mountain-trail/plan";
import { createSteamStreet } from "../src/stages/steam-street";
import { steamStreet } from "../src/stages/steam-street/plan";
import { createStoneSquare } from "../src/stages/stone-square";
import { stoneSquare } from "../src/stages/stone-square/plan";
import { createTempleVeranda } from "../src/stages/temple-veranda";
import { templeVeranda } from "../src/stages/temple-veranda/plan";
import { createWaterfallBasin } from "../src/stages/waterfall-basin";
import { waterfallBasin } from "../src/stages/waterfall-basin/plan";

const { room } = roomStages;
const autumn = {
	outside: "pond",
	farView: "mountains",
	season: "autumn",
	window: "fixed",
	windowWide: 2.4,
};
type Variant = NonNullable<Work["stages"]>[string];
const { cockpit } = cockpitStages;
const classic = { style: "classic", sideWindows: "no" };
const own: Record<string, [StagePlan, MakeStage, Variant?]> = {
	cockpit: [cockpit, createCockpit],
	"cockpit-classic": [
		cockpit.as!(classic),
		createCockpit,
		{ like: "cockpit", values: classic },
	],
	"room-outside": [
		room.as!(autumn),
		createRoom,
		{ like: "room", values: autumn },
	],
	"bamboo-path": [bambooPath, createBambooPath],
	"garden-pond": [gardenPond, createGardenPond],
	kitchen: [kitchen, createKitchen],
	...Object.fromEntries(
		styleNames.map((style) => [
			`room-${style}`,
			[
				room.as!({ style }),
				(renderer, asked) =>
					createRoom(renderer, { ...asked, values: { style } }),
			],
		]),
	),
	"old-house": [oldHouse, createOldHouse],
	"river-bank": [riverBank, createRiverBank],
	...Object.fromEntries(
		stationStages.map((name) => [
			name,
			[stations[name], createStation(name)] as [StagePlan, MakeStage],
		]),
	),
	"mountain-trail": [mountainTrail, createMountainTrail],
	"steam-street": [steamStreet, createSteamStreet],
	"stone-square": [stoneSquare, createStoneSquare],
	"temple-veranda": [templeVeranda, createTempleVeranda],
	"waterfall-basin": [waterfallBasin, createWaterfallBasin],
	...Object.fromEntries(
		Object.entries(grounds).map(([name, plan]) => [
			name,
			[plan, createGround(name as PresetName)] as [StagePlan, MakeStage],
		]),
	),
};
const times = ["morning", "day", "evening", "night"] as const;
const people = [
	{ seed: 12, sex: -1, age: 72 },
	{ seed: 5, sex: 1, age: 76 },
	{ seed: 3, sex: -1, age: 18, wear: { blocks: "none" } },
	{ seed: 8, sex: -1, age: 30 },
	{ seed: 21, sex: 1, age: 40 },
	{ seed: 33, sex: 1, age: 9 },
	{ seed: 41, sex: 1, age: 25 },
];

/** Somebody on each mark that one can stand on, at each time of day in clear weather, and then in each other; `apart` only on the first so many. */
function workOn(
	name: string,
	plan: StagePlan,
	seed: number,
	many: number,
	people: readonly object[],
) {
	const all = Object.keys(plan.marks).filter((mark) =>
		plan.ways.some(({ between }) => between.includes(mark)),
	);
	const besides = all.filter((mark) => mark.endsWith("-beside"));
	// (Where there are more marks than people, somebody is at each place before anybody is beside them.)
	const stood = (
		all.length > people.length
			? [...all.filter((mark) => !besides.includes(mark)), ...besides]
			: all
	).slice(0, Math.min(many, people.length));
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
		scenes: weathers.flatMap((weather) =>
			times.map((time) => {
				const id = weather === "clear" ? time : `${time}-${weather}`;
				return {
					id,
					title: id,
					stage: name,
					time,
					...(weather !== "clear" && { weather }),
					begins: { at },
					beats: [
						{
							id: `${id}-rest`,
							events: [{ id: `${id}-wait`, do: "wait", long: "long" }],
						},
					],
				};
			}),
		),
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
const lit = (all: Uint8Array, i: number) =>
	0.21 * all[i]! + 0.72 * all[i + 1]! + 0.07 * all[i + 2]!;
/** The stage without anybody on it, as it is in that scene. */
function empty(scene: number, seen: Seen, second: number) {
	const { actors } = drawn!;
	actors.visible = false;
	const { from, time, weather } = show!.tables()[scene]!;
	drawn!.draw(seen, from + second, { time, weather });
	actors.visible = true;
	return pixels();
}
const shotOf = (name: string, shot: string | Seen) =>
	typeof shot === "string" ? own[name]![0].shots[shot]! : shot;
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
		const [plan, make, variant] = own[name]!;
		const source = variant?.like ?? name;
		const all: Registered = {
			stages: { [source]: variant ? registered.stages[source]! : plan },
			props: registered.props,
		};
		const model = await (await fetch("/people.bin")).arrayBuffer();
		show = createShow({
			renderer,
			registered: all,
			makers: {
				...createMakers(readModel(new Uint8Array(model))),
				stages: {
					[source]: (...asked) => (drawn = make(...asked)),
				},
			},
		});
		show.resize(...size, 1);
		const work = workOn(name, plan, seed, many, who);
		const judged = check(
			variant ? { ...work, stages: { [name]: variant } } : work,
			all,
		);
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
	/** Of a picture in which nobody is: how bright it is, 0 to 255, and how much more red than blue there is in it. */
	tone(name: string, scene: number, shot: string) {
		const all = empty(scene, shotOf(name, shot), 1);
		let [red, blue, bright] = [0, 0, 0];
		for (let i = 0; i < all.length; i += 4) {
			red += all[i]!;
			blue += all[i + 2]!;
			bright += lit(all, i);
		}
		return { red: red / blue, bright: bright / (all.length / 4) };
	},
	/** The share of such a picture that is another a fifth of a second later. */
	stirs(name: string, scene: number, shot: string | Seen) {
		const [first, second] = [1, 1.2].map((at) =>
			empty(scene, shotOf(name, shot), at),
		);
		let many = 0;
		for (let i = 0; i < first!.length; i += 4)
			if (Math.abs(lit(first!, i) - lit(second!, i)) > 6) many++;
		return many / (first!.length / 4);
	},
	/** The ground from `x` to `x` and from `z` to `z`, where it is in the picture: how bright it is, and how much of it is white. */
	ground(
		name: string,
		scene: number,
		shot: string,
		x: readonly [number, number],
		z: readonly [number, number],
	) {
		const seen = shotOf(name, shot);
		const all = empty(scene, seen, 1);
		const [wide, high] = [canvas.width, canvas.height];
		const lens = new PerspectiveCamera(seen.fov, wide / high, 0.1, 100);
		lens.position.set(...seen.eye);
		lens.lookAt(...seen.to);
		lens.updateMatrixWorld();
		const at = new Vector3();
		let [many, white, bright] = [0, 0, 0];
		for (let i = 0; i < 900; i++) {
			const [px, pz] = [(i % 30) / 29, Math.floor(i / 30) / 29];
			const [gx, gz] = [x[0] + px * (x[1] - x[0]), z[0] + pz * (z[1] - z[0])];
			at.set(gx, drawn!.groundAt(gx, gz), gz).project(lens);
			if (Math.max(Math.abs(at.x), Math.abs(at.y)) >= 1) continue;
			const [col, row] = [(at.x + 1) * wide, (at.y + 1) * high].map((n) =>
				Math.floor(n / 2),
			);
			const spot = 4 * (row! * wide + col!);
			const rgb = all.subarray(spot, spot + 3);
			many++;
			bright += lit(all, spot);
			if (Math.min(...rgb) > 150 && Math.min(...rgb) > 0.85 * Math.max(...rgb))
				white++;
		}
		return { many, white: white / many, bright: bright / many };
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
