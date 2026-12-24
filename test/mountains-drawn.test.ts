import { afterEach, beforeEach, expect, test } from "bun:test";
import { WebGLRenderer } from "three";
import { everywhere, type Stock } from "../src/parts/mountains/layout";
import { mountainKinds } from "../src/algorithms/mountain";
import type { MassifMaps } from "../src/parts/mountains/maps";
import { AROUND, UP, bands } from "../src/parts/mountains/skyline";
import { createSceneMountains } from "../src/parts/mountains/three";
import { standIn, type Answers } from "./stand-ins";

let page: ReturnType<typeof standIn>;
let renderer: WebGLRenderer;
/** What the makers were asked, and which of them fail just now. */
let asked: string[];
let failing: Set<string>;
const PICTURE = AROUND * UP * 4 * bands.length;
const answers: Answers = {
	"mountain-worker": ({ index }: { index: number }) => {
		asked.push("mountain");
		if (failing.has("mountain")) throw new Error("no room");
		const height = new Float32Array(16).fill(index);
		return { index, made: { levels: [new Uint16Array(4)], height } };
	},
	"skyline-worker": ({ index }: { index: number }) => {
		asked.push("skyline");
		if (failing.has("skyline")) throw new Error("no room");
		return { index, made: new Uint8Array(PICTURE).fill(7) };
	},
};
beforeEach(() => {
	asked = [];
	failing = new Set();
	page = standIn(answers);
	renderer = new WebGLRenderer({ canvas: document.createElement("canvas") });
});
afterEach(() => {
	renderer.dispose();
	page.restore();
});

const stock: readonly Stock[] = [
	{ kind: mountainKinds.range, seed: 1, cells: 512 },
	{ kind: mountainKinds.wall, seed: 2, cells: 512 },
];
const layout = everywhere({
	seed: 3,
	cell: 5000,
	often: [1, 1],
	size: [1, 1],
	tall: [1, 1],
});
const until = async (enough: () => boolean) => {
	for (let i = 0; i < 400 && !enough(); i++)
		await new Promise((resume) => setTimeout(resume, 5));
	expect(enough()).toBe(true);
};
const rest = () => new Promise((resume) => setTimeout(resume, 30));
const held = () => ({ ...page.cards[0]!.held() });

test("the ground's mountains come first, then the far ones fade in behind them", async () => {
	const made: number[] = [];
	const before = held();
	const mountains = createSceneMountains(renderer, stock, (index) =>
		made.push(index),
	);
	const { range, skyline } = mountains;
	const shown = skyline.uniforms.uSkylineShown;
	let done = 0;
	skyline.come(0, false);
	mountains.raise(
		() => done++,
		() => {},
	);
	expect(range.whole).toBe(false);
	await until(() => done === 2);
	expect(range.whole).toBe(true);
	expect(made.sort()).toEqual([0, 1]);
	expect(range.uniforms.uMassifs.value).not.toBeNull();
	expect(asked).toEqual(["mountain", "mountain", "skyline"]);
	const data = skyline.uniforms.uSkyline.value.image.data as Uint8Array;
	expect(data[0]).toBe(7);
	expect(data.at(-1)).toBe(7);
	skyline.come(10, false);
	expect(shown.value).toBe(0);
	skyline.come(10.3, false);
	expect(shown.value).toBeGreaterThan(0.3);
	expect(shown.value).toBeLessThan(0.7);
	skyline.come(12, false);
	expect(shown.value).toBe(1);
	// A still picture has them in full at once, whenever it is taken.
	skyline.come(10, true);
	expect(shown.value).toBe(1);
	// Asked again, the far ones are not made again.
	skyline.make(() => done++);
	await rest();
	expect(asked).toHaveLength(3);
	mountains.dispose();
	expect(held()).toEqual(before);
});

test("the mountains round the eye are written again only when it comes into another cell", () => {
	const { range, dispose } = createSceneMountains(renderer, stock, () => {});
	range.aim(layout, 4100, 9000, 4100, 4200);
	expect(range.uniforms.uRangeAt.value).toEqual([4, 104]);
	const cells = range.uniforms.uSiteCells.value.clone();
	expect(cells.z).toBe(5000);
	range.uniforms.uSiteCells.value.set(0, 0, 0);
	range.aim(layout, 4101, 9001, 4100, 4200);
	expect(range.uniforms.uSiteCells.value.z).toBe(0);
	range.aim(layout, 24_100, 9000, 4100, 4200);
	expect(range.uniforms.uSiteCells.value.z).toBe(5000);
	dispose();
});

test("mountains that cannot be made are reported, and can be asked for again", async () => {
	failing.add("mountain");
	const mountains = createSceneMountains(renderer, stock, () => {});
	let done = 0;
	let failed = 0;
	const raise = () =>
		mountains.raise(
			() => done++,
			() => failed++,
		);
	raise();
	await until(() => failed === 1);
	await rest();
	expect([done, failed, mountains.range.whole]).toEqual([0, 1, false]);
	failing.clear();
	failing.add("skyline");
	raise();
	await until(() => asked.includes("skyline"));
	await rest();
	// Without the far ones the sky stays as it was, and the ground is none the worse.
	expect([done, failed, mountains.range.whole]).toEqual([1, 1, true]);
	mountains.skyline.come(5, true);
	expect(mountains.skyline.uniforms.uSkylineShown.value).toBe(0);
	mountains.dispose();
});

test("mountains called off, or arriving at a lost card, are not taken", async () => {
	const made: number[] = [];
	const called = createSceneMountains(renderer, stock, (i) => made.push(i));
	called.raise(
		() => made.push(-1),
		() => {},
	);
	called.range.stop();
	await rest();
	const lost = createSceneMountains(renderer, stock, (i) => made.push(i));
	lost.raise(
		() => {},
		() => {},
	);
	page.cards[0]!.state.lost = true;
	await rest();
	expect(made).toEqual([]);
	expect(lost.range.whole).toBe(false);
	called.dispose();
	lost.dispose();
});

test("a thread's mountain is the same for the same seed, and another for another", async () => {
	page.restore();
	page = standIn();
	// Nowhere to keep them: each is made.
	const worker = new Worker(
		new URL("../src/parts/mountains/mountain-worker.ts", import.meta.url),
		{ type: "module" },
	);
	const ask = (seed: number) =>
		new Promise<MassifMaps>((done, failed) => {
			worker.onmessage = ({ data }) => done(data.made);
			worker.onerror = failed;
			worker.postMessage({
				index: 0,
				order: { kind: mountainKinds.range, seed, cells: 128 },
			});
		});
	const [one, again, other] = [await ask(5), await ask(5), await ask(6)];
	expect(one.height).toHaveLength(128 * 128);
	expect(one.levels.length).toBeGreaterThan(1);
	expect(one.levels.at(-1)!.length).toBeLessThan(one.levels[0]!.length);
	expect(Math.max(...one.height)).toBeGreaterThan(100);
	expect(again.height).toEqual(one.height);
	expect(other.height).not.toEqual(one.height);
	worker.terminate();
}, 30_000);

test("the thread of the far mountains draws them all round, three distances one after another", async () => {
	page.restore();
	page = standIn();
	const worker = new Worker(
		new URL("../src/parts/mountains/skyline-worker.ts", import.meta.url),
		{ type: "module" },
	);
	const picture = await new Promise<Uint8Array>((done, failed) => {
		worker.onmessage = ({ data }) => done(data.made);
		worker.onerror = failed;
		worker.postMessage({ index: 0, order: undefined });
	});
	expect(picture).toHaveLength(PICTURE);
	const band = PICTURE / bands.length;
	for (let k = 0; k < bands.length; k++) {
		/** The pixels of this distance that any mountain shows in. */
		let shown = 0;
		for (let i = k * band + 3; i < (k + 1) * band; i += 4)
			if (picture[i]) shown++;
		expect(shown).toBeGreaterThan(AROUND);
		expect(shown).toBeLessThan(AROUND * UP);
	}
	worker.terminate();
}, 60_000);
