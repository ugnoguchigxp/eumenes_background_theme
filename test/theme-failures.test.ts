import { afterEach, beforeAll, beforeEach, expect, test, vi } from "bun:test";
import { createAerial } from "../src/themes/flight";
import { setIsle, setMassif, stock } from "../src/themes/flight/ground";
import { isleStock } from "../src/themes/flight/isles";
import { createSubmarine } from "../src/themes/submarine";
import { createTrain } from "../src/themes/train";
import { createWalk } from "../src/themes/walk";
import { HEIGHTS } from "../src/parts/mountains/maps";
import { raiseSea } from "./submarine-voyage";

/** Scenes that draw nothing, and fail where a test has them fail. */
const scene = vi.hoisted(() => {
	const state = {
		/** Where the next failure comes. */
		broken: undefined as "make" | "resize" | "compile" | "draw" | undefined,
		error: new Error("as the test has it"),
		ready: true,
		/** The submarine's hills are raised at once, unless a test holds them back. */
		held: false,
		/** Called as the submarine begins to compile. */
		compiling: undefined as (() => void) | undefined,
		failed: undefined as (() => void) | undefined,
	};
	const fail = (at: typeof state.broken) => {
		if (state.broken === at) throw state.error;
	};
	const renderer = { dispose: () => {}, forceContextLoss: () => {} };
	const make = () => {
		fail("make");
		return {
			get ready() {
				return state.ready;
			},
			raise: (_done: () => void, failed: () => void) => {
				state.failed = failed;
			},
			resize: () => fail("resize"),
			draw: () => fail("draw"),
			restart: () => {},
			fill: async () => {},
			compile: async () => {
				state.compiling?.();
				fail("compile");
			},
			dispose: () => {},
			loseContext: () => {},
			renderer,
		};
	};
	return { state, fail, make, renderer };
});
vi.mock("../src/themes/flight/scene", () => ({
	createFlightScene: () => ({
		...scene.make(),
		ready: () => scene.state.ready,
	}),
}));
vi.mock("../src/themes/train/scene", () => ({ createTrainScene: scene.make }));
vi.mock("../src/themes/submarine/scene", () => ({
	createSeaScene: () => {
		const made = scene.make();
		return {
			...made,
			raise: (done: () => void, failed: () => void) => {
				made.raise(done, failed);
				if (!scene.state.held) done();
			},
			// (The sea is sized once before it is prepared: only the sizing for the page fails.)
			resize: (width: number) => {
				if (width !== 16) made.resize();
			},
		};
	},
}));
vi.mock("../src/themes/walk/renderer", () => ({
	createWalkRenderer: () => scene.renderer,
}));
vi.mock("../src/parts/trees/stock", () => ({
	treeStock: async () => ({}),
	closeTreeStock: async () => ({}),
}));
vi.mock("../src/themes/walk/nature/scene", () => ({
	createNatureScene: scene.make,
}));

const { state } = scene;
let warn: ReturnType<typeof vi.spyOn<Console, "warn">>;
beforeAll(() => {
	// The flight's mountains and the sea's hills, flat or coarse: none of them is looked at.
	stock.forEach((_, i) => setMassif(i, new Float32Array(HEIGHTS * HEIGHTS)));
	isleStock.forEach((_, i) => setIsle(i, new Float32Array(HEIGHTS * HEIGHTS)));
	raiseSea();
}, 30_000);
beforeEach(() => {
	warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	// (jsdom has no context to give, and says so on the console.)
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
	vi.restoreAllMocks();
	document.body.replaceChildren();
	Object.assign(state, {
		broken: undefined,
		ready: true,
		held: false,
		compiling: undefined,
		failed: undefined,
	});
});

type Create = (
	host: HTMLElement,
	wake: () => void,
) => {
	render(seconds: number, still: boolean): boolean;
	readonly lost: boolean;
	dispose(): void;
};
const themes: [string, string, Create][] = [
	[
		"flight",
		"Flight unavailable:",
		(host, wake) => {
			const layer = createAerial(host, wake, { seed: 2 });
			layer.environment({ time: "day", land: "glacier" });
			return layer;
		},
	],
	["train", "Train unavailable:", (host, wake) => createTrain(host, wake)],
	[
		"submarine",
		"Submarine unavailable:",
		(host, wake) => createSubmarine(host, wake, { seed: 3 }),
	],
	[
		"walk",
		"Walk unavailable:",
		(host, wake) => createWalk(host, wake, { seed: 3 }),
	],
];

/** A layer whose scene has been asked for: the walk asks only with its first picture. */
function begun(create: Create) {
	const host = document.createElement("div");
	document.body.append(host);
	const wake = vi.fn();
	const layer = create(host, wake);
	layer.render(0, false);
	return { layer, wake };
}
/** Once the layer has asked for a frame: it is ready, or it is lost. */
const woken = (wake: ReturnType<typeof vi.fn>) =>
	vi.waitFor(() => expect(wake).toHaveBeenCalled(), { timeout: 10_000 });
function expectLost(layer: { lost: boolean }, title: string) {
	expect(layer.lost).toBe(true);
	expect(warn.mock.calls).toEqual([[title, state.error]]);
}

test.each(themes)(
	"%s: a scene that cannot be made leaves its reason",
	async (_, title, create) => {
		state.broken = "make";
		const { layer, wake } = begun(create);
		await woken(wake);
		expectLost(layer, title);
		layer.dispose();
	},
);

test.each(themes)(
	"%s: a scene that cannot be prepared leaves its reason",
	async (name, title, create) => {
		state.broken = name === "submarine" ? "compile" : "resize";
		const { layer, wake } = begun(create);
		await woken(wake);
		expectLost(layer, title);
		layer.dispose();
	},
);

test.each(themes)(
	"%s: a picture that cannot be drawn leaves its reason",
	async (_, title, create) => {
		const { layer, wake } = begun(create);
		await woken(wake);
		state.broken = "draw";
		expect(layer.render(1, false)).toBe(false);
		expectLost(layer, title);
		layer.render(2, false);
		expect(warn).toHaveBeenCalledTimes(1);
		layer.dispose();
	},
);

test.each(themes)(
	"%s: what it waits for and cannot have is said once, and not of a layer let go",
	async (name, title, create) => {
		// The submarine waits for its hills before it is shown, the others once their scene is there.
		state.ready = false;
		state.held = true;
		const waiting = async () => {
			const { layer, wake } = begun(create);
			if (name === "submarine")
				await vi.waitFor(() => expect(state.failed).toBeDefined());
			else {
				await woken(wake);
				layer.render(1, false);
			}
			const failed = state.failed!;
			state.failed = undefined;
			return { layer, failed };
		};
		const kept = await waiting();
		kept.failed();
		await vi.waitFor(() => expect(kept.layer.lost).toBe(true));
		kept.failed();
		expect(warn.mock.calls).toEqual([
			[title, expect.stringContaining("could not be made")],
		]);
		kept.layer.dispose();
		warn.mockClear();
		const gone = await waiting();
		gone.layer.dispose();
		gone.failed();
		await new Promise((resume) => setTimeout(resume));
		expect(warn).not.toHaveBeenCalled();
	},
);

test("submarine: a preparing that fails only once the layer is let go says nothing", async () => {
	state.broken = "compile";
	const { layer } = begun((host, wake) =>
		createSubmarine(host, wake, { seed: 3 }),
	);
	const compiling = vi.fn(() => layer.dispose());
	state.compiling = compiling;
	await vi.waitFor(() => expect(compiling).toHaveBeenCalled());
	await new Promise((resume) => setTimeout(resume));
	expect(warn).not.toHaveBeenCalled();
});
