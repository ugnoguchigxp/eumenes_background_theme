import { WebGLRenderer } from "three";
import { check, type Work } from "../src/play";
import { createShow, type Show } from "../src/player";
import { readModel } from "../scripts/play/acting/people";
import { createMakers } from "../scripts/play/makers";
import { registered } from "../scripts/play/registered";

declare global {
	interface Window {
		lighting: {
			open(stage: string, width: number, height: number): Promise<void>;
			draw(
				sceneIndex: number,
				second: number,
			): {
				width: number;
				height: number;
				mean: number;
				ms: number;
				warmth: number;
				dataUrl: string;
			};
			diff(
				aScene: number,
				aSecond: number,
				bScene: number,
				bSecond: number,
			): number;
			faceBrightness(
				sceneIndex: number,
				second: number,
			): {
				bright: number;
				pixels: number;
			};
			compareHash(sceneIndex: number, second: number): string;
		};
	}
}

const renderer = new WebGLRenderer({
	antialias: true,
	preserveDrawingBuffer: true,
});
document.body.style.margin = "0";
document.body.append(renderer.domElement);

let show: Show | undefined;
let currentSize: [number, number] = [1280, 720];
let makersPromise: Promise<ReturnType<typeof createMakers>> | undefined;

async function getMakers() {
	if (!makersPromise) {
		makersPromise = fetch("/people.bin")
			.then((r) => r.arrayBuffer())
			.then((b) => createMakers(readModel(new Uint8Array(b))));
	}
	return makersPromise;
}

function marksOf(stage: string): readonly [string, string, string?] {
	if (stage === "room") return ["floor-middle", "by-the-window"];
	if (stage === "stone-square") return ["meeting", "meeting-beside"];
	return ["bank", "bank-beside", "washing-place"];
}

function makeWork(stage: string): Work {
	const [markA, markB, farB] = marksOf(stage);
	const scenes: Work["scenes"] = [
		// 0: natural off
		{
			id: "s0",
			title: "Off",
			stage,
			time: "day",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b0",
					events: [
						{ id: "e0", do: "light", how: "off" },
						{ id: "e0w", do: "wait", long: "long" },
					],
				},
			],
		},
		// 1: spotlight on A
		{
			id: "s1",
			title: "Spotlight",
			stage,
			time: "day",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b1",
					events: [
						{ id: "e1", do: "light", how: "spotlight", on: "a" },
						{ id: "e1w", do: "wait", long: "long" },
					],
				},
			],
		},
		// 2: shock on A
		{
			id: "s2",
			title: "Shock",
			stage,
			time: "day",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b2",
					events: [
						{ id: "e2", do: "light", how: "shock", on: "a" },
						{ id: "e2s", do: "startle", who: "a", how: "back" },
						{ id: "e2w", do: "wait", long: "long" },
					],
				},
			],
		},
		// 3: gloom on A
		{
			id: "s3",
			title: "Gloom",
			stage,
			time: "day",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b3",
					events: [
						{ id: "e3", do: "light", how: "gloom", on: "a" },
						{ id: "e3f", do: "feel", who: "a", mood: "sad" },
						{ id: "e3w", do: "wait", long: "long" },
					],
				},
			],
		},
		// 4: radiant on B (explicit 2-shot)
		{
			id: "s4",
			title: "Radiant 2shot",
			stage,
			time: "day",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b4",
					events: [
						{ id: "e4", do: "feel", who: "a", mood: "smitten" },
						{ id: "e4l", do: "look", who: "a", at: "b" },
						{ id: "e4g", do: "light", how: "radiant", on: "b" },
						{ id: "e4w", do: "wait", long: "long" },
					],
				},
			],
		},
		// 5: automatic subjective radiant (seen: by-rule)
		{
			id: "s5",
			title: "Radiant auto",
			stage,
			time: "day",
			seen: "by-rule",
			begins: { at: { a: markA, b: markB } },
			beats: [
				{
					id: "b5",
					events: [
						{ id: "e5", do: "feel", who: "a", mood: "smitten" },
						{ id: "e5l", do: "look", who: "a", at: "b" },
						{ id: "e5w", do: "wait", long: "long" },
					],
				},
			],
		},
	];
	if (farB && stage === "river-bank") {
		scenes.push(
			// 6: POV off baseline on A solo (bank-close, B at washing-place offscreen)
			{
				id: "s6",
				title: "POV A solo off",
				stage,
				time: "day",
				seen: "by-rule",
				begins: { at: { a: markA, b: farB } },
				beats: [
					{
						id: "b6",
						events: [
							{ id: "e6s", do: "shot", shot: "bank-close" },
							{ id: "e6f", do: "feel", who: "a", mood: "smitten" },
							{ id: "e6l", do: "look", who: "a", at: "b" },
							{ id: "e6o", do: "light", how: "off" },
							{ id: "e6w", do: "wait", long: "long" },
						],
					},
				],
			},
			// 7: POV A solo auto (should have 0 effect because B is offscreen!)
			{
				id: "s7",
				title: "POV A solo auto",
				stage,
				time: "day",
				seen: "by-rule",
				begins: { at: { a: markA, b: farB } },
				beats: [
					{
						id: "b7",
						events: [
							{ id: "e7s", do: "shot", shot: "bank-close" },
							{ id: "e7f", do: "feel", who: "a", mood: "smitten" },
							{ id: "e7l", do: "look", who: "a", at: "b" },
							{ id: "e7w", do: "wait", long: "long" },
						],
					},
				],
			},
			// 8: POV B visible auto (medium shot on washing-place -> radiant!)
			{
				id: "s8",
				title: "POV B shot auto",
				stage,
				time: "day",
				seen: "by-rule",
				begins: { at: { a: markA, b: farB } },
				beats: [
					{
						id: "b8",
						events: [
							{ id: "e8s", do: "shot", shot: "medium" },
							{ id: "e8f", do: "feel", who: "a", mood: "smitten" },
							{ id: "e8l", do: "look", who: "a", at: "b" },
							{ id: "e8w", do: "wait", long: "long" },
						],
					},
				],
			},
		);
	}
	return {
		format: 2,
		title: "Lighting check",
		seed: 7,
		cast: [
			{
				id: "a",
				name: "太郎",
				person: { look: { skin: 1 } },
			},
			{
				id: "b",
				name: "花子",
				person: {},
			},
		],
		props: [],
		scenes,
	};
}

function readPixels() {
	const [width, height] = currentSize;
	const buf = new Uint8Array(width * height * 4);
	const gl = renderer.getContext();
	gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
	return { width, height, buf };
}

function stats(buf: Uint8Array) {
	let sum = 0;
	let rSum = 0;
	let bSum = 0;
	const n = buf.length / 4;
	for (let i = 0; i < buf.length; i += 4) {
		const r = buf[i]!;
		const g = buf[i + 1]!;
		const b = buf[i + 2]!;
		sum += 0.21 * r + 0.72 * g + 0.07 * b;
		rSum += r;
		bSum += b;
	}
	return {
		mean: sum / n,
		warmth: (rSum - bSum) / n,
	};
}

function hashBuf(buf: Uint8Array) {
	let h = 2166136261;
	for (let i = 0; i < buf.length; i += 64) {
		h ^= buf[i]!;
		h = Math.imul(h, 16777619);
	}
	return (h >>> 0).toString(16);
}

function drawAt(sceneIndex: number, offset: number) {
	if (!show) throw new Error("not opened");
	const table = show.tables()[sceneIndex]!;
	const t = table.from + offset;
	show.draw(t);
	return t;
}

window.lighting = {
	async open(stage, width, height) {
		show?.dispose();
		currentSize = [width, height];
		const makers = await getMakers();
		show = createShow({
			renderer,
			registered,
			makers,
		});
		show.resize(width, height, 1);
		const judged = check(makeWork(stage), registered);
		if (!judged.work || judged.faults.length) {
			throw new Error(`invalid fixture work: ${JSON.stringify(judged.faults)}`);
		}
		await show.put(judged, 0);
	},
	draw(sceneIndex, offset) {
		const t = drawAt(sceneIndex, offset);
		const gl = renderer.getContext();
		gl.finish();
		const start = performance.now();
		for (let i = 0; i < 6; i++) show!.draw(t);
		gl.finish();
		const ms = (performance.now() - start) / 6;
		const { width, height, buf } = readPixels();
		const { mean, warmth } = stats(buf);
		return {
			width,
			height,
			mean,
			ms,
			warmth,
			dataUrl: renderer.domElement.toDataURL("image/png"),
		};
	},
	diff(aScene, aSecond, bScene, bSecond) {
		// Draw the exact same scene timestamp with its automatic lights ON vs OFF
		// so idle breathing and tree wind don't cause false diffs.
		void aScene;
		void aSecond;
		const table = show!.tables()[bScene]!;
		const saved = [...table.lights];
		const t = table.from + bSecond;
		show!.draw(t);
		const withLights = readPixels().buf;
		table.lights.length = 0;
		show!.draw(t);
		const withoutLights = readPixels().buf;
		table.lights.push(...saved);
		let sum = 0;
		for (let i = 0; i < withLights.length; i += 4) {
			sum +=
				Math.abs(withLights[i]! - withoutLights[i]!) +
				Math.abs(withLights[i + 1]! - withoutLights[i + 1]!) +
				Math.abs(withLights[i + 2]! - withoutLights[i + 2]!);
		}
		return sum / ((withLights.length / 4) * 3);
	},
	faceBrightness(sceneIndex, offset) {
		const table = show!.tables()[sceneIndex]!;
		const t = table.from + offset;
		const shown = show!.draw(t);
		if (!shown) return { bright: 0, pixels: 0 };
		const { width, height, buf } = readPixels();
		const marks = show!.marks();
		const m = marks[0];
		if (!m) return { bright: 0, pixels: 0 };
		const cx = Math.round(m.x * width);
		const cy = Math.round((1 - m.y) * height + height * 0.14);
		const r = Math.round(Math.min(width, height) * 0.045);
		const vals: number[] = [];
		for (let y = cy - r; y <= cy + r; y++) {
			for (let x = cx - r; x <= cx + r; x++) {
				if (x < 0 || y < 0 || x >= width || y >= height) continue;
				const i = (y * width + x) * 4;
				vals.push(0.21 * buf[i]! + 0.72 * buf[i + 1]! + 0.07 * buf[i + 2]!);
			}
		}
		vals.sort((a, b) => b - a);
		const top = vals.slice(0, Math.max(1, Math.floor(vals.length * 0.2)));
		return {
			bright: top.reduce((s, v) => s + v, 0) / top.length,
			pixels: top.length,
		};
	},
	compareHash(sceneIndex, offset) {
		drawAt(sceneIndex, offset);
		return hashBuf(readPixels().buf);
	},
};
