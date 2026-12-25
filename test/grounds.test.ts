import { expect, test } from "bun:test";
import {
	crowns,
	type GroundPlan,
	type Layout,
	type LayoutName,
	landOf,
	layouts,
	planned,
	scenery,
	standsAt,
} from "../src/algorithms/grounds";
import { house, styles } from "../src/algorithms/house";
import { randomOf } from "../src/algorithms/random";
import { mended } from "../src/algorithms/values";
import { growTree } from "../src/parts/trees/orders";
import { species } from "../src/parts/trees/species";
import { Sort } from "../src/stages/grounds/growing";
import { groundPlans } from "../src/stages/grounds/plan";
import { grounds, presets } from "../src/stages/grounds/presets";

/** What squares are made of values must hold for any values: these are drawn by lot, the same each time. */
const names = Object.keys(layouts) as LayoutName[];
const chance = randomOf(20261226);
const anyValues = () =>
	mended(
		scenery,
		Object.fromEntries(
			Object.entries(scenery).map(([name, own]) => [
				name,
				"of" in own
					? own.of[Math.floor(chance() * own.of.length)]!
					: own.least + (own.most - own.least) * chance(),
			]),
		),
	);
const many = names.flatMap((name) =>
	Array.from({ length: 200 }, (_, seed) => planned(name, anyValues(), seed)),
);
type Point = readonly [number, number, number];

/** How far a point is from the line between two others, seen from above, and how far along that it is, 0 to 1. */
function off(
	[x, z]: readonly number[],
	a: Point | number[],
	b: Point | number[],
) {
	const [ax, az] = [a[0]!, a.at(-1)!];
	const [dx, dz] = [b[0]! - ax, b.at(-1)! - az];
	const long = dx * dx + dz * dz;
	const t = Math.max(0, Math.min(1, ((x! - ax) * dx + (z! - az) * dz) / long));
	return [Math.hypot(ax + dx * t - x!, az + dz * t - z!), t] as const;
}
/** Whether a house has a point in it, seen from above: `more` metres round it too. */
const inHouse =
	(x: number, z: number, more = 0) =>
	(it: GroundPlan["houses"][number]) => {
		const [dx, dz] = [x - it.x, z - it.z];
		const along = dx * Math.cos(it.turn) - dz * Math.sin(it.turn);
		const out = dx * Math.sin(it.turn) + dz * Math.cos(it.turn);
		return (
			Math.abs(along) < it.asked.wide / 2 + more &&
			out < more &&
			out > -it.asked.deep - more
		);
	};

test("the same values and seed make the same square, in words and numbers alone", () => {
	for (const plan of many.slice(0, 40)) {
		const again = planned(plan.layout, plan.scenery, plan.seed);
		expect(again).toEqual(plan);
		expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
	}
	expect(() => planned("square", { town: "glass" }, 1)).toThrow();
	expect(() => planned("square", { benches: 40 }, 1)).toThrow();
	expect(() => planned("square", { benches: 2.5 }, 1)).toThrow();
	expect(() => planned("square", { colour: "red" }, 1)).toThrow();
});

test("nothing stands before anybody: from any camera to anybody at a mark that it shows", () => {
	const hidden: string[] = [];
	for (const plan of many) {
		const { marks } = layouts[plan.layout] as Layout;
		const stands = standsAt(plan);
		for (const [shot, { eye, to, fov }] of Object.entries(
			groundPlans[plan.layout].shots,
		)) {
			const ahead = Math.atan2(to[0] - eye[0], to[2] - eye[2]);
			const half = Math.atan(Math.tan((fov * Math.PI) / 360) * (16 / 9));
			for (const [mark, { at }] of Object.entries(marks)) {
				const aside = Math.atan2(at[0] - eye[0], at[1] - eye[2]) - ahead;
				if (Math.abs(aside) > half) continue;
				const foot = stands(...at);
				const face: Point = [at[0], foot + 1.5, at[1]];
				for (const it of plan.taken) {
					const [far, t] = off([it.x, it.z], eye, face);
					const sight = eye[1] + (face[1] - eye[1]) * t;
					const own = stands(it.x, it.z);
					const stem = far < it.round && sight < own + it.high;
					const crown =
						it.crown &&
						far < it.crown.round * 0.8 &&
						sight > own + it.crown.low &&
						sight < own + it.high;
					if (t > 0 && t < 1 && (stem || crown))
						hidden.push(`${plan.layout} ${plan.seed} ${shot} ${mark}`);
				}
				if (plan.houses.some(inHouse(eye[0], eye[2])))
					hidden.push(`${plan.layout} ${plan.seed} ${shot} is in a house`);
			}
		}
	}
	expect(hidden).toEqual([]);
});

test("nobody's way is blocked, and nothing stands in anything else, on the steps or in the water", () => {
	const wrong: string[] = [];
	for (const plan of many) {
		const layout: Layout = layouts[plan.layout];
		const say = (what: string) =>
			wrong.push(`${plan.layout} ${plan.seed}: ${what}`);
		const lines = layout.ways.flatMap(({ between: [a, b], by }) => {
			const all = [layout.marks[a]!.at, ...by, layout.marks[b]!.at];
			return all.slice(1).map((to, i) => [all[i]!, to] as const);
		});
		for (const [k, it] of plan.taken.entries()) {
			const at = [it.x, it.z] as const;
			for (const [a, b] of lines)
				if (off(at, [...a], [...b])[0] < it.round + 0.35) say("on a way");
			for (const other of plan.taken.slice(k + 1))
				if (Math.hypot(other.x - it.x, other.z - it.z) < it.round + other.round)
					say(`one in another at ${it.x}, ${it.z}`);
			if (plan.houses.some(inHouse(...at, it.round))) say("in a house");
			if (layout.quay && it.z < layout.quay.z && it.x > layout.quay.from)
				say("in the water");
		}
		// Whoever falls where the plan says that one can falls on nothing.
		for (const name of Object.keys(layout.marks)) {
			const mark = groundPlans[plan.layout].marks[name]!;
			const [dx, dz] = [0, 1].map(
				(i) => (mark.spot[i]! - mark.at[i]!) / 0.6,
			) as [number, number];
			const lies = (by: number) => [mark.at[0] + dx * by, mark.at[1] + dz * by];
			const ends = [
				...(mark.tight ? [] : [-1.9]),
				...(mark.open ? [2.25] : []),
			];
			for (const by of ends) {
				if (
					plan.taken.some(
						(it) =>
							off([it.x, it.z], [...mark.at], lies(by))[0] < it.round + 0.3,
					)
				)
					say(`something lies where one falls at ${name}`);
				const stands = standsAt(plan);
				if (stands(...(lies(by) as [number, number])) !== stands(...mark.at))
					say(`one falls down steps at ${name}`);
			}
		}
		for (const { at } of Object.values(layout.marks))
			if (plan.houses.some(inHouse(...at, 0.5))) say("one stands in a house");
		for (const [k, it] of plan.houses.entries()) {
			const f = [Math.cos(it.turn), Math.sin(it.turn)] as const;
			// (Its front, and the middle of it: behind those they may meet round a corner.)
			for (const along of [-0.4, 0, 0.4]) {
				const x = it.x + f[0] * along * it.asked.wide + f[1] * -0.5;
				const z = it.z - f[1] * along * it.asked.wide + f[0] * -0.5;
				if (plan.houses.some((other, i) => i !== k && inHouse(x, z)(other)))
					say("a house in another's front");
			}
		}
	}
	expect(wrong).toEqual([]);
});

test("what finds no room is told of, and all else that is asked for is there", () => {
	for (const plan of many) {
		const { things, scenery: own, told } = plan;
		const missing = (what: string) => told.find((it) => it.what === what);
		const count = (name: string) =>
			things.filter((it) => it.name === name).length;
		const bench = (layouts[plan.layout] as Layout).bench ? 1 : 0;
		for (const [what, name, more] of [
			["benches", "bench", bench],
			["bins", "bin", 0],
			["planters", "planter", 0],
			["bollards", "bollard", 0],
			["tables", "table", 0],
		] as const) {
			const there = missing(what)?.there ?? Math.round(own[what]);
			expect(count(name) - more).toBe(there);
		}
		if (own.town !== "none") expect(plan.houses.length).toBeGreaterThan(0);
		expect(plan.lamps.length).toBeLessThanOrEqual(8);
	}
});

/** How much of the upper third of the picture that shows it all is sky, or what is far off. */
function open(plan: GroundPlan) {
	const { eye, to, fov } = groundPlans[plan.layout].shots.wide!;
	const far = Math.hypot(to[0] - eye[0], to[2] - eye[2]);
	const pitch = Math.atan2(to[1] - eye[1], far);
	const half = Math.tan((fov * Math.PI) / 360);
	const stands = standsAt(plan);
	let [free, all] = [0, 0];
	for (let i = 0; i < 24; i++)
		for (let j = 0; j < 5; j++, all++) {
			const u = (((i + 0.5) / 24) * 2 - 1) * half * (16 / 9);
			const v = (1 - ((j + 0.5) / 15) * 2) * half;
			const up = Math.sin(pitch) + v * Math.cos(pitch);
			const ahead = Math.cos(pitch) - v * Math.sin(pitch);
			let shut = false;
			for (let s = 2; s < 60 && !shut; s += 1) {
				const [x, y, z] = [eye[0] + u * s, eye[1] + up * s, eye[2] - ahead * s];
				shut =
					plan.houses.some(
						(it) => y < stands(it.x, it.z) + it.high && inHouse(x, z)(it),
					) ||
					plan.taken.some(({ crown, high, ...it }) => {
						if (!crown) return false;
						const middle = stands(it.x, it.z) + (crown.low + high) / 2;
						const tall = (high - crown.low) / 2;
						return (
							((x - it.x) / crown.round) ** 2 +
								((z - it.z) / crown.round) ** 2 +
								((y - middle) / tall) ** 2 <
							1
						);
					});
			}
			if (!shut) free++;
		}
	return free / all;
}
test("one sees the sky over the houses: in half of the picture's upper third and more, but for a street, between two banks and among high offices", () => {
	const seen = names.flatMap((name) =>
		Object.keys(styles).map((town) => {
			const plan = planned(name, { town, trees: "none" }, 7);
			return [`${name} of ${town}`, open(plan)] as const;
		}),
	);
	if (process.env.TELL)
		console.log(seen.map(([n, k]) => `${n} ${k.toFixed(2)}`).join("\n"));
	const shut = seen.filter(
		([name, share]) =>
			share <
			(name.startsWith("street")
				? 0.25
				: name.includes("offices") || name.startsWith("river")
					? 0.35
					: 0.5),
	);
	expect(shut).toEqual([]);
});

test("each house is closed all round where it is seen, and stands on the ground", () => {
	for (const town of Object.keys(styles) as (keyof typeof styles)[])
		for (let seed = 0; seed < 6; seed++) {
			const own = styles[town];
			const { shape } = house(
				{
					style: town,
					wide: own.wide[0] + seed * 0.3,
					deep: 7,
					floors: own.floors[0] + (seed % (own.floors[1] - own.floors[0] + 1)),
				},
				seed,
			);
			const { position, normal, index, grain, tint, look } = shape;
			const corners = position.length / 3;
			expect([normal, tint, look].map((it) => it.length)).toEqual([
				corners * 3,
				corners * 3,
				corners * 3,
			]);
			expect(grain.length).toBe(corners * 2);
			expect(Math.max(...index)).toBeLessThan(corners);
			expect(position.every(Number.isFinite)).toBe(true);
			expect(tint.every((c) => c >= 0 && c <= 1)).toBe(true);
			// Each triangle goes round as its corners look.
			let turned = 0;
			for (let i = 0; i < index.length; i += 3) {
				const [a, b, c] = [0, 1, 2].map((k) => {
					const at = index[i + k]! * 3;
					return position.slice(at, at + 3);
				}) as [number[], number[], number[]];
				const u = b.map((v, k) => v - a[k]!);
				const w = c.map((v, k) => v - a[k]!);
				const n = [
					u[1]! * w[2]! - u[2]! * w[1]!,
					u[2]! * w[0]! - u[0]! * w[2]!,
					u[0]! * w[1]! - u[1]! * w[0]!,
				];
				const at = index[i]! * 3;
				if (n.reduce((sum, v, k) => sum + v * normal[at + k]!, 0) < -1e-9)
					turned++;
			}
			expect(turned).toBe(0);
		}
});

test("where one acts the ground is as high as the steps say, and the water lies under it", () => {
	for (const name of names)
		for (const beyond of ["none", "hills", "sea", "lake", "city"]) {
			const plan = planned(name, { beyond }, 3);
			const [land, stands] = [landOf(plan), standsAt(plan)];
			const { marks, water }: Layout = layouts[name];
			for (const { at } of Object.values(marks)) {
				expect(land.stands(...at)).toBeCloseTo(stands(...at), 6);
				// (On a bridge or a jetty the ground is far below.)
				expect(land.at(...at)).toBeLessThan(stands(...at) + 1e-6);
				if (land.water !== undefined)
					expect(land.stands(...at)).toBeGreaterThan(land.water + 0.4);
			}
			const wet = name === "quay" || beyond === "sea" || beyond === "lake";
			expect(land.water !== undefined).toBe(wet || !!water);
			if (wet && !water)
				expect(land.at(4, name === "quay" ? -9 : -100)).toBeLessThan(
					land.water! - 0.5,
				);
		}
});

test("its houses stand on dry and level ground, whatever lies behind them", () => {
	for (const plan of many) {
		const land = landOf(plan);
		for (const { x, z, turn, asked } of plan.houses) {
			const foot = land.at(x, z);
			for (const side of [-0.5, 0.5])
				for (const back of [0, asked.deep]) {
					const along = side * asked.wide;
					const high = land.at(
						x + along * Math.cos(turn) - back * Math.sin(turn),
						z - along * Math.sin(turn) - back * Math.cos(turn),
					);
					// (Where it rises, it does so within their walls; and down a step beside them goes their foot.)
					expect(high).toBeWithin(foot - 0.5, foot + 1.3);
					if (land.water !== undefined)
						expect(high).toBeGreaterThan(
							land.water + (plan.layout === "pond" ? 0.4 : 0.8),
						);
				}
		}
	}
});

test("the crowns of its trees go as far round and begin as high up as is reckoned with", () => {
	for (const [name, [round, low]] of Object.entries(crowns)) {
		const { close, height } = growTree(
			species[Sort[name as keyof typeof crowns]]!,
		);
		const { position } = close.foliage;
		const many = position.length / 3;
		const share = (is: (up: number, out: number) => boolean) =>
			Array.from({ length: many }, (_, i) => i * 3).filter((i) =>
				is(
					position[i + 1]! / height,
					Math.hypot(position[i]!, position[i + 2]!) / height,
				),
			).length / many;
		expect([name, share((up) => up < low) < 0.03]).toEqual([name, true]);
		expect([name, share((_, out) => out > round) < 0.07]).toEqual([name, true]);
		// (Nor is it much less: there would be no room for them without need.)
		expect([name, share((up) => up < low + 0.12) > 0.03]).toEqual([name, true]);
	}
});

test("whoever asks for more than there is room for is told how much of it there is", () => {
	const asked = {
		centre: "fountain",
		trees: "corners",
		benches: 6,
		bins: 6,
		planters: 6,
		bollards: 6,
		tables: 6,
	};
	const own = grounds["stone-quay"].as!(asked);
	const { things } = planned(
		"quay",
		{ ...presets["stone-quay"].values, ...asked } as never,
		presets["stone-quay"].look,
	);
	// (One more is the bench that one sits on.)
	const benches = things.filter(({ name }) => name === "bench").length - 1;
	expect(benches).toBeLessThan(6);
	expect(own.instead).toEqual({ benches });
	expect(own.marks).toBe(grounds["stone-quay"].marks);
	expect(grounds["stone-quay"].as!({}).instead).toBeUndefined();
	expect(grounds["stone-quay"].as!({ benches: 3 }).instead).toBeUndefined();
});
