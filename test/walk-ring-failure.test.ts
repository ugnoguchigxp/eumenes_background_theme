import { afterEach, beforeEach, expect, spyOn, test, vi } from "bun:test";
import { createWalk, defaultWalkChoice } from "../src/themes/walk";
import { play, standIn } from "./stand-ins";

/** The trees of the ring, which come only as far as a test lets them. */
const trees = vi.hoisted(() => ({
	asked: false,
	refuse: (_reason: Error) => {},
}));
vi.mock("../src/parts/trees/stock", () => ({
	treeStock: async () => ({}),
	closeTreeStock: () => {
		trees.asked = true;
		return new Promise((_, refuse) => (trees.refuse = refuse));
	},
}));

let page: ReturnType<typeof standIn>;
let warn: ReturnType<typeof spyOn<Console, "warn">>;
beforeEach(() => {
	page = standIn();
	trees.asked = false;
	warn = spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
	warn.mockRestore();
	page.restore();
});

/** A walk into the ring, whose trees are still on their way. */
async function waiting() {
	let wakes = 0;
	const layer = createWalk(page.host(320, 180), () => wakes++, { seed: 3 });
	layer.environment({ ...defaultWalkChoice, land: "spacestation" });
	// (Once more after it woke: the ring is being made ready from then on.)
	await play(layer, () => trees.asked && wakes > 0, { step: 0 });
	layer.render(0, false);
	return layer;
}
const reason = new Error("No trees");

test("the reason the ring's trees cannot be had is said once, and the walk is lost", async () => {
	const layer = await waiting();
	expect(layer.lost).toBe(false);
	trees.refuse(reason);
	await vi.waitFor(() => expect(layer.lost).toBe(true), { timeout: 40_000 });
	await new Promise((resume) => setTimeout(resume, 50));
	expect(warn.mock.calls).toEqual([["Walk unavailable:", reason]]);
	layer.dispose();
}, 60_000);

test("of a walk let go before that nothing is said", async () => {
	const layer = await waiting();
	layer.dispose();
	trees.refuse(reason);
	await new Promise((resume) => setTimeout(resume, 50));
	expect(warn).not.toHaveBeenCalled();
}, 60_000);
