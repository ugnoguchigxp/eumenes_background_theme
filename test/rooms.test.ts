import { expect, test } from "bun:test";
import { randomOf } from "../src/algorithms/random";
import {
	type Asked,
	ceilings,
	doors,
	edges,
	endOf,
	framed,
	gateIn,
	gates,
	heads,
	inside,
	lampKinds,
	lightsOf,
	type Opening,
	outlineOf,
	type P,
	pillarKinds,
	plan,
	ranges,
	type RoomPlan,
	shapes,
	type Shaped,
	shell,
	sightOf,
	suns,
	wallAt,
	windows,
} from "../src/algorithms/rooms";
import { crossedGates } from "../src/algorithms/rooms/gates";
import type { Mesh } from "../src/algorithms/mesh";
import {
	cross,
	dot,
	length,
	sub,
	unit,
	type V,
} from "../src/algorithms/vector";
import { buildRoom, planRoom } from "../src/rooms";
import { door } from "../src/things/door";
import { window } from "../src/things/window";
import { aloneOf } from "./alone";

const usual: Asked = {
	shape: "box",
	wide: 6,
	deep: 5,
	high: 2.6,
	ceiling: "flat",
	rise: 1,
	windows: 2,
	window: "sash",
	windowWide: 1.2,
	windowHigh: 1.3,
	windowLow: 0.85,
	head: "flat",
	doors: 1,
	door: "panelled",
	doorWide: 0.86,
	doorHigh: 2.02,
	doorHead: "flat",
	doorOpen: 0,
	gates: 0,
	gate: "shutter",
	gateWide: 2.7,
	gateHigh: 2.4,
	gateOpen: 0,
	pillars: 0,
	pillar: "square",
	pillarWide: 0.2,
	pillarStuff: "oak",
	lamps: 1,
	lamp: "pendant",
	finish: {
		wall: "plaster",
		floor: "boards",
		ceiling: "white",
		trim: "wood",
		skirting: 0.08,
		casing: 0.07,
	},
	sun: "front",
};
/** Any room at all: each value is anywhere that it may be. */
function any(seed: number): Asked {
	const chance = randomOf(seed, 5);
	const of = <T>(list: readonly T[]) =>
		list[Math.floor(chance() * list.length)]!;
	const whole = ["windows", "doors", "gates", "pillars", "lamps"];
	const numbers = Object.fromEntries(
		Object.entries(ranges).map(([name, [low, high]]) => {
			const at = low + (high - low) * chance();
			return [name, whole.includes(name) ? Math.round(at) : at];
		}),
	) as Record<keyof typeof ranges, number>;
	const maybe = <T>(share: number, it: T) => chance() < share && it;
	const ceiling = of(ceilings);
	return {
		...usual,
		...numbers,
		shape: of(shapes),
		ceiling,
		window: of(Object.keys(windows)) as Asked["window"],
		head: of(heads),
		door: of(Object.keys(doors)) as Asked["door"],
		doorHead: of(heads),
		gate: of(gates),
		// (Most rooms have none.)
		...maybe(0.6, { gates: 0 }),
		pillar: of(pillarKinds),
		lamp: of(Object.keys(lampKinds)) as Asked["lamp"],
		sun: of(suns),
		...maybe(0.5, {
			beams: {
				stuff: "oak",
				each: 0.6 + chance(),
				size: [0.12, 0.18] as const,
				...maybe(0.3, {
					web: 0.012,
					over: { each: 0.9, size: [0.06, 0.1] as const },
				}),
			},
		}),
		finish: {
			...usual.finish,
			skirting: of([0, 0.08, 0.14]),
			casing: of([0, 0.07, 0.12]),
			...maybe(0.4, { dado: { stuff: "tiles", high: 0.7 + chance() * 0.6 } }),
			...maybe(0.4, { crown: true as const }),
			...maybe(0.3, { posts: { stuff: "cedar", each: 0.9 + chance() * 0.9 } }),
		},
	};
}

const cornersOf = ({ position, index }: Mesh, i: number) =>
	[0, 1, 2].map((k) => {
		const at = index[i + k]! * 3;
		return [position[at]!, position[at + 1]!, position[at + 2]!] as V;
	}) as [V, V, V];
/** How large a shape is, each triangle as `by` weighs the way it faces. */
function areaOf(shape: Mesh, by: (look: V) => number = () => 1) {
	let sum = 0;
	for (let i = 0; i < shape.index.length; i += 3) {
		const [a, b, c] = cornersOf(shape, i);
		const across = cross(sub(b, a), sub(c, a));
		sum += (length(across) / 2) * by(unit(across));
	}
	return sum;
}
/** What is wrong with a shape in itself. */
function* faultsOf(name: string, shape: Mesh) {
	const { position, normal, index, extra } = shape;
	if (!position.every(Number.isFinite)) yield `${name}: a corner is nowhere`;
	if (extra.on?.data.length !== position.length)
		yield `${name}: not all of it lies on its stuff`;
	else if (extra.on.data.some((v) => Math.abs(v) > 6.5))
		yield `${name}: it lies too far out on its stuff`;
	for (let i = 0; i < normal.length; i += 3) {
		const long = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!);
		if (Math.abs(long - 1) > 1e-3) {
			yield `${name}: it looks nowhere`;
			break;
		}
	}
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = cornersOf(shape, i);
		const way = cross(sub(b, a), sub(c, a));
		if (length(way) < 1e-6) continue;
		const looks = [0, 1, 2].map((k) => {
			const at = index[i + k]! * 3;
			return dot(unit(way), [normal[at]!, normal[at + 1]!, normal[at + 2]!]);
		});
		if (Math.min(...looks) < 0.5) {
			yield `${name}: a face looks another way than it goes round`;
			break;
		}
	}
}
/** How much of a wall an opening takes, reckoned across it at many heights. */
function areaOfHole(o: Shaped) {
	const { across } = edges(o);
	const many = 200;
	let sum = 0;
	for (let k = 0; k < many; k++) {
		const [a, b] = across(o.low + (o.high * (k + 0.5)) / many);
		sum += b - a;
	}
	return (sum * o.high) / many;
}
const areaOfPlan = ({ outline }: RoomPlan) =>
	Math.abs(
		outline.reduce((sum, [x, z], i) => {
			const [a, b] = outline[(i + 1) % outline.length]!;
			return sum + x * b - a * z;
		}, 0),
	) / 2;

/** All that is wrong with a room. */
function* faultsOfRoom(asked: Asked, seed: number) {
	const own = plan(asked, seed);
	const { outline, walls, pillars, lamps, told } = own;
	const is = (what: Opening["is"]) =>
		walls.flatMap(({ openings }) => openings).filter((o) => o.is === what);
	const missing = (what: string) =>
		told.filter((it) => it.includes(`room for ${what}`)).length;
	for (const what of ["window", "door", "gate"] as const)
		if (is(what).length + missing(what) !== asked[`${what}s`])
			yield `a ${what} is missing, and nothing is told`;
	if (!walls.some(({ away }) => away)) yield "one cannot look in";
	for (const [i, { openings }] of walls.entries()) {
		const { long } = wallAt(own, i);
		for (const { at, wide, low, high } of openings)
			if (
				at - wide / 2 < 0.1 ||
				at + wide / 2 > long - 0.1 ||
				low + high > own.high - 0.1
			)
				yield `an opening of wall ${i + 1} is too near to its edge`;
	}
	for (const { at } of [...pillars, ...lamps])
		if (!inside(outline, at)) yield "something stands outside";
	const { pieces, openings, sky } = shell(own);
	if (openings.length !== walls.flatMap((it) => it.openings).length)
		yield "an opening is left out";
	for (const [i, { openings }] of walls.entries())
		for (const it of openings) {
			if (it.is !== "gate") continue;
			const { clear, rails } = gateIn(own, i, it);
			if (clear < 0 || clear > it.high) yield `a gate is up by ${clear}`;
			// (Its rails end in the room, and nothing stands before it.)
			for (const s of [-1, 1])
				if (
					rails &&
					!inside(
						outline,
						wallAt(own, i).on(it.at + (s * it.wide) / 2, rails + 0.2),
					)
				)
					yield `the rails of a gate go ${rails} m, and out of the room`;
			const { from, along, inward } = wallAt(own, i);
			/** Whether what is so wide there is less than that far before it. */
			const before = (at: P, wide: number, far: number) => {
				const [dx, dz] = [at[0] - from[0], at[1] - from[1]];
				const x = dx * along[0] + dz * along[1];
				const out = dx * inward[0] + dz * inward[1];
				return (
					out > 0 &&
					out < far + wide / 2 &&
					Math.abs(x - it.at) < (it.wide + wide) / 2
				);
			};
			const over = rails && rails + 0.175;
			if (pillars.some((p) => before(p.at, p.wide, Math.max(2.4, over))))
				yield "a pillar stands before a gate";
			if (
				rails &&
				lamps.some((lamp) => before(lamp.at, lampKinds[lamp.kind][1], over))
			)
				yield "a lamp hangs in the rails of a gate";
		}
	if (crossedGates(own).length) yield "gates run into one another";
	for (const [i, { openings }] of walls.entries())
		for (const it of openings) {
			if (it.is !== "gate") continue;
			const { beams } = own.ceiling;
			const down = beams ? beams.size[1] + (beams.over?.size[1] ?? 0) : 0;
			if (it.high > own.high - down + 1e-9 && it.high > 1.8)
				yield `a gate in wall ${i} goes up into the beams`;
		}
	for (const { name, shape } of pieces) yield* faultsOf(name, shape);
	const floor = areaOfPlan(own);
	const near = (what: string, found: number, right: number) =>
		Math.abs(found - right) > 0.004 * right + 0.002 &&
		`${what} is ${found.toFixed(3)}, not ${right.toFixed(3)} m²`;
	const all = (...names: string[]) =>
		pieces.filter(({ name }) => names.includes(name)).map((it) => it.shape);
	const sum = (shapes: Mesh[], by?: (look: V) => number) =>
		shapes.reduce((total, shape) => total + areaOf(shape, by), 0);
	yield near("the floor", sum(all("floor")), floor);
	yield near(
		"the ceiling",
		sum(all("ceiling"), (look) => -look[1]),
		floor,
	);
	// The walls are as high as the ceiling over them, less the openings; the ones that one looks in through are there only for whoever is in the room.
	for (const away of [false, true]) {
		const right = walls.reduce((total, wall, i) => {
			if (!!wall.away !== away) return total;
			const w = wallAt(own, i);
			const many = 200;
			let area = 0;
			for (let k = 0; k < many; k++)
				area += (sky.up(w.on(((k + 0.5) / many) * w.long)) * w.long) / many;
			return (
				total + area - wall.openings.reduce((o, it) => o + areaOfHole(it), 0)
			);
		}, 0);
		const found = pieces.filter(
			(it) => !!it.near === away && ["wall", "dado"].includes(it.name),
		);
		yield near(
			away ? "the walls that one looks in through" : "the walls",
			sum(found.map(({ shape }) => shape)),
			right,
		);
	}
	const lights = lightsOf(own);
	if (lights.length > 8) yield `${lights.length} lights are too many`;
}

// (In four parts, for none to take long.)
test.each([1, 51, 101, 151])(
	"a room in any of 200 ways is whole, from %d on: all its openings are there or told of, and no wall has a gap or a lap",
	(first) => {
		const faults: string[] = [];
		for (let seed = first; seed < first + 50; seed++)
			for (const fault of faultsOfRoom(any(seed), seed))
				if (fault) faults.push(`${seed}: ${fault}`);
		expect(faults).toEqual([]);
	},
);

test("the same values and seed make the same room, and there is nothing but the language in it", async () => {
	const alone = await aloneOf<{ plan: typeof plan; shell: typeof shell }>(
		"rooms",
	);
	const asked = any(7);
	const own = plan(asked, 3);
	expect(JSON.stringify(alone.plan(asked, 3))).toBe(JSON.stringify(own));
	const [a, b] = [shell(own), alone.shell(own)];
	expect(b.pieces.map(({ shape }) => Array.from(shape.position))).toEqual(
		a.pieces.map(({ shape }) => Array.from(shape.position)),
	);
});

test("a plan goes through a file and comes back as it was, and one that no room comes of is told of", () => {
	const own = plan({ ...usual, shape: "L", windows: 4 }, 1);
	const back = JSON.parse(JSON.stringify(own)) as RoomPlan;
	expect(shell(back).pieces.length).toBe(shell(own).pieces.length);
	const stop = (change: Partial<RoomPlan>) =>
		expect(() => shell({ ...own, ...change }));
	stop({ outline: own.outline.toReversed() }).toThrow("the wrong way");
	stop({ walls: own.walls.slice(1) }).toThrow("walls");
	stop({ high: 100 }).toThrow("how high a room is");
	stop({ lamps: [{ kind: "pendant", at: [40, 0], drop: 0.5 }] }).toThrow(
		"a lamp hangs outside",
	);
	expect(() => plan({ ...usual, wide: 40 }, 1)).toThrow("wide goes from");
	expect(() => plan({ ...usual, windows: 1.5 }, 1)).toThrow("whole number");
});

test("light goes round no corner: in the arm of an L it is dark behind the wall", () => {
	const own = plan(
		{ ...usual, shape: "L", wide: 8, deep: 7, windows: 0, doors: 0 },
		1,
	);
	const lamp: P = [-3, 1.5];
	const { data, size, from, step } = sightOf(
		own,
		lightsOf(own),
		[lamp].map(([x, z]): V => [x, 1.6, z]),
	);
	const at = ([x, z]: P, value: number) => {
		const [i, j] = [
			Math.round((x - from[0]) / step),
			Math.round((z - from[1]) / step),
		];
		const place = Math.floor(value / 4) * size[0] * size[1] + j * size[0] + i;
		return data[place * 4 + (value % 4)]! / 255;
	};
	const which = lightsOf(own).length;
	expect(at([-3, 0.5], which)).toBe(1);
	expect(at([3.5, 1.5], which)).toBe(1);
	expect(at([3.5, -3.2], which)).toBe(0);
	// What the walls throw back does get there, and is less than at the lamp.
	expect(at([3.5, -3.2], which + 2)).toBeGreaterThan(0.1);
	expect(at([-3, 0.5], which + 2)).toBeGreaterThan(at([3.5, -3.2], which + 2));
});

test("daylight comes in under a gate as far as that is up, and by none that is shut", () => {
	const asked = { ...usual, windows: 0, doors: 0, gates: 1, gateHigh: 2.4 };
	const by = (gateOpen: number, gate: Asked["gate"] = "shutter") =>
		lightsOf(plan({ ...asked, gate, gateOpen }, 1));
	// (The other is where one looks in.)
	expect(by(0).length).toBe(1);
	for (const kind of gates) {
		expect(by(0.5, kind).length).toBe(2);
		const [half, all] = [0.5, 1].map((open) =>
			Math.min(...by(open, kind).map(({ corners }) => corners[1][1])),
		) as [number, number];
		expect(half).toBeCloseTo(1.05, 2);
		expect(all).toBeCloseTo(2.1, 2);
	}
});

test("a gate gets narrower where no wall has room for it, and one whose panels have no room goes up less: that is told of", () => {
	const small = { ...usual, wide: 3, deep: 3, windows: 0, doors: 0, gates: 1 };
	const gateOf = (own: RoomPlan) =>
		own.walls.flatMap((it) => it.openings).find(({ is }) => is === "gate")!;
	const own = plan({ ...small, gateWide: 5 }, 1);
	expect(gateOf(own).wide).toBeCloseTo(2.6, 5);
	expect(own.told).toEqual([]);
	const high = { ...small, high: 5, gateHigh: 4, gateOpen: 1 };
	expect(plan(high, 1).told).toEqual([]);
	const [said] = plan({ ...high, gate: "sectional" }, 1).told;
	expect(said).toContain("a gate goes up by");
	const none = plan({ ...small, wide: 12, deep: 10, gates: 3, doors: 1 }, 1);
	expect(none.told).toEqual([]);
	expect(() =>
		shell({
			...own,
			walls: own.walls.map((wall) => ({
				...wall,
				openings: wall.openings.map((it) => ({ ...it, head: "arch" as const })),
			})),
		}),
	).toThrow("not flat above");
});

test("gates whose panels would meet under the ceiling do not: the later one rolls up, and that is told of", () => {
	const two = { ...usual, deep: 5.6, windows: 0, doors: 0, gates: 2 };
	const kinds = (asked: Asked) => {
		const own = plan(asked, 1);
		const all = own.walls.flatMap((it) => it.openings);
		return [
			own.told.length,
			...all.filter(({ is }) => is === "gate").map(({ kind }) => kind),
		];
	};
	expect(kinds({ ...two, gate: "sectional" })).toEqual([
		1,
		"sectional",
		"shutter",
	]);
	expect(kinds(two)).toEqual([0, "shutter", "shutter"]);
	const far = { ...two, wide: 12, deep: 10, gate: "sectional" as const };
	expect(kinds(far)).toEqual([0, "sectional", "sectional"]);
});

test("sheets under a roof lie across what bears them, whichever way it rises", () => {
	const steel = {
		stuff: "trim",
		each: 2.6,
		size: [0.17, 0.3],
		web: 0.012,
		over: { each: 0.9, size: [0.06, 0.1] },
	} as const;
	for (const [ceiling, along] of [
		["gable", 0],
		["shed", 2],
		["flat", 2],
	] as const) {
		const asked = { ...usual, ceiling, high: 3, beams: steel };
		const { pieces } = shell(plan(asked, 1));
		const { position, extra } = pieces.find(
			({ name }) => name === "ceiling",
		)!.shape;
		const on = extra.on!.data;
		for (let i = 0; i < position.length / 3; i++)
			expect(on[i * 3]).toBeCloseTo(position[i * 3 + along]!, 5);
	}
});

test("a gate that was put into a plan by hand is painted grey where the trim is of wood", () => {
	const own = planRoom({ style: "garage", trimStuff: "oak" });
	const bare = {
		...own,
		walls: own.walls.map((wall) => ({
			...wall,
			openings: wall.openings.map((it) => ({ ...it, stuff: undefined })),
		})),
	};
	const { pieces } = buildRoom(bare);
	const leaf = pieces.find(({ name }) => name === "gate-leaf");
	expect(leaf?.stuff).toBe("grey-body");
});

test("a window and a door of every kind can be made in every shape, at any size", () => {
	const wrong: string[] = [];
	for (const [name, thing] of Object.entries({ window, door })) {
		const { kind, wide, high } = thing.values;
		for (const one of kind.of)
			for (const head of heads)
				for (const w of [0, 0.25, 0.6, 1])
					for (const h of [0, 0.4, 1]) {
						const [a, b] = [wide, high].map(
							({ least, most }, i) => least + (most - least) * (i ? h : w),
						) as [number, number];
						const asked = { kind: one, head, wide: a, high: b };
						try {
							for (const it of (thing as typeof window)(asked as never).parts)
								if (!it.shape.position.every(Number.isFinite))
									wrong.push(`${name} ${JSON.stringify(asked)}: ${it.name}`);
						} catch (error) {
							wrong.push(`${name} ${JSON.stringify(asked)}: ${String(error)}`);
						}
					}
	}
	expect(wrong).toEqual([]);
});

test("one gets through a round door as through any other", () => {
	for (const kind of ["none", "panelled"] as const) {
		const own = plan({ ...usual, door: kind, doorHead: "round" }, 1);
		const [found] = own.walls.flatMap(({ openings }) =>
			openings.filter(({ is }) => is === "door"),
		);
		expect(found!.high).toBeGreaterThan(1.79);
	}
});

test("an opening is as wide where it is measured as where it is drawn, whatever it ends in", () => {
	for (const head of heads)
		for (const [wide, high] of [
			[1.2, 1.4],
			[0.9, 2.1],
			[1.6, 1.6],
			[2.4, 1],
		] as const)
			for (const low of [0, 0.8]) {
				const o: Shaped = { at: 0.3, wide, high, low, head };
				for (const less of [0, 0.05]) {
					const { across, low: under, high: over } = edges(o, less);
					for (const [x, y] of outlineOf(o, less)) {
						const [a, b] = across(y);
						const off = Math.min(Math.abs(a - x), Math.abs(b - x));
						const flat = Math.min(
							Math.abs(under(x) - y),
							Math.abs(over(x) - y),
						);
						expect([head, wide, high, Math.min(off, flat) < 2e-3]).toEqual([
							head,
							wide,
							high,
							true,
						]);
					}
				}
				const [out, within] = [outlineOf(o), outlineOf(o, 0.05)];
				expect(within.length).toBe(out.length);
				expect([
					...faultsOf(`${endOf(o)}`, framed(out, within, [0, 0.03], !low)),
				]).toEqual([]);
			}
});
