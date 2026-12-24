import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	expect,
	test,
} from "bun:test";
import { WebGLRenderer } from "three";
import type { DuneOrder } from "../src/parts/dunes/dune-worker";
import type { Pictures } from "../src/parts/dunes/pictures";
import { RIPPLE_CELLS } from "../src/parts/dunes/ripples";
import { rockStock } from "../src/parts/dunes/outcrops";
import { FIELD } from "../src/parts/dunes/sea";
import { createSceneDunes } from "../src/parts/dunes/three";
import { TILE } from "../src/parts/noise";
import { standIn, type Answers } from "./stand-ins";

/** What the maker was asked, and whether it fails just now. */
let asked: string[] = [];
let failing = false;
const flat = (side: number) => new Float32Array(side * side);
const answers: Answers = {
	"dune-worker": ({ index, order }: { index: number; order: DuneOrder }) => {
		asked.push(order.what);
		if (failing) throw new Error("no room");
		const picture = [new Uint16Array(4)];
		const rock = flat(64);
		rock[64 * 32 + 32] = 100;
		const made =
			order.what === "rock"
				? { layers: [picture], height: rock }
				: order.what === "ripples"
					? { layers: [[picture]], height: flat(1) }
					: {
							layers: [picture, picture],
							height: flat(order.what === "great" ? 64 : 32),
							room: flat(order.what === "great" ? 64 : 32),
						};
		return { index, made };
	},
};

let page: ReturnType<typeof standIn>;
let renderer: WebGLRenderer;
beforeEach(() => {
	asked = [];
	failing = false;
});
const stand = () => {
	page = standIn(answers);
	renderer = new WebGLRenderer({ canvas: document.createElement("canvas") });
};
const leave = () => {
	renderer.dispose();
	page.restore();
};
const rest = () => new Promise((resume) => setTimeout(resume, 30));
const until = async (enough: () => boolean) => {
	for (let i = 0; i < 400 && !enough(); i++)
		await new Promise((resume) => setTimeout(resume, 5));
	expect(enough()).toBe(true);
};

test("a scene's sand sea gives its pictures and heights once all are made", async () => {
	stand();
	const before = { ...page.cards[0]!.held() };
	const dunes = createSceneDunes(renderer);
	const own = dunes.uniforms;
	// Before there is any ground, aiming changes nothing.
	dunes.aim(5 * TILE, 0, 5 * TILE + 3, 7);
	expect(dunes.land).toBeUndefined();
	expect(own.uNoiseTile.value.toArray()).toEqual([0, 0]);
	let done = 0;
	dunes.make(
		() => done++,
		() => {},
	);
	await until(() => done === 1);
	expect(asked.filter((what) => what === "rock")).toHaveLength(
		rockStock.length,
	);
	for (const name of ["uDunes", "uSmallDunes", "uRipples", "uMassifs"] as const)
		expect(own[name].value, name).not.toBeNull();
	expect(Number.isFinite(dunes.land!.heightAt(100, 200))).toBe(true);

	const [x, z] = [5 * TILE + 3, 2 * TILE + 7];
	dunes.aim(x, z, x, z);
	expect(own.uNoiseTile.value.toArray()).toEqual([5, 2]);
	expect(own.uDunesAt.value.toArray()).toEqual([3, 7]);
	const fields = own.uFields.value;
	expect(fields.length).toBeGreaterThan(1);
	dunes.aim(x + 1, z + 1, x, z);
	expect(own.uFields.value).toBe(fields);
	dunes.aim(x + 3 * FIELD, z, x, z);
	expect(own.uFields.value).not.toBe(fields);

	dunes.make(
		() => done++,
		() => {},
	);
	await rest();
	expect(done).toBe(1);
	dunes.dispose();
	expect({ ...page.cards[0]!.held() }).toEqual(before);
	leave();
});

test("sand that cannot be made is reported, and can be asked for again", async () => {
	stand();
	failing = true;
	const dunes = createSceneDunes(renderer);
	let done = 0;
	let failed = 0;
	const make = () =>
		dunes.make(
			() => done++,
			() => failed++,
		);
	make();
	await until(() => failed === 1);
	expect([done, dunes.land]).toEqual([0, undefined]);
	failing = false;
	make();
	await until(() => done === 1);
	expect(failed).toBe(1);
	dunes.dispose();
	leave();
});

test("sand called off, or arriving at a lost card, is not taken", async () => {
	stand();
	let done = 0;
	const called = createSceneDunes(renderer);
	called.make(
		() => done++,
		() => {},
	);
	called.stop();
	await rest();
	const lost = createSceneDunes(renderer);
	lost.make(
		() => done++,
		() => {},
	);
	page.cards[0]!.state.lost = true;
	await rest();
	expect([done, called.land, lost.land]).toEqual([0, undefined, undefined]);
	called.dispose();
	lost.dispose();
	leave();
});

/** The thread itself, with the browser's keeping place in memory. */
const places = new Map<string, Response>();
let puts: string[] = [];
let worker: Worker;
const before = globalThis.caches;
beforeAll(() => {
	page = standIn();
	const read = globalThis.fetch;
	globalThis.fetch = (async (from: string) =>
		String(from) === globalThis.location.href
			? new Response("the thread's script")
			: read(from)) as typeof fetch;
	Object.defineProperty(globalThis, "caches", {
		configurable: true,
		value: {
			keys: async () => [],
			delete: async () => true,
			open: async () => ({
				match: async (at: string) => places.get(at)?.clone(),
				async put(at: string, answer: Response) {
					puts.push(at);
					places.set(at, new Response(await answer.arrayBuffer()));
				},
			}),
		},
	});
	worker = new Worker(
		new URL("../src/parts/dunes/dune-worker.ts", import.meta.url),
		{ type: "module" },
	);
});
afterAll(() => {
	worker.terminate();
	Object.defineProperty(globalThis, "caches", {
		configurable: true,
		value: before,
	});
	page.restore();
});
afterEach(() => {
	puts = [];
});

const ask = (order: DuneOrder) =>
	new Promise<Pictures>((done, failed) => {
		worker.onmessage = ({ data }) => done(data.made);
		worker.onerror = failed;
		worker.postMessage({ index: 0, order });
	});
/** Keeps a level square of `cells` a side for the order, as if made at an earlier visit. */
function keepLevel(order: DuneOrder, cells: number) {
	const at = `/eumenes-backdrops/dunes/${encodeURIComponent(JSON.stringify(order))}`;
	places.set(at, new Response(Bun.gzipSync(new Uint8Array(cells * cells * 4))));
}

test("kept heights are used without growing them again, and only great dunes leave room for small ones", async () => {
	const great: DuneOrder = { what: "great", name: "waves", seed: 7 };
	const small: DuneOrder = { what: "small", seed: 7 };
	keepLevel(great, 1024);
	keepLevel(small, 512);
	const big = await ask(great);
	const little = await ask(small);
	expect(puts).toEqual([]);
	for (const made of [big, little]) expect(made.layers).toHaveLength(2);
	expect(big.height).toHaveLength(512 * 512);
	expect(little.height).toHaveLength(256 * 256);
	// On level sand small dunes may lie everywhere; over small dunes there are none still smaller.
	expect(big.room!.every((share) => share > 0.99)).toBe(true);
	expect(little.room!.every((share) => share === 0)).toBe(true);
}, 60_000);

test("a rock and the ripples are made once, kept, and the same the next time", async () => {
	const rock: DuneOrder = {
		what: "rock",
		kind: rockStock[0]!.kind,
		seed: 9,
		// (Coarser than any in stock, to be quick.)
		cells: 128 as 512,
	};
	const ripples: DuneOrder = { what: "ripples", seed: 3 };
	for (const order of [rock, ripples]) {
		const made = await ask(order);
		expect(puts).toHaveLength(1);
		const again = await ask(order);
		expect(puts).toHaveLength(1);
		expect(again).toEqual(made);
		puts = [];
	}
	const stone = await ask(rock);
	expect(stone.layers).toHaveLength(1);
	expect(Math.max(...stone.height)).toBeGreaterThan(0);
	const [levels] = (await ask(ripples)).layers;
	expect(levels![0]).toHaveLength(RIPPLE_CELLS * RIPPLE_CELLS * 4);
	// Each smaller level has a quarter of the cells, down to one.
	levels!.slice(1).forEach((level, i) => {
		expect(level.length * 4).toBe(levels![i]!.length);
	});
	expect(levels!.at(-1)).toHaveLength(4);
}, 60_000);
