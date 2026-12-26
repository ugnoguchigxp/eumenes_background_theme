import { expect, test } from "bun:test";
import {
	halfAt,
	openOn,
	overAt,
	type ShellPlan,
	shellOf,
} from "../src/algorithms/cabins";
import type { Mesh } from "../src/algorithms/mesh";
import { randomOf } from "../src/algorithms/random";
import {
	cross,
	dot,
	length,
	sub,
	unit,
	type V,
} from "../src/algorithms/vector";
import { lightsOf } from "../src/algorithms/rooms";
import {
	buildCabin,
	type Cabin,
	type CabinPlan,
	cabinStyles,
	cabinValues,
	cabinValuesIn,
	type Item,
	planCabin,
	type Vehicle,
	vehicles,
	viewNames,
	viewsOf,
} from "../src/rooms/cabins";
import { rowseat } from "../src/things/rowseat";
import { aloneOf } from "./alone";

type Asked = Record<string, string | number>;
/** Any vehicle's inside at all: each value is anywhere that it may be. */
function any(vehicle: Vehicle, seed: number): Asked {
	const chance = randomOf(seed, 9);
	return Object.fromEntries(
		Object.entries(cabinValues[vehicle]).map(([name, own]) => {
			if ("of" in own)
				return [name, own.of[Math.floor(chance() * own.of.length)]!];
			const at = own.least + (own.most - own.least) * chance();
			return [name, "whole" in own && own.whole ? Math.round(at) : at];
		}),
	);
}
const every = vehicles.flatMap((vehicle) =>
	Object.keys(cabinStyles[vehicle]).map((style) => [vehicle, style] as const),
);
type Stood = Extract<Item, { asked: unknown }>;
const of = ({ items }: CabinPlan, is: Stood["is"]) =>
	items.filter((it): it is Stood => it.is === is);

const cornersOf = ({ position, index }: Mesh, i: number) =>
	[0, 1, 2].map((k) => {
		const at = index[i + k]! * 3;
		return [position[at]!, position[at + 1]!, position[at + 2]!] as V;
	}) as [V, V, V];
/** What is wrong with a shape in itself. */
function* faultsOf(name: string, { position, normal, index, extra }: Mesh) {
	if (!position.length) yield `${name}: there is nothing of it`;
	if (!position.every(Number.isFinite)) yield `${name}: a corner is nowhere`;
	if (extra.on?.data.length !== position.length)
		yield `${name}: not all of it lies on its stuff`;
	for (let i = 0; i < normal.length; i += 3)
		if (
			Math.abs(Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) - 1) >
			2e-3
		) {
			yield `${name}: it looks nowhere`;
			break;
		}
	if (index.some((i) => i * 3 >= position.length))
		yield `${name}: a face has a corner that is not there`;
}

/** Whether no face of a shape looks backwards from the way that it goes round. (Folds may be steep.) */
function goesRound({ position, normal, index }: Mesh) {
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = cornersOf({ position, index } as Mesh, i);
		const way = cross(sub(b, a), sub(c, a));
		if (length(way) < 1e-6) continue;
		for (const k of [0, 1, 2]) {
			const at = index[i + k]! * 3;
			const look: V = [normal[at]!, normal[at + 1]!, normal[at + 2]!];
			if (dot(unit(way), look) <= 0) return false;
		}
	}
	return true;
}

type Face = { corners: [V, V, V]; look: V; off: number; clear: boolean };
/** The shell's faces, of which those of a wall are seen from one side alone. */
const facesOf = (shell: ShellPlan) =>
	shellOf(shell).flatMap(({ shape, role }) =>
		Array.from({ length: shape.index.length / 3 }, (_, i): Face => {
			const corners = cornersOf(shape, i * 3);
			const [a, b, c] = corners;
			const look = cross(sub(b, a), sub(c, a));
			return { corners, look, off: dot(look, a), clear: role === "clear" };
		}),
	);
/** What one sees that way first: how far it is, and whether it is its face or its back. */
function seen(faces: readonly Face[], eye: V, way: V) {
	let found: { far: number; back: boolean } | undefined;
	for (const { corners, look, off, clear } of faces) {
		const turned = dot(look, way);
		if (Math.abs(turned) < 1e-12) continue;
		const far = (off - dot(look, eye)) / turned;
		if (far < 1e-6 || (found && far >= found.far)) continue;
		const [a, b, c] = corners;
		const at: V = [
			eye[0] + way[0] * far,
			eye[1] + way[1] * far,
			eye[2] + way[2] * far,
		];
		const within = (p: V, q: V) =>
			dot(cross(sub(q, p), sub(at, p)), look) >= -1e-9 * length(look);
		if (within(a, b) && within(b, c) && within(c, a))
			found = { far, back: !clear && turned > 0 };
	}
	return found;
}
/** From its aisles one sees no gap in its shell and no wall from behind, but for open doors. */
function* gapsIn({ shell, aisles }: CabinPlan, seed: number) {
	const chance = randomOf(seed, 11);
	const faces = facesOf(shell);
	for (let i = 0; i < 40; i++) {
		const eye: V = [
			aisles[i % aisles.length]!,
			0.3 + 1.4 * chance(),
			(chance() - 0.5) * (shell.long - 0.4),
		];
		const way = unit([chance() - 0.5, chance() - 0.5, chance() - 0.5]);
		const hit = seen(faces, eye, way);
		if (hit && !hit.back) continue;
		const s = way[0] > 0 ? 1 : -1;
		/** Where that way leaves the vehicle by its side, for some of its thickness. */
		const open = shell.doors.some((door) => {
			const wide = openOn(door, s) ?? 0;
			if (wide <= 0) return false;
			const half = halfAt(shell.section, 1);
			return [half, half + 0.12].some((x) => {
				const far = (s * x - eye[0]) / way[0];
				const [y, z] = [eye[1] + way[1] * far, eye[2] + way[2] * far];
				return (
					Math.abs(z - door.at) < door.wide / 2 + 0.01 &&
					y > -0.02 &&
					y < door.high + 0.02
				);
			});
		});
		if (!open)
			yield `${hit ? "the back of a wall" : "a gap"} from ${eye.map((v) => v.toFixed(2)).join()} towards ${way.map((v) => v.toFixed(2)).join()}`;
	}
}

/** What a function says, reckoned but once for each millimetre. */
function byMillimetre(of: (at: number) => number) {
	const known: number[] = [];
	return (at: number) => {
		const i = Math.round(at * 1000);
		return (known[i] ??= of(i / 1000));
	};
}

/** How far seats in rows go to their front and their back, up to one's knees and over them: a back may lean over knees. */
const reaches = new Map<string, readonly { back: number; front: number }[]>();
function reachOf(asked: Stood["asked"]) {
	const key = JSON.stringify(asked);
	const known = reaches.get(key);
	if (known) return known;
	const all = [0, 1].map(() => ({ back: Infinity, front: -Infinity }));
	for (const { shape } of rowseat(asked as Parameters<typeof rowseat>[0]).parts)
		for (let i = 0; i < shape.position.length; i += 3) {
			const own = all[Number(shape.position[i + 1]! > 0.62)]!;
			own.back = Math.min(own.back, shape.position[i + 2]!);
			own.front = Math.max(own.front, shape.position[i + 2]!);
		}
	reaches.set(key, all);
	return all;
}
/** No row gets into the next. */
function* rowsIn(plan: CabinPlan) {
	const rows = of(plan, "rowseat").map(({ asked, at, turn }) => ({
		x: at[0],
		wide: +asked.across! * +asked.each!,
		parts: reachOf(asked).map(({ back, front }) =>
			Math.cos(turn) > 0
				? [at[2] + back, at[2] + front]
				: [at[2] - front, at[2] - back],
		),
	}));
	for (const [i, a] of rows.entries())
		for (const b of rows.slice(i + 1)) {
			if (Math.abs(a.x - b.x) > (a.wide + b.wide) / 2) continue;
			for (const [k, [from, to]] of a.parts.entries()) {
				const [start, end] = b.parts[k]!;
				const both = Math.min(to!, end!) - Math.max(from!, start!);
				if (both > 0.012)
					yield `rows are ${both.toFixed(3)} m in one another ${k ? "over" : "under"} the knees`;
			}
		}
}

/** Nothing that a wagon carries is in its shelves, their feet, or what stands out of its walls. */
function* goodsIn(plan: CabinPlan) {
	type Box = readonly [low: V, high: V];
	const boxOf = (it: Item): Box | undefined => {
		if (it.is === "board") return [it.low, it.high];
		if (it.is === "pole") {
			const [a, b, half] = [it.from, it.to, it.thick / 2];
			if (a[0] !== b[0] || a[2] !== b[2]) return;
			return [
				[a[0] - half, a[1], a[2] - half],
				[a[0] + half, b[1], a[2] + half],
			];
		}
		if (it.is !== "crate" && it.is !== "barrel") return;
		const { wide, high, deep = wide } = it.asked as Record<string, number>;
		const [x, y, z] = it.at;
		return [
			[x - deep! / 2, y, z - wide! / 2],
			[x + deep! / 2, y + high!, z + wide! / 2],
		];
	};
	const isGoods = (it: Item) => it.is === "crate" || it.is === "barrel";
	const goods = plan.items.filter(isGoods);
	const fixed = plan.items.filter((it) => !isGoods(it));
	for (const it of goods)
		for (const own of fixed) {
			const [a, b] = [boxOf(it)!, boxOf(own)];
			if (!b) continue;
			const both = Math.min(
				...[0, 1, 2].map(
					(k) => Math.min(a[1][k]!, b[1][k]!) - Math.max(a[0][k]!, b[0][k]!),
				),
			);
			if (both > 2e-3)
				yield `a ${it.is} is ${both.toFixed(3)} m in a ${own.is} at ${a[0].map((v) => v.toFixed(2)).join()}`;
		}
}

/** All that is wrong with a vehicle's inside. */
function* faultsOfCabin(cabin: Cabin) {
	const { shell, items, aisles, light } = cabin.cabin;
	const { section, long, doors } = shell;
	for (const { name, shape } of cabin.pieces) {
		yield* faultsOf(name, shape);
		// (Things have a test of their own: ./things.test.ts.)
		if (
			!/^(rowseat|podseat|carbench|strap|luggagerack|crate|barrel|lamp)-/.test(
				name,
			)
		)
			if (!goesRound(shape))
				yield `${name}: a face looks another way than it goes round`;
	}
	for (const it of items)
		if (it.is === "board" && it.low.some((v, k) => v >= it.high[k]!))
			yield `a board of ${it.stuff} is turned inside out`;
	/** All that stands in it is within its walls. (What is fixed to them goes a little into them.) */
	const own = shellOf(shell).length;
	const [halves, overs] = [
		byMillimetre((y) => halfAt(section, y)),
		byMillimetre((x) => overAt(section, x)),
	];
	const out = new Set<string>();
	for (const { name, shape, role } of cabin.pieces.slice(own)) {
		if (role !== "solid") continue;
		const { position } = shape;
		for (let i = 0; i < position.length; i += 3) {
			const [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!];
			if (
				y < -2e-3 ||
				Math.abs(z) > long / 2 + 2e-3 ||
				y > overs(Math.max(0, Math.abs(x) - 0.03)) + 0.02 ||
				Math.abs(x) > halves(Math.max(0, y - 0.02)) + 0.03
			)
				out.add(
					`${name} goes out of it at ${[x, y, z].map((v) => v.toFixed(3)).join()}`,
				);
			if (out.size > 2) break;
		}
	}
	yield* out;
	const { footings, seats } = cabin;
	for (const [i, a] of footings.entries())
		for (const b of footings.slice(i + 1)) {
			if (a.is === "rowseat" && b.is === "rowseat") continue;
			const [dx, dz] = [0, 1].map(
				(k) => a.half[k]! + b.half[k]! - Math.abs(a.at[k]! - b.at[k]!),
			) as [number, number];
			if (Math.min(dx, dz) > 0.012)
				yield `two things are ${Math.min(dx, dz).toFixed(3)} m in one another at ${a.at.map((v) => v.toFixed(2)).join()}`;
		}
	yield* rowsIn(cabin.cabin);
	for (const { at, half } of footings) {
		for (const x of aisles)
			if (Math.abs(at[0] - x) < half[0] + 0.19)
				yield `something stands in the aisle at ${at.map((v) => v.toFixed(2)).join()}`;
		for (const door of doors)
			if (Math.abs(at[1] - door.at) < half[1] + door.wide / 2 - 0.01)
				yield `something stands before a door at ${at.map((v) => v.toFixed(2)).join()}`;
	}
	for (const { at } of seats)
		if (at[1] < 0.3 || at[1] > 0.6) yield `one sits ${at[1]} m high`;
	/** Nobody who walks in it hits their head. (Straps hang beside the aisle, fans high over it.) */
	for (const it of items)
		if ((it.is === "board" || it.is === "fan") && "low" in it && it.low[1] > 1)
			for (const x of aisles)
				if (it.low[0] < x + 0.15 && it.high[0] > x - 0.15 && it.low[1] < 1.62)
					yield `a ${it.stuff} is in the way at ${it.low[1].toFixed(2)}`;
	const { hanging } = shell;
	const hangs = Math.max(0, ...(hanging?.bands ?? []).map(({ to }) => to[0]));
	for (const x of aisles) {
		const near = Math.max(0, Math.abs(x) - 0.12);
		if (overAt(section, Math.abs(x) + 0.12) < 1.8)
			yield `the ceiling is low over the aisle at ${x.toFixed(2)}`;
		if (near < hangs) yield `lockers hang over the aisle at ${x.toFixed(2)}`;
	}
	/** Doors slide open within its length. */
	for (const { name, shape } of cabin.pieces)
		if (
			name === "door-leaves" &&
			shape.position.some(
				(v, i) => i % 3 === 2 && Math.abs(v) > long / 2 + 0.02,
			)
		)
			yield "a door slides out past its end";
	yield* goodsIn(cabin.cabin);
	if (light.at.length > 8) yield "it has more lamps than can be reckoned with";
	const daylight = lightsOf(cabin.plan);
	if (daylight.length > 8) yield "more daylight comes in than can be reckoned";
}

test.each(every)("%s %s is whole", (vehicle, style) => {
	const plan = planCabin(vehicle, { style }, 3);
	expect(plan.told).toEqual([]);
	expect([...faultsOfCabin(buildCabin(plan)), ...gapsIn(plan, 1)]).toEqual([]);
});

// (In parts, for none to take long.)
test.each(
	vehicles.flatMap((vehicle) =>
		[1, 21, 41, 61].map((from) => [vehicle, from] as const),
	),
)(
	"a %s of any values is whole, from %d on: there is room for all that stands in it, and one gets along it",
	(vehicle, from) => {
		const faults: string[] = [];
		for (let seed = from; seed < from + 20; seed++) {
			const asked = any(vehicle, seed);
			const plan = planCabin(vehicle, asked, seed);
			for (const fault of [
				...faultsOfCabin(buildCabin(plan)),
				...gapsIn(plan, seed),
			])
				faults.push(`${seed}: ${fault}`);
		}
		expect(faults.slice(0, 12)).toEqual([]);
	},
	30_000,
);

test("the classes of an aeroplane differ in their seats: rows, seats with walls round them, and rooms with doors", () => {
	const [economy, business, first] = (
		["economy", "business", "first"] as const
	).map((style) => buildCabin(planCabin("plane", { style })));
	expect(of(economy!.cabin, "rowseat").length).toBeGreaterThan(0);
	expect(of(economy!.cabin, "podseat")).toEqual([]);
	for (const { cabin } of [business!, first!]) {
		expect(of(cabin, "rowseat")).toEqual([]);
		expect(of(cabin, "podseat").length).toBeGreaterThan(0);
	}
	const one = (cabin: Cabin) => of(cabin.cabin, "podseat")[0]!.asked;
	expect(one(business!).door).toBe("none");
	expect(one(first!).door).not.toBe("none");
	expect(+one(first!).wall!).toBeGreaterThan(+one(business!).wall! + 0.2);
	/** Square metres of the floor for each who sits there. */
	const room = ({ cabin: { shell }, seats }: Cabin) =>
		(shell.long * 2 * halfAt(shell.section, 1)) / seats.length;
	expect(room(business!)).toBeGreaterThan(2 * room(economy!));
	expect(room(first!)).toBeGreaterThan(1.3 * room(business!));
	// From a seat with walls round it one gets out into an aisle.
	for (const { cabin } of [business!, first!])
		for (const { at, asked } of of(cabin, "podseat")) {
			const s = asked.side === "left" ? -1 : 1;
			const out = at[0] + s * (+asked.wide! / 2);
			expect(
				Math.min(...cabin.aisles.map((x) => Math.abs(x - out))),
			).toBeLessThan(0.45);
		}
});

test("one sits otherwise in each kind of train", () => {
	const seats = (asked: Asked) => {
		const plan = planCabin("coach", asked);
		const turned = (it: { turn: number }) =>
			Math.abs(Math.sin(it.turn)) > 0.5 ? "along" : "across";
		const benches = new Set(of(plan, "carbench").map(turned));
		return [
			...[...benches].toSorted(),
			...(of(plan, "rowseat").length ? ["rows"] : []),
		].join(" ");
	};
	expect(seats({ style: "commuter" })).toBe("along");
	expect(seats({ style: "suburban" })).toBe("across along");
	expect(seats({ style: "local" })).toBe("across");
	for (const style of ["express", "bullet", "green"])
		expect(seats({ style })).toBe("rows");
	expect(seats({ seats: "none" })).toBe("");
	const across = (style: string) =>
		of(planCabin("coach", { style }), "rowseat")
			.slice(0, 2)
			.map(({ asked }) => asked.across);
	expect(across("bullet")).toEqual([2, 3]);
	expect(across("green")).toEqual([2, 2]);
});

test("straps hang where they are asked for, as high as that, and as close", () => {
	const hung = (asked: Asked) =>
		of(planCabin("coach", asked), "strap").map(({ asked, at: [, y, z] }) => ({
			asked,
			y,
			z,
		}));
	expect(hung({ straps: "none" })).toEqual([]);
	const { doors } = planCabin("coach").shell;
	const byDoor = (z: number) =>
		doors.some(({ at, wide }) => Math.abs(z - at) < wide / 2);
	expect(hung({ straps: "doors" }).map(({ z }) => byDoor(z))).toEqual(
		Array.from({ length: 6 }, () => true),
	);
	const bySeats = hung({ straps: "seats" });
	expect(bySeats.length).toBeGreaterThan(4);
	expect(bySeats.some(({ z }) => byDoor(z))).toBe(false);
	expect(hung({ straps: "all" }).length).toBe(6 + bySeats.length);
	for (const strapLow of [1.55, 1.8])
		for (const { y } of hung({ strapLow })) expect(y).toBeCloseTo(strapLow, 2);
	const many = (strapEach: number) =>
		hung({ strapEach }).reduce((sum, { asked }) => sum + +asked.many!, 0);
	expect(many(0.3)).toBeGreaterThan(1.7 * many(0.6));
	for (const { asked } of hung({ long: 20, doors: 0, strapEach: 0.2 }))
		expect(+asked.wide! / +asked.many!).toBeCloseTo(0.2, 1);
	expect(
		new Set(
			hung({ ring: "round", ringStuff: "oak" }).map((it) => it.asked.ring),
		),
	).toEqual(new Set(["round"]));
	// And so do poles, racks, fans and what hangs from the ceiling.
	const bare = planCabin("coach", {
		straps: "none",
		poles: "none",
		racks: "none",
		adverts: "no",
		screens: "no",
		lights: "cove",
	});
	expect(new Set(bare.items.map(({ is }) => is))).toEqual(
		new Set(["carbench"]),
	);
	const { items } = planCabin("coach", { fans: 2 });
	expect(items.filter(({ is }) => is === "fan").length).toBe(2);
});

test("a wagon carries what it is loaded with, and no more on top than bears it", () => {
	const load = (asked: Asked) => planCabin("wagon", asked, 5);
	expect(of(load({ load: "none" }), "crate")).toEqual([]);
	expect(of(load({ load: "barrels" }), "crate")).toEqual([]);
	expect(of(load({ load: "barrels" }), "barrel").length).toBeGreaterThan(3);
	expect(of(load({ fill: 1 }), "crate").length).toBeGreaterThan(
		of(load({ fill: 0.2 }), "crate").length,
	);
	const crates = of(load({ load: "crates", fill: 1 }), "crate");
	const upper = crates.filter(({ at }) => at[1] > 0.01);
	expect(upper.length).toBeGreaterThan(3);
	for (const { at, asked } of upper) {
		const under = crates.find(
			(it) =>
				Math.abs(it.at[1] + +it.asked.high! - at[1]) < 1e-6 &&
				Math.abs(it.at[2] - at[2]) < 0.4 &&
				Math.sign(it.at[0]) === Math.sign(at[0]) &&
				+it.asked.wide! >= +asked.wide!,
		);
		expect(under).toBeDefined();
	}
});

test("shelves carry what the wagon is loaded with, under any roof", () => {
	const kinds = (load: string) => {
		const plan = planCabin("wagon", { load, shelves: "yes", fill: 1 }, 5);
		expect([...faultsOfCabin(buildCabin(plan))]).toEqual([]);
		return [...of(plan, "crate"), ...of(plan, "barrel")]
			.map(
				({ is, asked, at }) => `${asked.kind ?? is}${at[1] > 0.7 ? " up" : ""}`,
			)
			.filter((it, i, all) => all.indexOf(it) === i)
			.toSorted();
	};
	expect(kinds("crates")).toEqual(["boards", "boards up", "slats", "slats up"]);
	expect(kinds("barrels")).toEqual(["barrel", "barrel up"]);
	expect(kinds("cartons")).toEqual([
		"carton",
		"carton up",
		"plastic",
		"plastic up",
	]);
	for (const more of [
		{ ribs: 1 },
		{ ribs: 0, rails: 3 },
		{ ribs: 0, rails: 0 },
	])
		for (const high of [1.95, 3.1]) {
			const plan = planCabin("wagon", {
				style: "parcels",
				fill: 1,
				high,
				...more,
			});
			expect([...faultsOfCabin(buildCabin(plan))]).toEqual([]);
		}
});

test("as many sit there with a quilt as without, and a narrow plane has no lockers over an aisle", () => {
	const seats = (asked: Asked) =>
		buildCabin(planCabin("plane", asked)).seats.length;
	for (const style of ["business", "first"])
		expect(seats({ style, bedding: "quilt" })).toBe(seats({ style }));
	for (const layout of ["3-3-3", "3-4-3", "2-4-2", "2-2-2"])
		for (let wide = 3.4; wide < 5.6; wide += 0.3) {
			const plan = planCabin("plane", { layout, wide, rows: 1 });
			expect([...faultsOfCabin(buildCabin(plan))]).toEqual([]);
			if (!plan.shell.hanging && plan.aisles.length > 1)
				expect(plan.told.join()).toContain("no room for lockers");
		}
});

test("a coach has windows wherever there is room for one, however wide they are asked for", () => {
	for (const seats of ["rows", "long", "box"])
		for (const [doors, long] of [
			[0, 11],
			[2, 14],
			[3, 11],
		] as const) {
			const { shell } = planCabin("coach", {
				seats,
				doors,
				long,
				windowWide: 2.4,
			});
			expect(shell.windows.at.length).toBeGreaterThan(doors);
			expect(shell.windows.wide).toBeGreaterThan(0.42);
		}
});

test("a plan changed by hand is refused where it cannot be built", () => {
	const plan = planCabin("coach");
	const [first, ...rest] = plan.items as Stood[];
	const stop = (items: readonly unknown[], light = plan.light) =>
		expect(() => buildCabin({ ...plan, items: items as Item[], light }));
	stop([{ ...first, at: [0, Number.NaN, 0] }, ...rest]).toThrow(RangeError);
	stop([{ ...first, turn: null }, ...rest]).toThrow(RangeError);
	stop([{ ...first, is: "sofa" }, ...rest]).toThrow("no sofa stands");
	stop([
		{ is: "board", stuff: "alu", low: [0, 1, 0], high: [1, 0, 1] },
	]).toThrow("its low is not below its high");
	stop(plan.items, {
		...plan.light,
		at: Array.from({ length: 12 }, () => [0, 2, 0] as const),
	}).toThrow("12 lights");
});

test("what has no room is told of, and what is no value of it is refused", () => {
	expect(
		planCabin("plane", { wide: 2.8, layout: "3-4-3" }).told.join(),
	).toContain("3-4-3 seats have no room side by side");
	expect(planCabin("coach", { long: 5, doors: 5 }).told.join()).toContain(
		"there is room for",
	);
	expect(planCabin("wagon", { long: 4, doorWide: 3 }).told.join()).toContain(
		"the wagon is short",
	);
	const boxes = (asked: Asked) =>
		planCabin("coach", { seats: "box", pitch: 1.6, ...asked }).told.join();
	expect(boxes({ long: 8, doors: 3 })).toContain("no room between the doors");
	expect(boxes({ long: 14, doors: 0 })).not.toContain("boxes");
	expect(
		planCabin("coach", { style: "suburban", pitch: 0.78 }).told.join(),
	).toContain("1.54 long at the least");
	expect(() => planCabin("plane", { rows: 40 })).toThrow(RangeError);
	expect(() => planCabin("coach", { ring: "square" })).toThrow(RangeError);
	expect(() => planCabin("coach", { cargo: "yes" })).toThrow(RangeError);
	expect(() => planCabin("ship" as Vehicle)).toThrow("there is no ship");
});

test("a plan is plain data: the same values and seed make the same, and it goes through a file", () => {
	for (const [vehicle, style] of every) {
		const plan = planCabin(vehicle, { style }, 4);
		expect(planCabin(vehicle, { style }, 4)).toEqual(plan);
		const back = JSON.parse(JSON.stringify(plan)) as CabinPlan;
		expect(back).toEqual(plan);
		const shapes = (it: CabinPlan) =>
			buildCabin(it).pieces.map(({ name, shape }) => [
				name,
				Bun.hash(new Uint8Array(shape.position.buffer)),
			]);
		expect(shapes(back)).toEqual(shapes(plan));
	}
	expect(planCabin("wagon", {}, 1).items).not.toEqual(
		planCabin("wagon", {}, 2).items,
	);
});

test("a shell needs nothing but the language, and tells of what no vehicle can be built from", async () => {
	const { shell } = planCabin("coach");
	const alone = await aloneOf<{ shellOf: typeof shellOf }>("cabins");
	expect(
		alone.shellOf(shell).map(({ shape }) => Array.from(shape.position)),
	).toEqual(shellOf(shell).map(({ shape }) => Array.from(shape.position)));
	const stop = (change: Partial<typeof shell>) =>
		expect(() => shellOf({ ...shell, ...change }));
	stop({ doors: [shell.doors[0]!, shell.doors[0]!] }).toThrow(RangeError);
	stop({ doors: [{ ...shell.doors[0]!, at: 90 }] }).toThrow(RangeError);
	stop({ section: { ...shell.section, bands: [] } }).toThrow(RangeError);
	stop({ long: Number.NaN }).toThrow(RangeError);
});

test("one looks into it from within its walls, and what is usual in a style is said", () => {
	for (const [vehicle, style] of every) {
		const plan = planCabin(vehicle, { style });
		const views = viewsOf(plan);
		expect(Object.keys(views)).toEqual([...viewNames]);
		for (const name of ["aisle", "seat", "window"] as const) {
			const [x, y, z] = views[name].eye;
			expect(Math.abs(x)).toBeLessThan(halfAt(plan.shell.section, y));
			expect(Math.abs(z)).toBeLessThan(plan.shell.long / 2);
			expect(y).toBeLessThan(overAt(plan.shell.section, x));
		}
		for (const [name, own] of Object.entries(cabinValuesIn(vehicle, style)))
			if ("of" in own) expect(own.of, name).toContain(own.usual);
			else {
				expect(own.usual, name).toBeGreaterThanOrEqual(own.least);
				expect(own.usual, name).toBeLessThanOrEqual(own.most);
			}
	}
});
