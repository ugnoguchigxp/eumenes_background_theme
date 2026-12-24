import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { MASSIF } from "../src/algorithms/mountain";
import { mapsOf } from "../src/parts/mountains/maps";
import { AROUND, bands, UP } from "../src/parts/mountains/skyline";
import { closeTreeStock, type TreeStock } from "../src/parts/trees/stock";
import { createWalk, defaultWalkChoice, type Walk } from "../src/themes/walk";
import { beginningOf } from "../src/themes/walk/beginning";
import { createRoute } from "../src/themes/walk/nature/route";
import { createStreet } from "../src/themes/walk/street";
import { play, standIn } from "./stand-ins";

/** Keeps what is said of a walk that fails on purpose out of the output; until what it returns is called. */
function hush() {
	const spies = (["warn", "error"] as const).map((level) =>
		spyOn(console, level).mockImplementation(() => {}),
	);
	return () => spies.forEach((spy) => spy.mockRestore());
}

let mountainsFail = false;
let page: ReturnType<typeof standIn>;
/** The trees still being grown: they need the page's canvases. */
const growing: Promise<void>[] = [];
let stock: TreeStock;
let grow: TreeStock["grow"];

beforeAll(async () => {
	// The big mountains take half a minute to wear down: flat ones are sent in their place.
	page = standIn({
		"mountain-worker": (({
			index,
			order,
		}: {
			index: number;
			order: { cells: number };
		}) => {
			if (mountainsFail) throw new Error("No mountains");
			const height = new Float32Array(order.cells ** 2);
			return {
				index,
				made: mapsOf({ cells: order.cells, metres: MASSIF, height }),
			};
		}) as never,
		"skyline-worker": (({ index }: { index: number }) => ({
			index,
			made: new Uint8Array(AROUND * UP * 4 * bands.length),
		})) as never,
	});
	stock = await closeTreeStock([]);
	grow = stock.grow;
	stock.grow = (models) => {
		const grown = grow(models);
		growing.push(grown);
		return grown;
	};
}, 180_000);

afterAll(async () => {
	await Promise.all(growing);
	stock.grow = grow;
	page.restore();
}, 180_000);

const noon = () => new Date(2026, 5, 15, 12);

/** A walk on a small area of the page, over another canvas of the page's, and the number of times it woke it. */
function walkOn(options: Parameters<typeof createWalk>[2] = {}) {
	const host = page.host(320, 180);
	const ribbons = host.appendChild(document.createElement("canvas"));
	const made = page.cards.length;
	let woken = 0;
	const walk = createWalk(host, () => woken++, {
		seed: 3,
		now: noon,
		...options,
	});
	const canvas = host.querySelector("canvas")!;
	return {
		walk,
		host,
		ribbons,
		canvas,
		woken: () => woken,
		/** The card of this walk, once it has one. */
		card: () => page.cards[made],
	};
}
/** Far longer than it takes to make a land, for a loaded machine. */
const longest = 150_000;
/** Runs the walk until what was chosen last is there in full; the clock then. */
const arrive = (walk: Walk, canvas: HTMLCanvasElement, from: number) => {
	walk.render(from, false);
	return play(walk, () => walk.gait !== null && canvas.style.opacity === "", {
		from: from + 0.6,
		step: 0.1,
	});
};
const later = () => new Promise((resume) => setTimeout(resume, 100));

/** A walk through the natural land, shared by the first tests. */
let nature: ReturnType<typeof walkOn>;
let clock = 0;

test("until the land is made nothing of the walk shows, and it lies under the canvases there were", async () => {
	nature = walkOn({ start: 200 });
	const { walk, canvas, ribbons, card } = nature;
	expect(canvas).not.toBe(ribbons);
	expect(canvas.className).toBe("avatar-walk");
	expect(canvas.getAttribute("aria-hidden")).toBe("true");
	expect(walk.render(0, false)).toBe(true);
	expect(canvas.style.opacity).toBe("0");
	// With the picture to stay, the loop may rest until it is woken.
	expect(walk.render(0.01, true)).toBe(false);
	expect(walk.walked).toBe(200);
	expect(walk.gait).toBeNull();
	expect(walk.nearestBird).toBe(Number.POSITIVE_INFINITY);
	expect(card()).toBeUndefined();
	expect(walk.held).toEqual({});
}, 180_000);

test("once made it fades in, wakes the loop, walks on and lights the figure", async () => {
	const { walk, canvas, woken, card } = nature;
	const seen: string[] = [];
	/** Pictures on the page while the walk had none to show. */
	let early = 0;
	clock = await play(
		walk,
		() => {
			seen.push(canvas.style.opacity);
			if (walk.gait === null)
				early += card()?.draws.filter((d) => d.into === null).length ?? 0;
			return walk.gait !== null && canvas.style.opacity === "";
		},
		{ from: 0.01, longest },
	);
	expect(early).toBe(0);
	expect(woken()).toBeGreaterThan(0);
	const parts = seen.map(Number).filter((n) => n > 0 && n < 1);
	expect(parts.length).toBeGreaterThan(3);
	expect(parts).toEqual([...parts].sort((a, b) => a - b));
	expect(card()!.draws.some((d) => d.into === null)).toBe(true);
	expect(walk.held.geometries).toBeGreaterThan(0);
	const before = walk.walked;
	expect(walk.render((clock += 0.2), false)).toBe(true);
	expect(walk.walked - before).toBeGreaterThan(0.1);
	expect(walk.gait!.speed).toBeGreaterThan(0);
	const [r, g, b, amount, , dirY, darkness, floor] = walk.light;
	for (const part of [r, g, b, amount, darkness, floor]) {
		expect(part).toBeGreaterThanOrEqual(0);
		expect(part).toBeLessThanOrEqual(1);
	}
	expect(dirY).toBeGreaterThan(0);
	// A long pause, as with a hidden tab, is not walked through at once.
	const paused = walk.walked;
	walk.render((clock += 100), false);
	expect(walk.walked - paused).toBeLessThan(walk.gait!.speed * 0.3);
}, 180_000);

test("with the picture to stay nothing moves, and at night the figure stands in the dark", () => {
	const { walk, card } = nature;
	const day = { amount: walk.light[3]!, darkness: walk.light[6]! };
	const stood = walk.walked;
	walk.environment({ ...defaultWalkChoice, time: "midnight" });
	expect(walk.render((clock += 1), true)).toBe(false);
	expect(walk.walked).toBe(stood);
	expect(walk.gait).toBeNull();
	expect(walk.light[3]).toBeLessThan(day.amount);
	expect(walk.light[6]).toBeGreaterThan(day.darkness);
	walk.resize();
	expect(card()!.gl.canvas.width).toBeGreaterThanOrEqual(320);
});

test("a vision draws the same walk anew, by other means", () => {
	const { walk, card } = nature;
	const programs = () => {
		const from = card()!.draws.length;
		walk.render((clock += 0.01), true);
		return new Set(
			card()!
				.draws.slice(from)
				.map((d) => d.program),
		);
	};
	const plain = programs();
	walk.vision("manga");
	const inked = programs();
	expect([...inked].some((p) => !plain.has(p))).toBe(true);
	walk.vision("none");
	expect([...programs()].every((p) => plain.has(p))).toBe(true);
});

test("a new pace is taken up bit by bit", () => {
	const { walk } = nature;
	walk.render((clock += 0.1), false);
	const slow = walk.gait!.speed;
	walk.environment({ ...defaultWalkChoice, pace: "bike" });
	walk.render((clock += 0.1), false);
	expect(walk.gait!.speed).toBeGreaterThan(slow);
	expect(walk.gait!.speed).toBeLessThan(2 * slow);
	for (let i = 0; i < 12; i++) walk.render((clock += 0.25), false);
	expect(walk.gait!.speed).toBeGreaterThan(3 * slow);
});

test("another area is faded to: the old road out, then the new one, out of sight until it is made", () => {
	const { walk, canvas } = nature;
	const chosen = { ...defaultWalkChoice, pace: "bike", nature: "mountain" };
	walk.environment(chosen as typeof defaultWalkChoice);
	const old = walk.walked;
	walk.render((clock += 0.1), false);
	expect(canvas.style.opacity).toBe("1");
	walk.render((clock += 0.25), false);
	const half = Number(canvas.style.opacity);
	expect(half).toBeGreaterThan(0.2);
	expect(half).toBeLessThan(0.8);
	expect(walk.walked).toBeGreaterThan(old);
	// Gone altogether: the walker is now on the new road, which has to be made first.
	expect(walk.render((clock += 0.5), false)).toBe(true);
	expect(canvas.style.opacity).toBe("0");
	const route = createRoute(4, "mountain", beginningOf(4));
	const views = [0, 100, 200, 300, 400].map(
		(d) => route.visitAt(walk.walked + d).view,
	);
	// One comes to the view that was chosen soon after setting out.
	expect(views).toContain("mountain");
});

test("choosing a town meanwhile leaves the land, and the walk comes up among houses", async () => {
	const { walk, canvas, card } = nature;
	const town = { ...defaultWalkChoice, land: "steampunk" as const };
	walk.environment(town);
	clock = await arrive(walk, canvas, clock);
	expect(walk.nearestBird).toBe(Number.POSITIVE_INFINITY);
	expect(walk.gait!.speed).toBeGreaterThan(0);
	// One card for all: the scenes come and go on it.
	expect(card()!.held().Program).toBeGreaterThan(0);
	expect(page.cards.length).toBe(1);
}, 180_000);

test("the same area asked for once more starts again on another road of the same town", async () => {
	const { walk, canvas } = nature;
	const town = {
		...defaultWalkChoice,
		land: "steampunk" as const,
		steampunk: "quai" as const,
	};
	walk.environment(town);
	clock = await arrive(walk, canvas, clock);
	const there = walk.walked;
	// The same number asks for nothing new.
	walk.environment(town);
	walk.render((clock += 0.1), false);
	expect(canvas.style.opacity).toBe("");
	walk.environment(town, 1);
	walk.render((clock += 0.1), false);
	expect(canvas.style.opacity).toBe("1");
	// Asked again while fading out, it goes on fading.
	walk.environment(town, 2);
	walk.render((clock += 0.2), false);
	expect(Number(canvas.style.opacity)).toBeLessThan(1);
	// With the picture to stay there is no fading: the new road is there, or being made, at once.
	walk.render((clock += 0.1), true);
	expect(walk.walked).not.toBeCloseTo(there, 0);
	expect(["", "0"]).toContain(canvas.style.opacity);
	clock = await arrive(walk, canvas, clock);

	// A fade in to a picture that is to stay is not run out.
	walk.environment(town, 3);
	const opacity = () => Number(canvas.style.opacity);
	const left = walk.walked;
	clock = await play(
		walk,
		() => walk.walked < left - 1 || walk.walked > left + 50,
		{ from: clock, step: 0.1, longest },
	);
	clock = await play(walk, () => opacity() > 0 && opacity() < 1, {
		from: clock,
		step: 0.1,
		longest,
	});
	walk.render((clock += 0.01), true);
	expect(canvas.style.opacity).toBe("");
}, 180_000);

test("at night the walls of a town light the figure from their sides", async () => {
	const { walk, canvas } = nature;
	walk.environment(
		{
			...defaultWalkChoice,
			land: "steampunk",
			steampunk: "quai",
			time: "midnight",
		},
		3,
	);
	clock = await play(
		walk,
		() => walk.gait !== null && canvas.style.opacity === "",
		{ from: clock, longest },
	);
	walk.render((clock += 0.1), true);
	const [r, g, b, amount, dirX] = walk.light;
	for (const part of [r, g, b, amount]) {
		expect(part).toBeGreaterThanOrEqual(0);
		expect(part).toBeLessThanOrEqual(1);
	}
	expect(Math.abs(dirX!)).toBeLessThanOrEqual(1);
	// The lamps' light is warmer than the night sky's.
	expect(r!).toBeGreaterThan(b!);
}, 180_000);

test("a picture that cannot be drawn gives the card back and reports the walk lost", () => {
	const { walk, woken, card } = nature;
	const before = woken();
	const { gl } = card()!;
	gl.drawElements = () => {
		throw new Error("No more");
	};
	const speak = hush();
	expect(walk.render((clock += 0.1), false)).toBe(false);
	speak();
	expect(walk.lost).toBe(true);
	expect(woken()).toBe(before + 1);
	expect(card()!.held()).toEqual({});
	expect(walk.gait).toBeNull();
	expect(walk.render((clock += 0.1), false)).toBe(true);
	walk.dispose();
});

test("disposed of, the walk leaves the area as it was", () => {
	const { host, ribbons } = nature;
	expect([...host.children]).toEqual([ribbons]);
});

test("a context that is lost is told of once, and nothing more is drawn", () => {
	const { walk, canvas, woken } = walkOn();
	canvas.dispatchEvent(new Event("webglcontextlost"));
	canvas.dispatchEvent(new Event("webglcontextlost"));
	expect(walk.lost).toBe(true);
	expect(woken()).toBe(1);
	expect(walk.render(0, false)).toBe(true);
	expect(walk.render(0.1, true)).toBe(false);
	walk.dispose();
	expect(canvas.isConnected).toBe(false);
});

test("without WebGL the walk reports itself lost and throws nothing", async () => {
	page.state.webgl = false;
	const speak = hush();
	try {
		const { walk, woken, canvas } = walkOn();
		await play(walk, () => walk.lost);
		expect(woken()).toBe(1);
		walk.dispose();
		expect(canvas.isConnected).toBe(false);
	} finally {
		speak();
		page.state.webgl = true;
	}
}, 180_000);

test("when what the land needs cannot be made, the walk reports itself lost and gives the card back", async () => {
	mountainsFail = true;
	const speak = hush();
	try {
		const { walk, woken, card } = walkOn();
		await play(walk, () => walk.lost);
		expect(woken()).toBeGreaterThan(0);
		walk.dispose();
		expect(card()!.held()).toEqual({});
	} finally {
		speak();
		mountainsFail = false;
	}
}, 180_000);

test("disposed of while it is being loaded, the walk asks the page for no card", async () => {
	const { walk, woken, card } = walkOn();
	walk.render(0, false);
	walk.dispose();
	await later();
	expect(card()).toBeUndefined();
	expect(woken()).toBe(0);
});

test("the number decides where a walk begins, and each walk asked for anew has the next one", () => {
	const set = (seed: number | undefined, again = false) => {
		const { walk } = walkOn({ seed });
		if (again) {
			walk.environment(defaultWalkChoice, 1);
			walk.environment(defaultWalkChoice, 2);
		}
		const { walked } = walk;
		walk.dispose();
		return walked;
	};
	expect(set(7)).toBe(set(7));
	expect(set(8)).not.toBe(set(7));
	expect(set(7, true)).toBe(set(8));
	expect(Number.isFinite(set(undefined))).toBe(true);
});

test("with one area chosen, one sets out not far before it", () => {
	const { walk } = walkOn({ seed: 11 });
	walk.environment({
		...defaultWalkChoice,
		land: "cyberpunk",
		cyberpunk: "market",
	});
	// The next number: this is the walk's second road.
	const road = createStreet(12, "market", beginningOf(12));
	const ahead = [0, 50, 100, 200, 400].map(
		(d) => road.at(walk.walked + d).district,
	);
	expect(ahead).toContain("market");
	walk.dispose();
});
