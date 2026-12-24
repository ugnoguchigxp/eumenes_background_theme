import { expect, test } from "bun:test";
import type { Part } from "../src/parts/household/pile";
import type { ThingName } from "../src/parts/household/load";
import { partOf, partsOf } from "../src/themes/walk/tiny/build";
import { doorsOf, trimOf } from "../src/themes/walk/tiny/house";
import { MM, rooms } from "../src/themes/walk/tiny/kinds";
import { household, planned } from "./tiny-house";

/** What is soft, or made to be put into the other, may go through it. */
const into: Partial<Record<ThingName, readonly string[]>> = {
	D15_yarn_ball: ["P03_basket"],
	D21_sneakers_laces: ["D21_sneakers"],
	D25_flower_pot: ["D26_pot_saucer"],
	D27_clothespin: ["K51_food_bag"],
	B02_mattress: ["B01_bed_frame"],
	// (On the side that nobody sees.)
	B08_duvet: ["B01_bed_frame", "B02_mattress"],
	E02_entry_step: ["board"],
	G02_pot_soil: ["D25_flower_pot"],
	G08_towel: ["G03_drying_rack"],
	G15_plant_label: ["G02_pot_soil", "G25_herb"],
	G19_pinch_hanger: ["G03_drying_rack"],
	G25_herb: ["G02_pot_soil"],
	H04_room_door: ["board", "H04_room_door"],
	H06_french_window: ["board"],
	// (Two of them make one long one.)
	H07_curtain_rail: ["H07_curtain_rail"],
	K03_drain_cover: ["K01_sink"],
	K05_sponge: ["K06_sponge_holder"],
	K07_dish_towel_hung: ["K09_towel_bar", "P07_dish_rack"],
	K18_plate: ["P07_dish_rack"],
	K21_chopsticks: ["K22_chopstick_rest"],
	K78_oatmeal: ["D20_jar_plain"],
	L10_cushion: ["P05_sofa"],
	L31_house_plant: ["G06_plant_stand"],
	P02_shirt: ["S04_chair"],
	P04_sheer_curtain: ["board"],
	P06_knitted_throw: ["P05_sofa"],
	P11_lap_blanket: ["L32_bean_cushion", "board"],
	P12_bath_towel: ["K10_worktop", "K79_step_stool", "board"],
	S11_binder_clip: ["S08_paper_stack"],
};
/** Laid of whole pieces from wall to wall: things stand on it, and it ends under the walls. */
const floor = /^(H01|C01|E03)/;
/** What grows there, grows through and round anything; and leaves and stones lie in the soil. */
const outside = /^(G01|G02_bed|G20|G24|G26|G27|P09)/;

/** Triangles, nine numbers each, in millimetres of the room. */
type Solid = { name: string; at: string; corners: Float64Array; box: Box };
type Box = readonly [low: number[], high: number[]];
function solidOf(
	name: string,
	at: string,
	parts: readonly { part: Omit<Part, "names">; to: ArrayLike<number> }[],
): Solid {
	const corners: number[] = [];
	const [low, high] = [Array(3).fill(Infinity), Array(3).fill(-Infinity)] as [
		number[],
		number[],
	];
	for (const { part, to } of parts)
		for (const i of part.index)
			for (const k of [0, 1, 2]) {
				const p = part.position;
				const v =
					(to[k]! * p[i * 3]! +
						to[k + 4]! * p[i * 3 + 1]! +
						to[k + 8]! * p[i * 3 + 2]! +
						to[k + 12]!) /
					MM;
				corners.push(v);
				low[k] = Math.min(low[k]!, v);
				high[k] = Math.max(high[k]!, v);
			}
	return { name, at, corners: Float64Array.from(corners), box: [low, high] };
}
/** Where the edge of one triangle from `a` to `b` goes through the triangle of another at `t`. */
function pierced(
	of: Float64Array,
	a: number,
	b: number,
	by: Float64Array,
	t: number,
): [number, number, number] | undefined {
	const less = (p: Float64Array, i: number, q: Float64Array, j: number) =>
		[p[i]! - q[j]!, p[i + 1]! - q[j + 1]!, p[i + 2]! - q[j + 2]!] as const;
	type V = readonly [number, number, number];
	const cross = (p: V, q: V): V => [
		p[1] * q[2] - p[2] * q[1],
		p[2] * q[0] - p[0] * q[2],
		p[0] * q[1] - p[1] * q[0],
	];
	const dot = (p: V, q: V) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
	const [one, other] = [less(by, t + 3, by, t), less(by, t + 6, by, t)];
	const way = less(of, b, of, a);
	const p = cross(way, other);
	const det = dot(one, p);
	if (Math.abs(det) < 1e-9) return;
	const s = less(of, a, by, t);
	const u = dot(s, p) / det;
	if (u < 0 || u > 1) return;
	const q = cross(s, one);
	const v = dot(way, q) / det;
	if (v < 0 || u + v > 1) return;
	const w = dot(other, q) / det;
	if (w < 0 || w > 1) return;
	return [
		of[a]! + w * way[0],
		of[a + 1]! + w * way[1],
		of[a + 2]! + w * way[2],
	];
}
/** Whether the boxes round two of them share 2 mm and more every way: most things stand far apart. */
function meet({ box: [a, b] }: Solid, { box: [c, d] }: Solid) {
	for (let k = 0; k < 3; k++)
		if (Math.min(b[k]!, d[k]!) - Math.max(a[k]!, c[k]!) < 2) return false;
	return true;
}
/** How large the cut is where two of them go through one another, in millimetres: 0 where they do not, or only touch. */
function cut(a: Solid, b: Solid) {
	const low = a.box[0].map((v, k) => Math.max(v, b.box[0][k]!));
	const high = a.box[1].map((v, k) => Math.min(v, b.box[1][k]!));
	const reach = (c: Float64Array, t: number, k: number) => [
		Math.min(c[t + k]!, c[t + 3 + k]!, c[t + 6 + k]!),
		Math.max(c[t + k]!, c[t + 3 + k]!, c[t + 6 + k]!),
	];
	const near = ({ corners }: Solid) => {
		const out: { t: number; r: number[][] }[] = [];
		for (let t = 0; t < corners.length; t += 9) {
			const r = [0, 1, 2].map((k) => reach(corners, t, k));
			if (r.every(([from, to], k) => to! >= low[k]! && from! <= high[k]!))
				out.push({ t, r });
		}
		return out;
	};
	const [from, to] = [Array(3).fill(Infinity), Array(3).fill(-Infinity)];
	const others = near(b);
	for (const { t, r } of near(a))
		for (const other of others) {
			if (r.some(([l, h], k) => h! < other.r[k]![0]! || l! > other.r[k]![1]!))
				continue;
			for (const e of [0, 3, 6])
				for (const at of [
					pierced(a.corners, t + e, t + ((e + 3) % 9), b.corners, other.t),
					pierced(
						b.corners,
						other.t + e,
						other.t + ((e + 3) % 9),
						a.corners,
						t,
					),
				])
					at?.forEach((v, k) => {
						from[k] = Math.min(from[k], v);
						to[k] = Math.max(to[k], v);
					});
		}
	// (What only touches along a line is cut in one direction alone.)
	return Math.max(0, from.map((v, k) => to[k] - v).sort((p, q) => p - q)[1]!);
}

for (const room of rooms)
	test(`in the ${room} nothing goes through another thing that it is not made to go into`, () => {
		const wrong = new Set<string>();
		const solids = new Map<string, Solid>();
		const cuts = new Map<string, number>();
		const solid = (key: string, make: () => Solid) => {
			const one = solids.get(key) ?? make();
			solids.set(key, one);
			return one;
		};
		for (const seed of [2, 9])
			for (const one of planned(seed, room).slice(0, 8)) {
				const things = [...one.layout.puts, ...doorsOf(one)]
					.filter(({ file }) => !floor.test(file) && !outside.test(file))
					.map((put) =>
						solid(JSON.stringify(put), () =>
							solidOf(
								put.file,
								put.at.map(Math.round).join(),
								partsOf(household[put.file], put),
							),
						),
					);
				const boards = [...one.layout.boards, ...trimOf(one)].map((board) =>
					solid(JSON.stringify(board), () =>
						solidOf("board", board.low.map(Math.round).join(), [
							{ part: partOf(board), to: plain },
						]),
					),
				);
				const all = [...things, ...boards];
				things.forEach((a, i) => {
					for (let j = i + 1; j < all.length; j++) {
						const b = all[j]!;
						if (!meet(a, b)) continue;
						if (into[a.name as ThingName]?.includes(b.name)) continue;
						if (into[b.name as ThingName]?.includes(a.name)) continue;
						const name = `${a.name} at ${a.at} and ${b.name} at ${b.at}`;
						const deep = cuts.get(name) ?? cut(a, b);
						cuts.set(name, deep);
						if (deep > 3) wrong.add(`${name}, ${Math.round(deep)} mm`);
					}
				});
			}
		expect([...wrong].sort()).toEqual([]);
	}, 30_000);
/** From a room's metres to the walk's. */
const plain = [32, 0, 0, 0, 0, 32, 0, 0, 0, 0, 32, 0, 0, 0, 0, 1];
