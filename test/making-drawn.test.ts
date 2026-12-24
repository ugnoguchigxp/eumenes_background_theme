/**
 * The workers that make what takes long: how orders are handed out, what a broken or called-off
 * making does, the worker's own side, and a kept answer that cannot be read.
 */
import { afterEach, expect, test } from "bun:test";
import { keeping } from "../src/parts/keeping";
import { makeAll, serve } from "../src/parts/making";

type Sent = { index: number; order: string };

/** A worker that only notes what it is sent; the test answers for it. */
function fakes() {
	const workers: {
		sent: Sent[];
		moved: unknown[];
		ended: boolean;
		onmessage: ((event: { data: unknown }) => void) | null;
		onerror: (() => void) | null;
	}[] = [];
	const open = () => {
		const worker = {
			sent: [] as Sent[],
			moved: [] as unknown[],
			ended: false,
			onmessage: null as ((event: { data: unknown }) => void) | null,
			onerror: null as (() => void) | null,
			postMessage(message: Sent, memory: unknown[]) {
				this.sent.push(message);
				this.moved.push(...memory);
			},
			terminate() {
				this.ended = true;
			},
		};
		workers.push(worker);
		return worker as unknown as Worker;
	};
	const answer = (worker: (typeof workers)[number]) => {
		const { index, order } = worker.sent.at(-1)!;
		worker.onmessage!({ data: { index, made: order.toUpperCase() } });
	};
	return { workers, open, answer };
}

const orders = ["a", "b", "c", "d", "e", "f", "g"];

test("orders go out first come first, each answer brings the next, and all end with the last", () => {
	const { workers, open, answer } = fakes();
	const made: string[] = [];
	let broken = 0;
	const memory = new Map(orders.map((order) => [order, new ArrayBuffer(4)]));
	makeAll<string, string>(
		open,
		orders,
		(index, one) => (made[index] = one),
		() => broken++,
		(order) => [memory.get(order)!],
	);
	// No more at once than four.
	expect(workers.length).toBeGreaterThan(0);
	expect(workers.length).toBeLessThanOrEqual(4);
	expect(workers.map((worker) => worker.sent[0]!.order)).toEqual(
		orders.slice(0, workers.length),
	);
	expect(workers[0]!.moved[0]).toBe(memory.get("a")!);
	while (workers.some((worker) => !worker.ended))
		for (const worker of workers) if (!worker.ended) answer(worker);
	expect(made).toEqual(orders.map((order) => order.toUpperCase()));
	expect(broken).toBe(0);
});

test("a worker that fails ends them all, and what comes after is not heard", () => {
	const { workers, open, answer } = fakes();
	const made: string[] = [];
	let broken = 0;
	makeAll<string, string>(
		open,
		orders,
		(_, one) => made.push(one),
		() => broken++,
	);
	workers[0]!.onerror!();
	expect(broken).toBe(1);
	expect(workers.every((worker) => worker.ended)).toBe(true);
	for (const worker of workers) {
		answer(worker);
		worker.onerror!();
	}
	expect(made).toEqual([]);
	expect(broken).toBe(1);
});

test("calling it off ends the workers, and no worker to be had is a failure", () => {
	const { workers, open, answer } = fakes();
	const made: string[] = [];
	let broken = 0;
	const stop = makeAll<string, string>(
		open,
		orders,
		(_, one) => made.push(one),
		() => broken++,
	);
	stop();
	expect(workers.every((worker) => worker.ended)).toBe(true);
	answer(workers[0]!);
	expect([made.length, broken]).toEqual([0, 0]);

	makeAll<string, string>(
		() => {
			throw new Error("no threads here");
		},
		orders,
		() => {},
		() => broken++,
	);
	expect(broken).toBe(1);
});

const page = globalThis as unknown as Record<string, unknown>;
const names = ["onmessage", "postMessage", "setTimeout", "caches", "fetch"];
const before = names.map(
	(name) => [name, Object.getOwnPropertyDescriptor(page, name)] as const,
);
afterEach(() => {
	for (const [name, own] of before)
		if (own) Object.defineProperty(page, name, own);
		else delete page[name];
});

test("the worker's side answers with what is made, and lets the page hear of what cannot be", async () => {
	const posted: [unknown, unknown[]][] = [];
	page.postMessage = (message: unknown, memory: unknown[]) =>
		posted.push([message, memory]);
	const buffer = new ArrayBuffer(8);
	serve<string, string>((order) => {
		if (order === "bad") throw new Error("cannot be made");
		return { made: order.toUpperCase(), memory: [buffer] };
	});
	const ask = page.onmessage as (event: { data: unknown }) => Promise<void>;
	await ask({ data: { index: 3, order: "hill" } });
	expect(posted).toEqual([[{ index: 3, made: "HILL" }, [buffer]]]);

	// Thrown outside the promise: there the worker reports it to the page.
	const later: (() => void)[] = [];
	page.setTimeout = (then: () => void) => later.push(then);
	await ask({ data: { index: 4, order: "bad" } });
	expect(posted).toHaveLength(1);
	expect(later).toHaveLength(1);
	expect(later[0]!).toThrow("cannot be made");
});

test("what was kept but cannot be read is made anew", async () => {
	let made = 0;
	Object.assign(page, {
		fetch: async () => new Response("script"),
		caches: {
			keys: async () => [],
			open: async () => ({
				// Not what was put there: it cannot be unpacked.
				match: async () => new Response("not gzip at all"),
				put: async () => {},
			}),
		},
	});
	const kept = await keeping("hills")("a", 4, () => {
		made++;
		return new Float32Array([2.5]);
	});
	expect(made).toBe(1);
	expect([...new Float32Array(kept)]).toEqual([2.5]);
});
