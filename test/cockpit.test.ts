/** The cockpit out of values, and the stage that it is: held against all that is drawn there. */
import { expect, test } from "bun:test";
import {
	type NosePlan,
	noseOf,
	outlineOf,
	overNose,
} from "../src/algorithms/cabins";
import type { Mesh } from "../src/algorithms/mesh";
import { randomOf } from "../src/algorithms/random";
import type { Piece } from "../src/algorithms/rooms/pieces";
import {
	cross,
	dot,
	length,
	sub,
	unit,
	type V,
} from "../src/algorithms/vector";
import { routeOf, walked } from "../src/play/ways";
import {
	buildCockpit,
	type Cockpit,
	cockpitAsked,
	cockpitStyles,
	cockpitValues,
} from "../src/rooms/cockpit";
import { cockpitFor } from "../src/stages/rooms/cockpit-plan";
import { body } from "./play.fixture";

type Asked = Record<string, string | number>;
/** Any cockpit at all: each value is anywhere that it may be, or at one of its ends. */
function any(seed: number): Asked {
	const chance = randomOf(seed, 9);
	return Object.fromEntries(
		Object.entries(cockpitValues).map(([name, own]) => {
			if ("of" in own)
				return [name, own.of[Math.floor(chance() * own.of.length)]!];
			const at = Math.min(1, Math.max(0, chance() * 1.6 - 0.3));
			return [name, own.least + (own.most - own.least) * at];
		}),
	);
}
const SEEDS = Array.from({ length: 24 }, (_, i) => i);

const cornerOf = (list: Mesh["position"], i: number): V => [
	list[i * 3]!,
	list[i * 3 + 1]!,
	list[i * 3 + 2]!,
];
/** What is wrong with a shape in itself: a corner that is nowhere, or a face that goes round the other way than it looks. */
function* faultsOf({ name, shape }: Piece<string>) {
	const { position, normal, index, extra } = shape;
	if (!index.length) yield `${name}: there is nothing of it`;
	if (![...position, ...normal].every(Number.isFinite))
		yield `${name}: a corner is nowhere`;
	if (extra.on?.data.length !== position.length)
		yield `${name}: not all of it lies on its stuff`;
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => index[i + k]!) as [
			number,
			number,
			number,
		];
		const [p, q, r] = [a, b, c].map((k) => cornerOf(position, k)) as [V, V, V];
		const way = cross(sub(q, p), sub(r, p));
		if (length(way) < 1e-7) continue;
		if ([a, b, c].every((k) => dot(unit(way), cornerOf(normal, k)) <= 0)) {
			yield `${name}: a face of it is inside out`;
			return;
		}
	}
}

test("a cockpit of any values has no faults in it, and its lamps are under its ceiling", () => {
	for (const seed of SEEDS) {
		const asked = any(seed);
		const { pieces, lamps, over } = buildCockpit(asked);
		expect([asked, pieces.flatMap((it) => [...faultsOf(it)])]).toEqual([
			asked,
			[],
		]);
		expect(lamps.length).toBeLessThanOrEqual(8);
		for (const { at } of lamps)
			expect(over([at[0], at[2]])).toBeGreaterThan(at[1]);
		const corners = pieces.reduce(
			(sum, { shape }) => sum + shape.position.length / 3,
			0,
		);
		expect(corners).toBeLessThan(40_000);
	}
});

test("a style is only what is usual: what is asked for stands, and what is not to be had is told", () => {
	for (const [style, usual] of Object.entries(cockpitStyles))
		expect(cockpitAsked({ style })).toMatchObject(usual);
	expect(cockpitAsked({ style: "classic", panel: "screens" }).panel).toBe(
		"screens",
	);
	expect(() => cockpitAsked({ wide: 9 })).toThrow();
	// (A work that asks for too much still has its stage.)
	expect(cockpitFor({ wide: 9, lining: "gold", more: 1 }).built.own).toEqual(
		cockpitAsked({ wide: 3.8 }),
	);
	expect(cockpitFor({})).toBe(cockpitFor({ style: "jet" }));
});

const nose = (more: Partial<NosePlan> = {}): NosePlan => ({
	rings: [
		{
			high: 0,
			half: [
				[1.4, -2],
				[1.4, 0.3],
				[0.7, 1.7],
				[0, 1.9],
			],
		},
		{
			high: 0.9,
			half: [
				[1.6, -2],
				[1.6, 0.3],
				[0.8, 1.8],
				[0, 2],
			],
		},
		{
			high: 1.8,
			half: [
				[1.4, -2],
				[1.4, 0.2],
				[0.6, 1.3],
				[0, 1.5],
			],
		},
		{
			high: 2.2,
			half: [
				[0.8, -2],
				[0.8, 0],
				[0.4, 0.6],
				[0, 0.8],
			],
		},
	],
	bands: [{ stuff: "a" }, { stuff: "a" }, { stuff: "a" }],
	windows: { rim: 0.05, round: 0.06, deep: 0.05, frame: "b" },
	door: { at: -0.1, wide: 0.7, high: 1.8, open: 0, stuff: "c" },
	floor: "d",
	ceiling: "e",
	round: { stuff: "f", from: 1 },
	...more,
});
type Face = { corners: [V, V, V]; look: V; off: number };
const facesOf = (pieces: readonly Piece<string>[]) =>
	pieces.flatMap(({ shape }) =>
		Array.from({ length: shape.index.length / 3 }, (_, i): Face => {
			const corners = [0, 1, 2].map((k) =>
				cornerOf(shape.position, shape.index[i * 3 + k]!),
			) as [V, V, V];
			const [a, b, c] = corners;
			const look = cross(sub(b, a), sub(c, a));
			return { corners, look, off: dot(look, a) };
		}),
	);
/** Whether one sees the face of something that way, its back, or nothing at all. (From outside no back is drawn.) */
function seen(faces: readonly Face[], eye: V, way: V, outside = false) {
	let [far, found] = [Infinity, "nothing"];
	for (const { corners, look, off } of faces) {
		const turned = dot(look, way);
		if (Math.abs(turned) < 1e-12 || (outside && turned > 0)) continue;
		const at = (off - dot(look, eye)) / turned;
		if (at < 1e-6 || at >= far) continue;
		const hit: V = [
			eye[0] + way[0] * at,
			eye[1] + way[1] * at,
			eye[2] + way[2] * at,
		];
		const within = (p: V, q: V) =>
			dot(cross(sub(q, p), sub(hit, p)), look) >= -1e-9 * length(look);
		const [a, b, c] = corners;
		if (within(a, b) && within(b, c) && within(c, a))
			[far, found] = [at, turned > 0 ? "back" : "face"];
	}
	return found;
}
test("within a nose one sees no gap and no wall from behind, with its door open too, but for the windows", () => {
	const chance = randomOf(3, 11);
	const ways = Array.from({ length: 260 }, () => ({
		eye: [
			chance() * 1.8 - 0.9,
			0.3 + 1.4 * chance(),
			chance() * 2.6 - 1.8,
		] as V,
		way: unit([chance() - 0.5, chance() - 0.5, chance() - 0.5]),
	}));
	for (const open of [0, 0.5, 1]) {
		const faces = facesOf(noseOf(nose({ door: { ...nose().door, open } })));
		expect(
			ways.filter(({ eye, way }) => seen(faces, eye, way) !== "face"),
		).toEqual([]);
	}
	const glazed = facesOf(
		noseOf(
			nose({
				bands: [{ stuff: "a" }, { stuff: "a", glazed: [1, 2] }, { stuff: "a" }],
			}),
		),
	);
	const out = ways.filter(
		({ eye, way }) => seen(glazed, eye, way) === "nothing",
	);
	expect(out.length).toBeGreaterThan(5);
	// (All that one sees through them is ahead or aside.)
	for (const { way } of out) expect(way[2]).toBeGreaterThan(-0.75);
});

test("whoever looks in from before it sees a dark face over its ceiling, and no sky", () => {
	const faces = facesOf(noseOf(nose()));
	const eye: V = [0, 1.6, 3.4];
	const open: V[] = [];
	for (let x = -1.8; x <= 1.8; x += 0.15)
		for (let y = 1.9; y < 4; y += 0.07)
			if (seen(faces, eye, unit(sub([x, y, 1], eye)), true) !== "face")
				open.push([x, y, 1]);
	expect(open).toEqual([]);
});

test("a nose tells of what it cannot be built from, and how high it is over any place", () => {
	const { rings } = nose();
	expect(() => noseOf(nose({ bands: [{ stuff: "a" }] }))).toThrow(RangeError);
	expect(() => noseOf(nose({ rings: rings.toReversed() }))).toThrow(RangeError);
	expect(() =>
		noseOf(
			nose({ bands: rings.slice(1).map(() => ({ stuff: "a", glazed: [3] })) }),
		),
	).toThrow(RangeError);
	expect(overNose({ rings }, [0, -1])).toBe(2.2);
	expect(overNose({ rings }, [1.4, -1])).toBeCloseTo(1.8, 5);
	expect(overNose({ rings }, [1.1, -1])).toBeCloseTo(2, 5);
	// (Where its ceiling does not go as far, it closes over the middle on the way down to its windows.)
	expect(overNose({ rings }, [0, 1.2])).toBeCloseTo(1.8 + 0.4 * (3 / 7), 5);
	expect(overNose({ rings }, [0, 9])).toBe(0.9);
	expect(outlineOf(rings[1]!)).toHaveLength(7);
});

type At = readonly [number, number];
/** How far it is from there to the nearest wall where that meets the floor, or thing that stands there. */
function clear(
	{ pieces, footings }: Cockpit,
	seats: readonly At[],
	[x, z]: At,
) {
	const { position } = pieces.find(({ role }) => role === "floor")!.shape;
	const corners = Array.from({ length: position.length / 3 }, (_, i) =>
		cornerOf(position, i),
	);
	/** (Where it goes in towards its front there are consoles all along it.) */
	const half = Math.max(...corners.map(([x]) => x));
	const back = Math.min(...corners.map(([, , z]) => z));
	const walls = [half - Math.abs(x), z - back];
	const boxes = [
		...footings.map(({ at, half }) => [at, half] as const),
		...seats.map((at) => [at, [0.24, 0.24]] as const),
	];
	return Math.min(
		...walls,
		...boxes.map(([at, half]) =>
			Math.hypot(
				Math.max(0, Math.abs(x - at[0]) - half[0]!),
				Math.max(0, Math.abs(z - at[1]) - half[1]!),
			),
		),
	);
}
test("nobody walks through a seat, a console or a wall, however wide it is", () => {
	const found: string[] = [];
	for (const wide of [3, 3.3, 3.8]) {
		const { built, stage } = cockpitFor({ wide });
		const seats = Object.values(stage.fixtures!).map(({ at }) => at!);
		const names = Object.keys(stage.marks);
		for (const from of names)
			for (const to of names) {
				const line =
					from === to
						? [stage.marks[from]!]
						: walked(routeOf(stage, from, to)!.line, 0, 0, 0, body);
				const least = Math.min(
					...line.map(({ at }) => clear(built, seats, at)),
				);
				// (Between a seat and the console there are 40 cm: whoever sits down there goes sideways.)
				if (least < 0.165) found.push(`${wide}: ${from} ${to} ${least}`);
			}
	}
	expect(found).toEqual([]);
});

test("what is put down high lies on something at just that height", () => {
	for (const wide of [3, 3.3, 3.8]) {
		const { built, stage } = cockpitFor({ wide });
		const spots = [
			...Object.values(stage.marks).flatMap(({ spot, high }) =>
				high ? [[spot, high] as const] : [],
			),
			...Object.values(stage.places!).map(
				({ at, high }) => [at, high!] as const,
			),
		];
		expect(spots).toHaveLength(4);
		for (const [[x, z], high] of spots)
			expect(
				built.tops.some(
					([low, top]) =>
						top[1] === high &&
						x > low[0] + 0.08 &&
						x < top[0] - 0.08 &&
						z > low[2] + 0.08 &&
						z < top[2] - 0.08,
				),
			).toBe(true);
	}
});
