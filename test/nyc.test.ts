import { join } from "node:path";
import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "bun:test";
import { faultsOfShape } from "../scripts/models/check";
import { finished } from "../scripts/nyc/finish";
import {
	block,
	building,
	details,
	districts,
	FOOT,
	forms,
	highOf,
	levelOf,
	meshOf,
	ratioOf,
	skinNames,
	stuffs,
	uses,
	type Building,
	type Lot,
	type Mesh,
	type Streets,
} from "../src/algorithms/nyc";
import { backAt, shareOf } from "../src/algorithms/nyc/law";
import { randomOf } from "../src/algorithms/random";
import type { Works } from "../src/algorithms/works";
import { flickering } from "./joinery";

const AVENUE = 100 * FOOT;
const STREET = 60 * FOOT;
/** An office on a corner, 200 feet each way. */
const lot: Lot = {
	width: 200 * FOOT,
	depth: 200 * FOOT,
	streets: { front: AVENUE, left: STREET, right: STREET },
	year: 2016,
	floors: 45,
	use: "office",
};
const middle = (values: number[], share = 0.5) =>
	values.toSorted((a, b) => a - b)[Math.round(share * (values.length - 1))]!;

test("the law's own numbers: 33-432 and 33-454", () => {
	const feet = (street: number, top: number, floors = 20) =>
		backAt(street, top * FOOT, floors) / FOOT;
	for (const street of [AVENUE, STREET]) expect(feet(street, 85, 6)).toBe(0);
	// Six floors or 85 feet, whichever is less.
	expect(feet(AVENUE, 80, 7)).toBeCloseTo(15, 9);
	expect(feet(AVENUE, 86, 6)).toBeCloseTo(15, 9);
	expect(feet(STREET, 86, 6)).toBeCloseTo(20, 9);
	// 5.6 up for 1 back from a wide street, 2.7 from a narrow one.
	expect(feet(AVENUE, 85 + 5.6 * 30)).toBeCloseTo(30, 9);
	expect(feet(STREET, 85 + 2.7 * 40)).toBeCloseTo(40, 9);
	for (const [area, share] of [
		[5_000, 50],
		[10_499, 50],
		[10_501, 49],
		[11_501, 48],
		[14_500, 46],
		[17_501, 42],
		[18_501, 41],
		[19_999, 41],
		[20_001, 40],
		[90_000, 40],
	] as const)
		expect(shareOf(area * FOOT ** 2)).toBeCloseTo(share / 100, 9);
});

/** 23-432, in feet: where a wall at the street may end at the least and has to end, and the whole house. R8B, R8A, R9A, R10A. */
const rows = {
	wide: ["60 95 125", "60 105 145", "125 155 215"],
	narrow: ["55 65 75", "60 95 125", "60 95 135", "60 125 185"],
};
/** Whether a house keeps to the line of its street as one of those districts asks. */
function inRow(own: Building) {
	const [w, d] = [own.width / FOOT, own.depth / FOOT];
	const { front, back, left, right } = own.streets;
	const isWide = (street = 0) => street / FOOT >= 75;
	const near =
		(d <= 100.001 && (isWide(front) || isWide(back))) ||
		(w <= 100.001 && (isWide(left) || isWide(right)));
	return rows[near ? "wide" : "narrow"].some((row) => {
		const [least, most, all] = row.split(" ").map(Number) as [
			number,
			number,
			number,
		];
		return own.tiers.every((tier, i) => {
			const [low, high] = [tier.from, tier.to].map(
				(floor) => levelOf(own, floor) / FOOT,
			) as [number, number];
			if (high > all + 1e-6) return false;
			const gaps = [
				[front, d / 2 - tier.z1 / FOOT],
				[back, tier.z0 / FOOT + d / 2],
				[left, tier.x0 / FOOT + w / 2],
				[right, w / 2 - tier.x1 / FOOT],
			].filter(([street]) => street) as [number, number][];
			if (gaps.every(([, gap]) => gap < 1e-6)) return high <= most + 1e-6;
			return (
				i > 0 &&
				low >= least - 1e-6 &&
				gaps.every(([street, gap]) => gap >= (isWide(street) ? 10 : 15) - 1e-6)
			);
		});
	});
}

/** What of a building the law does not let stand, worked out anew from its text, in feet. */
function unlawful(own: Building): string[] {
	const wrong: string[] = [];
	const [w, d] = [own.width / FOOT, own.depth / FOOT];
	const near = 1e-6;
	const freely = own.form === "tower" || own.form === "plaza";
	const row = own.form === "wall";
	if (row && !inRow(own)) wrong.push("out of its row");
	own.tiers.forEach((tier, i) => {
		const [x0, x1, z0, z1] = [tier.x0, tier.x1, tier.z0, tier.z1].map(
			(v) => v / FOOT,
		) as [number, number, number, number];
		const top = levelOf(own, tier.to) / FOOT;
		const gap = {
			front: d / 2 - z1,
			back: z0 + d / 2,
			left: x0 + w / 2,
			right: w / 2 - x1,
		};
		if (Object.values(gap).some((v) => v < -near)) wrong.push("over its edge");
		const isTower = freely && i === own.tiers.length - 1;
		const [wide, deep] = [x1 - x0, z1 - z0];
		if (isTower) {
			const lot = w * d;
			const share =
				lot >= 20_000
					? 0.4
					: Math.max(
							0.41,
							0.5 - Math.max(0, Math.ceil((lot - 10_500) / 1000)) / 100,
						);
			if (wide * deep > share * lot + 0.01) wrong.push("a tower too large");
		}
		for (const side of ["front", "back", "left", "right"] as const) {
			const street = own.streets[side];
			const off = gap[side];
			if (!street) {
				if (side !== "back") {
					if (off > near && off < 8 - near) wrong.push(`a gap of ${off}`);
					continue;
				}
				const corners = [own.streets.left, own.streets.right].filter(Boolean);
				// 33-26, and for homes 23-342; 33-301 near the corners.
				const yard = own.use === "home" ? 30 : 20;
				if (top > 23 && w > corners.length * 100 + near && off < yard - near)
					wrong.push(`a yard of ${off}`);
				continue;
			}
			const isWide = street / FOOT >= 75;
			if (isTower) {
				// (With nothing lower round its foot it is a tower without a base, whatever was asked for.)
				const base = own.tiers.length > 1;
				const least = (isWide ? 10 : 15) + (base ? 0 : 5);
				if (off < least - near) wrong.push(`a tower ${off} off its street`);
				const strip = Math.max(0, (isWide ? 40 : 50) - off);
				const along = side === "front" || side === "back" ? wide : deep;
				const most = base ? (isWide ? 1600 : 1875) : isWide ? 2000 : 2250;
				if (strip * along > most + 0.01)
					wrong.push("a tower too near a street");
			} else if (!row && (top > 85 + near || tier.to > 6)) {
				const plane = (top - 85) / (isWide ? 5.6 : 2.7);
				if (off < Math.max(isWide ? 15 : 20, plane) - near)
					wrong.push(`${top} high ${off} off its street`);
			}
		}
	});
	return wrong;
}

test("on ten thousand lots of any kind nothing stands that the law forbids, and every floor is one to live on", () => {
	const random = randomOf(1);
	const from = (low: number, high: number) => low + (high - low) * random();
	const one = <T>(of: readonly T[]) => of[Math.floor(random() * of.length)]!;
	const found = new Set<string>();
	const seen = new Map<string, number>();
	for (let seed = 0; seed < 10_000; seed++) {
		const streets: Streets = { front: from(6, 45) };
		for (const side of ["back", "left", "right"] as const)
			if (random() < 0.4) streets[side] = from(6, 45);
		const wanted: Lot = {
			width: from(6, 130),
			depth: from(12, 90),
			streets,
			year: 1974 + Math.floor(random() * 43),
			// (Every other one is low.)
			floors: 1 + Math.floor(random() * (random() < 0.5 ? 8 : 110)),
			use: one(uses),
		};
		if (random() < 0.5) wanted.form = one(forms);
		let own: Building;
		try {
			own = building(wanted, seed);
		} catch (error) {
			// The one thing that may be amiss with such a lot.
			expect((error as Error).message).toContain("no room for a");
			expect(["tower", "plaza"]).toContain(wanted.form!);
			continue;
		}
		seen.set(own.form, (seen.get(own.form) ?? 0) + 1);
		const wrong = unlawful(own);
		if (own.storey < 2.4 || own.storey > 5) wrong.push("a storey too low");
		if (own.ground < own.storey) wrong.push("a ground floor too low");
		if (own.floors > wanted.floors) wrong.push("more floors than asked for");
		own.tiers.forEach((tier, i) => {
			if (tier.from !== (i ? own.tiers[i - 1]!.to : 0)) wrong.push("a gap");
			if (tier.to <= tier.from) wrong.push("a tier of no floors");
			const across = Math.min(tier.x1 - tier.x0, tier.z1 - tier.z0);
			// (The ground floor takes what the lot has.)
			if (i && across < Math.min(7, own.width) - 1e-6)
				wrong.push(`a floor ${across} across`);
		});
		if (own.tiers.at(-1)!.to !== own.floors) wrong.push("floors miscounted");
		for (const what of wrong)
			found.add(`${own.form}: ${what.replace(/[\d.]+/g, "…")} (seed ${seed})`);
	}
	expect([...found]).toEqual([]);
	for (const form of forms) expect(seen.get(form)).toBeGreaterThan(300);
});

test("the check tells of what the law forbids", () => {
	const own = building({ ...lot, form: "tower" }, 3);
	const last = own.tiers.at(-1)!;
	const moved = (by: Partial<typeof last>) => ({
		...own,
		tiers: [...own.tiers.slice(0, -1), { ...last, ...by }],
	});
	expect(unlawful(own)).toEqual([]);
	expect(unlawful(moved({ z1: own.depth / 2 }))).not.toEqual([]);
	expect(unlawful(moved({ z0: -own.depth / 2 }))).not.toEqual([]);
	// Homes keep ten feet more off the neighbour behind than offices do.
	const [ground, ...above] = building({ ...lot, floors: 4 }, 3).tiers;
	const behind = (use: "home" | "office") =>
		unlawful({
			...building({ ...lot, floors: 4 }, 3),
			streets: { front: AVENUE },
			use,
			tiers: [ground!, ...above].map((tier) => ({
				...tier,
				z0: -lot.depth / 2 + 25 * FOOT,
			})),
		});
	expect(behind("office")).toEqual([]);
	expect(behind("home")).not.toEqual([]);
	expect(unlawful({ ...own, form: "steps" })).not.toEqual([]);
	// Sixteen floors in a row: neither may its wall go higher, nor what is above come nearer the street.
	const inOne = building(
		{ ...lot, depth: 100 * FOOT, floors: 16, form: "wall" },
		3,
	);
	const [base, top] = [inOne.tiers.slice(0, -1), inOne.tiers.at(-1)!];
	expect(unlawful(inOne)).toEqual([]);
	expect(levelOf(inOne, top.from) / FOOT).toBeGreaterThan(125);
	expect(
		unlawful({ ...inOne, tiers: [...base, { ...top, z1: top.z1 + 1 }] }),
	).not.toEqual([]);
	expect(unlawful({ ...inOne, storey: inOne.storey * 1.3 })).not.toEqual([]);
	expect(unlawful({ ...inOne, streets: { front: STREET } })).not.toEqual([]);
});

test("no house goes back in steps as those of the law before did", () => {
	for (let seed = 0; seed < 300; seed++) {
		const { tiers } = building(
			{ ...lot, floors: 7 + (seed % 60), form: "steps" },
			seed,
		);
		expect(new Set(tiers.map(({ z1 }) => z1)).size).toBeLessThanOrEqual(3);
	}
});

describe("a district is as the city's records have it", () => {
	/** Share of its lot that a floor covers, half of all under it: of buildings with ten floors and more. */
	const cover = { midtown: 0.55, downtown: 0.56, uptown: 0.49 };
	for (const name of ["midtown", "downtown", "uptown"] as const)
		test(name, () => {
			const own = districts[name];
			const blocks = Array.from({ length: 200 }, (_, seed) => block(own, seed));
			const all = blocks
				.flatMap(({ buildings }) => buildings)
				.map(({ building }) => building);
			// Of the lots along the streets, not at the avenues, as many go through as the records say.
			const along = blocks
				.flatMap(({ buildings }) => buildings)
				.filter(({ quarter }) => quarter % 2 === 0);
			const through = along.filter(({ building }) => building.streets.back);
			expect(
				Math.abs(through.length / along.length - own.through),
			).toBeLessThan(0.03);
			const tall = all.filter(({ floors }) => floors >= 10);
			const covered = middle(tall.map((one) => ratioOf(one) / one.floors));
			expect(Math.abs(covered - cover[name])).toBeLessThan(0.05);
			// Of each kind of lot as many floors as there are; what the ground has no room for is little, but on narrow corners.
			const placeOf = ({ streets: { left, right, back } }: Building) =>
				left || right ? "corner" : back ? "through" : "inside";
			for (const place of ["inside", "corner", "through"] as const) {
				let from = 0;
				for (const { under, floors } of own.built[place]) {
					const alike = all
						.filter(
							(one) =>
								placeOf(one) === place &&
								one.width / FOOT >= from &&
								one.width / FOOT < under,
						)
						.map((one) => one.floors);
					from = under;
					expect(alike.length).toBeGreaterThan(100);
					const off = middle(alike) - floors[2];
					if (place === "corner" && under === 100) expect(off).toBeLessThan(0);
					else expect(Math.abs(off)).toBeLessThanOrEqual(2);
				}
			}
			// Houses in a row are as many as the districts are that ask for them: about half of those of 7 to 20 floors.
			const low = all.filter(
				({ year, floors }) => year >= 1985 && floors >= 7 && floors <= 20,
			);
			const rows = low.filter(({ form }) => form === "wall").length;
			expect(rows / low.length).toBeGreaterThan(0.4);
			expect(rows / low.length).toBeLessThan(0.65);
			// The years go with the use: offices are of the first of them, hotels of the last.
			const since = (use: string) => {
				const alike = all.filter((one) => one.use === use);
				return alike.filter(({ year }) => year >= 2005).length / alike.length;
			};
			if (name !== "uptown") {
				expect(since("office")).toBeLessThan(0.25);
				expect(since("hotel")).toBeGreaterThan(0.65);
			}
		});
});

test("a block's lots fill it, side by side", () => {
	for (let seed = 0; seed < 40; seed++) {
		const { long, deep, buildings } = block(districts.midtown, seed);
		const grounds = buildings.map(({ x, z, quarter, building }) => {
			const [w, d] =
				quarter % 2
					? [building.depth, building.width]
					: [building.width, building.depth];
			return [x - w / 2, x + w / 2, z - d / 2, z + d / 2] as const;
		});
		const area = grounds.reduce(
			(sum, [a, b, c, d]) => sum + (b - a) * (d - c),
			0,
		);
		expect(area).toBeCloseTo(long * deep, 4);
		grounds.forEach((a, i) => {
			expect(Math.max(Math.abs(a[0]), Math.abs(a[1]))).toBeLessThan(
				long / 2 + 1e-6,
			);
			expect(Math.max(Math.abs(a[2]), Math.abs(a[3]))).toBeLessThan(
				deep / 2 + 1e-6,
			);
			for (const b of grounds.slice(i + 1)) {
				const over =
					Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-6 &&
					Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 1e-6;
				expect(over).toBe(false);
			}
		});
		// A lot has a street where the block has one, and nowhere else.
		buildings.forEach(({ quarter, building: { streets } }, i) => {
			const [x0, x1, z0, z1] = grounds[i]!;
			const ends = [
				Math.abs(z1 - deep / 2) < 1e-6,
				Math.abs(x1 - long / 2) < 1e-6,
				Math.abs(z0 + deep / 2) < 1e-6,
				Math.abs(x0 + long / 2) < 1e-6,
			];
			const own = (["front", "right", "back", "left"] as const).map(
				(side) => streets[side] !== undefined,
			);
			expect(own.map((_, k) => own[(k - quarter + 4) % 4]!)).toEqual(ends);
		});
	}
});

/** The box about what of a shape `which` picks by its material and its height, from left to right, below to above, behind to before. */
const boxOf = (
	{ position, extra }: Mesh,
	which: (stuff: string, y: number) => boolean = () => true,
) => {
	const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
	for (let i = 0; i < position.length / 3; i++) {
		if (!which(stuffs[extra.look!.data[i * 4]!]!, position[i * 3 + 1]!))
			continue;
		for (let k = 0; k < 3; k++) {
			const v = position[i * 3 + k]!;
			box[k * 2] = Math.min(box[k * 2]!, v);
			box[k * 2 + 1] = Math.max(box[k * 2 + 1]!, v);
		}
	}
	return box;
};
const grounds: Streets[] = [
	{ front: STREET },
	{ front: AVENUE, left: STREET },
	{ front: AVENUE, left: STREET, right: STREET },
	{ front: STREET, back: STREET },
];
describe("a building of each skin is whole, high or low, seen from near and from far", () => {
	skinNames.forEach((skin, i) =>
		test(skin, () => {
			for (const [k, form] of forms.entries())
				for (const [j, floors] of [1, 2, 3, 14].entries()) {
					const own = building(
						{
							width: 34,
							depth: 34,
							streets: grounds[(i + k + j) % grounds.length]!,
							year: 2000,
							floors,
							use: uses[(i + k + j) % 3]!,
							skin,
							form,
						},
						i * 16 + k * 4 + j,
					);
					for (const detail of details) {
						const mesh = meshOf(own, detail);
						expect(faultsOfShape({ ...mesh, uv: undefined })).toEqual([]);
						// Two faces in one plane would flicker.
						expect(flickering(mesh as unknown as Works)).toEqual([]);
						expect(boxOf(mesh)[3]).toBeGreaterThan(highOf(own));
					}
				}
		}),
	);
});

test("the narrowest and the widest lots, too, have whole houses on them", () => {
	const wanted = [
		{ width: 6, depth: 30, floors: 5 },
		{ width: 6, depth: 12, floors: 40 },
		{ width: 9, depth: 30, floors: 12 },
		{ width: 250, depth: 30, floors: 9 },
		{ width: 40, depth: 40, floors: 110 },
	];
	wanted.forEach((size, i) => {
		for (const year of [1980, 2010]) {
			const own = building(
				{ ...size, year, use: uses[i % 3]!, streets: grounds[i % 4]! },
				i,
			);
			for (const detail of ["far", "middle"] as const) {
				const mesh = meshOf(own, detail);
				expect(faultsOfShape({ ...mesh, uv: undefined })).toEqual([]);
				expect(flickering(mesh as unknown as Works)).toEqual([]);
			}
			expect(faultsOfShape({ ...meshOf(own, "near"), uv: undefined })).toEqual(
				[],
			);
		}
	});
});

test("from near and from far it is the same building, and it stays on its own ground", () => {
	const crowns = new Set<string>();
	for (let seed = 0; seed < 120; seed++) {
		const own = building(
			{
				width: 26 + (seed % 5) * 4,
				depth: 30.5,
				streets: grounds[seed % grounds.length]!,
				year: 1974 + (seed % 43),
				floors: 3 + ((seed * 7) % 40),
				use: uses[seed % 3]!,
			},
			seed,
		);
		crowns.add(own.crown.kind);
		const high = highOf(own);
		const [far, middle, near] = details.map((detail) => meshOf(own, detail));
		// The house for its machines, the screen or the slope: what stands well above the uppermost roof, but for small things.
		const small = ["steel", "timber", "aluminium"];
		const top = (mesh: Mesh) =>
			boxOf(mesh, (stuff, y) => y > high + 1.2 && !small.includes(stuff));
		expect(top(middle!)).toEqual(top(far!));
		expect(top(near!)).toEqual(top(far!));
		// Tanks and what is before the door are there from the middle on, and stay where they are.
		const tank = (mesh: Mesh) => boxOf(mesh, (stuff) => stuff === "timber");
		expect(tank(near!)).toEqual(tank(middle!));
		const [x0, x1, , , z0, z1] = boxOf(near!) as [
			number,
			number,
			number,
			number,
			number,
			number,
		];
		const [w, d] = [own.width / 2 + 1e-3, own.depth / 2 + 1e-3];
		const { streets } = own;
		if (!streets.left) expect(x0).toBeGreaterThanOrEqual(-w);
		if (!streets.right) expect(x1).toBeLessThanOrEqual(w);
		if (!streets.back) expect(z0).toBeGreaterThanOrEqual(-d);
		// Only the roof over the door reaches out, and no further than the pavement.
		expect(z1).toBeLessThanOrEqual(d + streets.front! * 0.2);
	}
	expect([...crowns].toSorted()).toEqual(["house", "screen", "slope", "tanks"]);
});

test("every window drawn from afar lies where it is from near: a storey counts from its own floor", () => {
	const own = building({ ...lot, floors: 14, form: "steps" }, 2);
	const { position, uv, extra } = meshOf(own, "far");
	let walls = 0;
	for (let i = 0; i < position.length / 3; i++) {
		if (!extra.window!.data[i * 4 + 1]) continue;
		walls++;
		expect(position[i * 3 + 1]!).toBeCloseTo(levelOf(own, uv![i * 2 + 1]!), 3);
	}
	expect(walls).toBeGreaterThan(20);
});

/** The colour that a tower has all over, as one sees it from straight before it: of a thousand places from 30 metres up, what lies foremost there. */
const frontOf = (mesh: Mesh, own: Building) => {
	const { x0, x1 } = own.tiers.at(-1)!;
	const random = randomOf(9);
	const places = Array.from({ length: 1000 }, () => ({
		x: x0 + (x1 - x0) * random(),
		y: 30 + (highOf(own) - 30) * random(),
		z: -Infinity,
		colour: [0, 0, 0],
	}));
	for (const { position, normal, colour, index } of finished(mesh))
		for (let t = 0; t < index.length; t += 3) {
			if (normal[index[t]! * 3 + 2]! < 0.99) continue;
			const [a, b, c] = [0, 1, 2].map((k) => {
				const from = index[t + k]! * 3;
				return position.subarray(from, from + 3);
			}) as [Float32Array, Float32Array, Float32Array];
			const side = (p: Float32Array, q: Float32Array, x: number, y: number) =>
				(q[0]! - p[0]!) * (y - p[1]!) - (q[1]! - p[1]!) * (x - p[0]!);
			for (const place of places) {
				const { x, y } = place;
				if (a[2]! <= place.z || side(a, b, x, y) < 0) continue;
				if (side(b, c, x, y) < 0 || side(c, a, x, y) < 0) continue;
				place.z = a[2]!;
				place.colour = [...colour.subarray(index[t]! * 3, index[t]! * 3 + 3)];
			}
		}
	return [0, 1, 2].map(
		(k) =>
			(places.reduce((sum, { colour }) => sum + colour[k]!, 0) /
				places.length) **
			(1 / 2.2),
	);
};
test("from afar a house has the colour that its wall and its windows have together from near", () => {
	skinNames.forEach((skin, i) => {
		const own = building({ ...lot, floors: 40, form: "tower", skin }, 30 + i);
		const [far, , near] = details.map((detail) =>
			frontOf(meshOf(own, detail), own),
		);
		far!.forEach((v, k) => expect(Math.abs(v - near![k]!)).toBeLessThan(0.015));
	});
});

test("one house has one glass", () => {
	const { extra } = meshOf(building({ ...lot, skin: "bronze" }, 5), "near");
	const seeds = new Set<number>();
	for (let i = 0; i < extra.look!.data.length; i += 4)
		if (stuffs[extra.look!.data[i]!] === "smoked")
			seeds.add(extra.look!.data[i + 2]!);
	expect(seeds.size).toBe(1);
});

test("in its block a building stands turned as `quarter` says: as many quarter turns about +y", () => {
	const whole = block({ ...districts.midtown, long: 90 }, 4);
	const { position } = meshOf(whole, "far");
	const quarters = new Set<number>();
	// (The pavement comes first.)
	let i = 5 * 4 * 3;
	for (const { x, z, quarter, building: own } of whole.buildings) {
		quarters.add(quarter);
		const alone = meshOf(own, "far").position;
		const [cos, sin] = [
			Math.cos((quarter * Math.PI) / 2),
			Math.sin((quarter * Math.PI) / 2),
		];
		let off = 0;
		for (let k = 0; k < alone.length; k += 3) {
			const [ax, ay, az] = [alone[k]!, alone[k + 1]!, alone[k + 2]!];
			const at = [x + ax * cos + az * sin, ay, z - ax * sin + az * cos];
			at.forEach(
				(v, n) => (off = Math.max(off, Math.abs(position[i + k + n]! - v))),
			);
		}
		expect(off).toBeLessThan(1e-4);
		i += alone.length;
	}
	expect(i).toBe(position.length);
	expect(quarters.size).toBeGreaterThan(2);
	expect([whole.avenue, whole.street]).toEqual([AVENUE, STREET]);
});

test("the same values and seed make the same, another seed another, and one block is not the next", () => {
	const one = meshOf(block(districts.midtown, 7), "middle");
	expect(meshOf(block(districts.midtown, 7), "middle")).toEqual(one);
	expect(meshOf(block(districts.midtown, 8), "middle")).not.toEqual(one);
	expect(building(lot, 1)).toEqual(building(lot, 1));
	expect(building(lot, 1)).not.toEqual(building(lot, 2));
});

test("what no building comes of is told of by its name", () => {
	const told = (values: object, seed = 1) => {
		try {
			building({ ...lot, ...values }, seed);
		} catch (error) {
			expect(error).toBeInstanceOf(RangeError);
			return (error as Error).message;
		}
		return "nothing";
	};
	expect(told({})).toBe("nothing");
	expect(told({ year: 1973 })).toBe("year goes from 1974 to 2016, not 1973");
	expect(told({ year: 2017 })).toBe("year goes from 1974 to 2016, not 2017");
	expect(told({ floors: 12.5 })).toContain("floors is a whole number");
	expect(told({ width: Number.NaN })).toContain("width goes");
	expect(told({ use: "barn" })).toBe(
		"use is one of home, office, hotel, not barn",
	);
	expect(told({ skin: "gold" })).toContain("skin is one of bronze");
	expect(told({ streets: {} })).toContain("streets.front");
	expect(told({ streets: { front: 18, back: 0 } })).toContain("streets.back");
	expect(told({}, 0.5)).toContain("the seed");
	expect(
		told({ width: 14, depth: 18, streets: { front: 18 }, form: "plaza" }),
	).toContain("no room for a plaza");
	const { midtown } = districts;
	const stops = (values: object) => () =>
		block({ ...midtown, ...values } as never, 1);
	const { inside } = midtown.built;
	const built = (values: object) => ({
		built: { ...midtown.built, inside: [{ ...inside[0], ...values }] },
	});
	const years = (home: unknown) => ({ years: { ...midtown.years, home } });
	for (const [values, name] of [
		[{ long: 20 }, "long"],
		[{ through: Number.NaN }, "through"],
		[{ years: {} }, "years.home has nothing"],
		[years([[1950, 1960, 1]]), "years.home[0]"],
		[years([[1974, 2016, 0]]), "years.home has shares"],
		[years([[1974, 2016, Number.NaN]]), "years.home[0]"],
		[{ built: {} }, "built.inside has nothing"],
		[{ built: { inside } }, "built.corner has nothing"],
		[built({ office: Number.NaN }), "built.inside[0].office"],
		[built({ office: 0.6, hotel: 0.6 }), "built.inside[0].hotel"],
		[built({ floors: [1, 2, 3, 4, 5, 200] }), "built.inside[0].floors"],
		[built({ floors: [1, 2, 3, 4, 5] }), "built.inside[0].floors"],
		[{ fronts: {} }, "fronts.inside"],
		[
			{ fronts: { ...midtown.fronts, inside: [10, 10, 10, 10, 10] } },
			"fronts.inside",
		],
		[
			{ fronts: { ...midtown.fronts, corner: [50, 40, 60, 70, 80] } },
			"fronts.corner",
		],
	] as const) {
		expect(stops(values)).toThrow(RangeError);
		expect(stops(values)).toThrow(name);
	}
	// What is just within its range is built upon, however long the block and however wide the lots.
	for (const through of [0, 0.5, 1])
		for (const width of [20, 420])
			for (const [long, deep] of [
				[80, 40],
				[400, 120],
			] as const) {
				const wide = Array(5).fill(width) as never;
				const fronts = { inside: wide, corner: wide, through: wide };
				for (let seed = 0; seed < 10; seed++)
					expect(
						stops({ through, fronts, long, deep })().buildings.length,
					).toBeGreaterThan(1);
			}
	expect(() => meshOf(building(lot, 1), "close" as never)).toThrow("detail");
});

test("it is made alone, where there is nothing but the language", async () => {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dirname, "../src/algorithms/nyc/index.ts")],
		format: "cjs",
		minify: true,
	});
	expect(built.success).toBe(true);
	const bare = createContext({ module: { exports: {} } });
	runInContext(
		`(function (exports, module) {${await built.outputs[0]!.text()}\n})({}, module)`,
		bare,
	);
	const alone = (
		bare.module as {
			exports: {
				block: typeof block;
				meshOf: typeof meshOf;
				districts: typeof districts;
			};
		}
	).exports;
	const mesh = alone.meshOf(alone.block(alone.districts.midtown, 3), "far");
	expect(Array.from(mesh.position)).toEqual(
		Array.from(meshOf(block(districts.midtown, 3), "far").position),
	);
});
