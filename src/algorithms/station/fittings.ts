/** Where all stands and hangs that a station is fitted out with: signs, lamps, clocks, benches and what is sold. Numbers alone. */
import type { P } from "../house/pieces";
import { GROUND, type Platform } from "./deck";
import { type Crossing, type Exits, type Lane, open } from "./exits";
import { takes } from "./furniture";
import { lightOf, STANDS } from "./lamps";
import type { Housed } from "./house";
import { APRON, inHouse, PAVED } from "./house";
import { lampsIn } from "./house-shape";
import { heightAt, type Shed } from "./shed";
import { hangs } from "./signs";
import type { StationAsked, Tell } from "./styles";

/** Its place is on the floor, or for what hangs its upper edge; heights count from the rails. `turn`: 0 looks to who watches. */
export type Fitting = {
	kind:
		| "name"
		| "plate"
		| "way"
		| "next"
		| "clock"
		| "lamp"
		| "post"
		| "bench"
		| "vending"
		| "kiosk"
		| "cart";
	on: number;
	x: number;
	y: number;
	z: number;
	turn: number;
	/** What hangs: how far up the roof is over it, at its left and its right. */
	up?: P;
	seed: number;
};
/** Lamps in a row along the platform, as what they light is lit: the first one, how far to the next, and how many more there are. */
export type Light = {
	x: number;
	y: number;
	z: number;
	apart: number;
	more: number;
	far: number;
};
/** What keeps one from the rails, along an edge: `turn` 0 has the rails before it. */
export type Doors = {
	on: number;
	x: P;
	z: number;
	turn: number;
	wall: boolean;
};
export type Fitted = { fittings: Fitting[]; lights: Light[]; doors: Doors[] };
type On = Shed & { on: number };

/** How far from a column's middle a plate on it is. */
const FACE = {
	iron: 0.1,
	timber: 0.08,
	rail: 0.15,
	concrete: 0.17,
	steel: 0.11,
	tube: 0.12,
} as const satisfies Record<Shed["bears"], number>;
/** So much is free under what hangs. */
const HEAD = 2.5;
/** Half the length of a lamp that hangs. */
export const LONG = { gas: 0.2, shade: 0.25, tube: 0.64, strip: 1.6 };
/** One goes by what stands on an island on so much at least. */
const BY = 1.5;

/** A platform with what stands and hangs on it so far, and how more is put there. */
function roomOn(
	on: number,
	{ x: ends, front, back, rails, high }: Platform,
	sheds: readonly On[],
	cleared: Exits["cleared"],
	gaps: Housed["gaps"],
	long: number,
	fittings: Fitting[],
	seed: number,
) {
	const own = sheds.filter((it) => it.on === on);
	const [island, mid, deep] = [
		rails.front && rails.back,
		(front + back) / 2,
		front - back,
	];
	const put = (
		kind: Fitting["kind"],
		x: number,
		y: number,
		z: number,
		turn = 0,
		up?: P,
	) =>
		fittings.push({
			kind,
			on,
			x,
			y: high + y,
			z,
			turn,
			...(up && { up }),
			seed: (seed * 3 + on * 31 + fittings.length * 7) % 1000,
		});
	const columns = own.flatMap(({ xs, zs }) =>
		xs.flatMap((x) => zs.map((z) => [x, z] as const)),
	);
	const busy = cleared.filter((it) => it.on === on).map(({ x }) => x);
	// (Nor may anything stand before the gates.)
	const taken: P[] = gaps.filter((it) => it.on === on).map(({ way }) => way);
	/** The place nearest to the one that is wanted where something fits that is so wide and so deep. */
	const stand = (
		kind: keyof typeof takes | "name" | "post",
		wanted: number,
		wide: number,
		thick: number,
		turned = 0,
	) => {
		const z = island
			? mid
			: rails.front
				? back + 0.3 + thick / 2
				: front - 0.3 - thick / 2;
		if ((island ? (deep - thick) / 2 : deep - thick - 0.3) < BY) return false;
		const hit = (x: number, [a, b]: P, more: number) =>
			x + wide / 2 + more > a && x - wide / 2 - more < b;
		for (let k = 0; k * 0.25 < long; k++)
			for (const x of k ? [wanted + k * 0.25, wanted - k * 0.25] : [wanted]) {
				if (x - wide / 2 < ends[0] + 0.8 || x + wide / 2 > ends[1] - 0.8)
					continue;
				if (busy.some((it) => hit(x, it, 0.1))) continue;
				if (taken.some((it) => hit(x, it, 0.35))) continue;
				if (
					columns.some(
						([at, along]) =>
							Math.abs(along - z) < thick / 2 + 0.2 &&
							hit(x, [at - 0.2, at + 0.2], 0.05),
					)
				)
					continue;
				taken.push([x - wide / 2, x + wide / 2]);
				put(kind, x, 0, z, (rails.front ? 0 : Math.PI) + turned);
				return true;
			}
		return false;
	};
	return {
		on,
		ends,
		front,
		back,
		rails,
		high,
		own,
		island,
		mid,
		deep,
		columns,
		busy,
		put,
		stand,
	};
}
type Room = ReturnType<typeof roomOn>;

/** What stands on the floor. */
function stood({ island, stand }: Room, asked: StationAsked, tell: Tell) {
	const { land, seen, long, signs } = asked;
	// The benches come first: people wait in the middle.
	for (let k = 0; k < asked.benches; k++) {
		const at =
			asked.benches === 1 ? 0 : ((k + 0.5) / asked.benches - 0.5) * 0.86;
		if (
			!stand(
				"bench",
				at * long,
				...takes.bench,
				// (Every other one looks to the rails behind, and never the one in the middle.)
				island && (k + (asked.benches >> 1)) % 2 ? Math.PI : 0,
			)
		) {
			tell("benches", "there is no room for all of them");
			break;
		}
	}
	if (signs !== "none") {
		const many = Math.max(1, Math.round(long / (land === "west" ? 40 : 30)));
		for (let k = 0; k < many; k++)
			stand(
				"name",
				(many === 1 ? 0.12 : 0.76 * (k / (many - 1) - 0.5)) * long,
				land === "west" ? 2.6 : 2,
				0.2,
			);
	}
	if (asked.kiosk && !stand("kiosk", 0.09 * long, ...takes.kiosk))
		tell("kiosk", "there is no room for one and a way past it");
	for (let k = 0; k < asked.vending; k++)
		if (!stand("vending", 0.16 * long + k * 1.2, ...takes.vending))
			tell("vending", "there is no room for one and a way past it");
	if (seen === "1900" && asked.size !== "halt")
		stand("cart", -0.17 * long, ...takes.cart);
}
/** What hangs somewhere: how far along the platform, and where across. */
type Hanging = { x: P; z: number }[];
/** Lamps under its roofs, and on posts where there is none. */
function lit(
	{ on, ends, high, own, island, mid, deep, busy, put, stand }: Room,
	lamp: Exclude<StationAsked["lamp"], "none">,
	lanes: readonly Lane[],
	fittings: readonly Fitting[],
	lights: Light[],
): Hanging {
	const hanging: Hanging = [];
	const { apart, far } = lightOf[lamp];
	for (const it of own) {
		const lane = lanes.find(
			(one) =>
				one.on === on &&
				!one.down &&
				Math.min(one.x, one.x - Math.sign(one.turn) * one.long) < it.to &&
				Math.max(one.x, one.x - Math.sign(one.turn) * one.long) > it.from,
		);
		const single = it.zs.length === 1 && Math.abs(it.zs[0]! - mid) < 0.5;
		const lines = lane
			? [lane.z + lane.wide / 2 + 0.55, lane.z - lane.wide / 2 - 0.55]
			: island && (deep > 5.5 || single)
				? [mid + deep * 0.24, mid - deep * 0.24]
				: [mid + (single ? 0.8 : 0)];
		// (They hang between the columns.)
		const each = Math.max(1, Math.round(apart / it.bay));
		const step = each * it.bay;
		const bays = it.xs.length;
		const many = bays > 1 ? Math.floor((bays - 2) / each) + 1 : 1;
		const spare = Math.floor((bays - 2 - (many - 1) * each) / 2);
		const first =
			it.from + it.bay * (bays > 1 ? 1 + spare : it.bay > 3 ? 0.76 : 0.5);
		const hung = lines.filter((z) => z < it.front - 0.35 && z > it.back + 0.35);
		let low = 9;
		for (const z of hung) {
			const roof = heightAt(it.line, z);
			const y = Math.min(
				roof - (lamp === "strip" ? 0.115 : 0.25),
				lamp === "gas" ? 2.35 : lamp === "strip" ? 3.4 : 2.95,
			);
			low = Math.min(low, y);
			for (let k = 0; k < many; k++) {
				const x = first + k * step;
				put("lamp", x, y, z, 0, [roof - y, roof - y]);
				hanging.push({ x: [x - LONG[lamp], x + LONG[lamp]], z });
			}
		}
		if (!hung.length) continue;
		const rows =
			hung.length > 1 && hung[0]! - hung[1]! > 5
				? hung
				: [hung.reduce((a, b) => a + b) / hung.length];
		for (const z of rows)
			lights.push({
				x: first,
				y: high + low - 0.1,
				z,
				apart: step,
				more: many - 1,
				far: far + (hung.length > rows.length ? 1.5 : 0),
			});
	}
	// Where there is no roof they stand on posts.
	const posts: number[] = [];
	const roofed = own
		.map(({ from, to }): P => [from, to])
		.concat(busy)
		.toSorted((a, b) => a[0] - b[0]);
	let from = ends[0];
	for (const [a, b] of [...roofed, [ends[1], ends[1]] as const]) {
		const room = a - from;
		const many = room < 7 ? 0 : Math.max(1, Math.round(room / 15));
		for (let k = 0; k < many; k++) posts.push(from + (room * (k + 0.5)) / many);
		from = Math.max(from, b);
	}
	for (const x of posts) {
		if (!stand("post", x, 0.4, 0.4)) continue;
		const it = fittings.at(-1)!;
		lights.push({
			x: it.x,
			y: high + STANDS,
			z: it.z + (it.turn ? -0.4 : 0.4),
			apart: 1,
			more: 0,
			far: far + 2.5,
		});
	}
	return hanging;
}
/** Signs and clocks that hang across the way, between the columns and the lamps, and plates on the columns. */
function signed(
	{ on, rails, own, mid, columns, busy, put }: Room,
	hanging: Hanging,
	asked: StationAsked,
	lanes: readonly Lane[],
) {
	const { land, seen, long, signs } = asked;
	/** The roof over a place, if there is one there. */
	const under = (x: number, z: number) => {
		const it = own.find(
			(it) =>
				x > it.from + 0.3 && x < it.to - 0.3 && z < it.front && z > it.back,
		);
		return it && heightAt(it.line, z);
	};
	/** Hangs what is so wide and so high across the way, near to where it is wanted: between the columns and the lamps. */
	const hang = (
		kind: "way" | "next" | "clock",
		wanted: number,
		[wide, tall]: P,
		most = 3.5,
	) => {
		const reach = wide * 0.37;
		for (let k = 0; k * 0.25 <= most; k++)
			for (const x of k ? [wanted + k * 0.25, wanted - k * 0.25] : [wanted]) {
				const [a, b] = [under(x, mid + reach), under(x, mid - reach)];
				const top = Math.min(a ?? 0, b ?? 0) - 0.06;
				if (top < HEAD - 0.12 + tall) continue;
				const hit = (z: number) => Math.abs(z - mid) < wide / 2 + 0.25;
				if (
					hanging.some(
						(it) => hit(it.z) && x > it.x[0] - 0.4 && x < it.x[1] + 0.4,
					)
				)
					continue;
				if (columns.some(([at, z]) => hit(z) && Math.abs(at - x) < 0.45))
					continue;
				const y = Math.min(top, HEAD + 0.12 + tall);
				put(kind, x, y, mid, Math.PI / 2, [a! - y, b! - y]);
				hanging.push({ x: [x - 1, x + 1], z: mid });
				return;
			}
	};
	const size = { way: hangs.way[seen], next: hangs.next[seen] };
	if (signs !== "none") {
		for (const { x, turn, down, long: far } of lanes.filter(
			(it) => it.on === on,
		)) {
			const up = -Math.sign(turn);
			if (size.way)
				hang("way", down ? x + up * (far + 1.5) : x - up * 1.5, size.way, 1.2);
		}
		if (size.way) hang("way", -0.3 * long, size.way);
		const free = (at: number) =>
			!busy.some(([a, b]) => at > a - 0.6 && at < b + 0.6);
		for (const at of asked.size === "great" ? [-0.12, 0.2] : [-0.12])
			if (size.next && free(at * long)) hang("next", at * long, size.next);
		// Plates on the columns, each looking to the rails that are nearer to it.
		for (const it of own) {
			for (const [k, x] of it.xs.entries()) {
				if (k % 2 !== (land === "west" ? 1 : 0) && it.xs.length > 1) continue;
				const out = FACE[it.bears];
				// (Under the braces, if there are any.)
				const low = it.bears === "timber" ? -0.25 : 0;
				if (rails.front && it.zs.length)
					put("plate", x, low, Math.max(...it.zs) + out);
				if (rails.back && it.zs.length)
					put("plate", x, low, Math.min(...it.zs) - out, Math.PI);
			}
		}
	}
	for (let k = 0; k < asked.clock; k++) {
		hang(
			"clock",
			(asked.clock === 1 ? 0.045 : k ? 0.24 : -0.22) * long,
			[0.6, 0.7],
			6,
		);
	}
}
/** Lamps over the rails and under them, and the light of those in the houses. */
function litBetween(
	{ land, built, lamp }: StationAsked,
	crossings: readonly Crossing[],
	houses: Housed["houses"],
	fittings: Fitting[],
	lights: Light[],
) {
	if (lamp === "none") return;
	// (Wherever there is a ceiling to hang a lamp from.)
	for (const { kind, x, z, level } of crossings) {
		if (kind === "bridge" && open.has(`${land} ${built}`)) continue;
		const room = z[1] - z[0];
		const many = Math.max(1, Math.round(room / 4.5));
		const [roof, y] =
			kind === "over" ? [3.3, 2.95] : [2.42, lamp === "gas" ? 1.98 : 2.2];
		for (let k = 0; k < many; k++) {
			const at = z[0] + (room * (k + 0.5)) / many;
			// (A passage has lamps in its ceiling: ./crossings.ts.)
			if (kind !== "passage")
				fittings.push({
					kind: "lamp",
					on: -1,
					x,
					y: level + y,
					z: at,
					turn: Math.PI / 2,
					up: [roof - y, roof - y],
					seed: 0,
				});
			if (k % 2 === 0)
				lights.push({
					x,
					y: level + y - 0.1,
					z: many > 1 ? at + room / many / 2 : at,
					apart: 1,
					more: 0,
					far: lightOf[lamp].far,
				});
		}
	}
	for (const house of houses)
		for (const [k, at] of lampsIn(house).entries()) {
			// (Of the two at the door one gives light for both.)
			if (k === 4) continue;
			const [x, y, z] = inHouse(
				house,
				k === 3 ? [(house.door[0] + house.door[1]) / 2, at[1], at[2]] : at,
			);
			lights.push({ x, y: y - 0.1, z, apart: 1, more: 0, far: 7.5 });
		}
}
/** The place before a house: benches to both sides of its steps, and lamps on posts further out. */
function beforeHouses(
	lamp: StationAsked["lamp"],
	houses: Housed["houses"],
	fittings: Fitting[],
	lights: Light[],
	seed: number,
) {
	for (const [k, house] of houses.entries())
		for (const s of [-1, 1]) {
			const out = (kind: "bench" | "post", x: number, z: number) => {
				const [px, , pz] = inHouse(house, [x, 0, z]);
				fittings.push({
					kind,
					on: -1,
					x: px,
					y: GROUND + PAVED,
					z: pz,
					turn: house.turn + Math.PI,
					seed: (seed * 5 + k * 17 + s * 3 + 40) % 1000,
				});
				return [px, pz] as const;
			};
			// (Before a great house not far from its steps.)
			const beside = Math.min(house.wide / 2 - 1.5, house.door[1] + 4.2);
			out("bench", s * beside, -house.deep - APRON - 0.8);
			if (lamp === "none") continue;
			const [x, z] = out(
				"post",
				s * (house.wide / 2 + 1.6),
				-house.deep - APRON - 5,
			);
			lights.push({
				x,
				y: GROUND + STANDS,
				z,
				apart: 1,
				more: 0,
				far: lightOf[lamp].far + 3.5,
			});
		}
}

export function fittedOut(
	asked: StationAsked,
	platforms: readonly Platform[],
	sheds: readonly On[],
	cleared: Exits["cleared"],
	{
		lanes,
		crossings,
		gaps,
		houses,
	}: { lanes: readonly Lane[]; crossings: readonly Crossing[] } & Pick<
		Housed,
		"gaps" | "houses"
	>,
	seed: number,
	tell: Tell,
): Fitted {
	const fittings: Fitting[] = [];
	const lights: Light[] = [];
	const doors: Doors[] = [];
	const { long, lamp } = asked;
	for (const [on, platform] of platforms.entries()) {
		const room = roomOn(
			on,
			platform,
			sheds,
			cleared,
			gaps,
			long,
			fittings,
			seed,
		);
		stood(room, asked, tell);
		signed(
			room,
			lamp === "none" ? [] : lit(room, lamp, lanes, fittings, lights),
			asked,
			lanes,
		);
		const { ends, front, back, rails } = room;
		if (asked.platformDoors !== "none") {
			const x: P = [ends[0] + 1.5, ends[1] - 1.5];
			const wall = asked.platformDoors === "wall";
			if (rails.front) doors.push({ on, x, z: front - 0.24, turn: 0, wall });
			if (rails.back)
				doors.push({ on, x, z: back + 0.24, turn: Math.PI, wall });
		}
	}
	litBetween(asked, crossings, houses, fittings, lights);
	beforeHouses(lamp, houses, fittings, lights, seed);
	return { fittings, lights, doors };
}
