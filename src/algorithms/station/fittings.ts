/** Where all stands and hangs that a station is fitted out with: signs, lamps, clocks, benches and what is sold. Numbers alone. */
import type { P } from "../house/pieces";
import { clearUnder } from "./clear";
import { GROUND, type Platform } from "./deck";
import { type Crossing, type Exits, type Lane, open } from "./exits";
import { takes } from "./furniture";
import { lightOf, STANDS } from "./lamps";
import type { Housed } from "./house";
import { APRON, inHouse, PAVED } from "./house";
import { lampsIn } from "./house-shape";
import { heightAt, pierWide, type Shed } from "./shed";
import { hangs, nameBoards, signsOf } from "./signs";
import type { StationAsked, Tell } from "./styles";

/** Its place is on the floor, or for what hangs its upper edge; heights count from the rails. `turn`: 0 looks to who watches. */
export type Fitting = {
	kind:
		| "name"
		/** The same, but that it hangs. */
		| "board"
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
	rail: 0.22,
	concrete: 0.21,
	steel: 0.11,
	tube: 0.12,
} as const satisfies Record<Shed["bears"], number>;
/** And how much lower than on the others. */
const LOWER: Partial<Record<Shed["bears"], number>> = {
	timber: -0.25,
	rail: -0.3,
};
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

/** Where along a platform one looks for the station's name. */
const namesAlong = ({ land, long }: StationAsked) => {
	const many = Math.max(1, Math.round(long / (land === "west" ? 40 : 30)));
	return Array.from(
		{ length: many },
		(_, k) => (many === 1 ? 0.12 : 0.76 * (k / (many - 1) - 0.5)) * long,
	);
};
const standName = ({ stand }: Room, at: number, land: StationAsked["land"]) =>
	stand("name", at, land === "west" ? 2.6 : 2, 0.2);
/** What stands on the floor. */
function stood(room: Room, asked: StationAsked, tell: Tell) {
	const { island, stand } = room;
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
	// (Of those that hang one knows only later whether there is a place for them.)
	if (signs !== "none" && asked.nameBoards !== "hung")
		for (const at of namesAlong(asked)) standName(room, at, land);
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
/** How high the roof over a place is, if there is one there. */
const roofOver = (own: readonly On[], x: number, z: number) => {
	const it = own.find(
		(it) => x > it.from + 0.3 && x < it.to - 0.3 && z < it.front && z > it.back,
	);
	return it && heightAt(it.line, z);
};
/** Boards with the name that hang along the platform, clear of all that holds its roof up; one that has no place stands, if there would be none otherwise. */
function namesHung(
	room: Room,
	hanging: Hanging,
	/** Where along it something hangs across the way. */
	across: readonly P[],
	asked: StationAsked,
	tell: Tell,
) {
	const { rails, own, mid, deep, busy, put } = room;
	const { land } = asked;
	const size = nameBoards[land][signsOf(asked)];
	const clear = clearUnder(own);
	/** Hangs a board with the name along the platform, near to where it is wanted: whether there is a place for it. */
	const hangName = (wanted: number, [wide, tall]: P) => {
		const half = wide / 2;
		const zs = [0, 0.55, -0.55, 0.9, -0.9, 1.3, -1.3]
			.map((off) => mid + (rails.front ? off : -off))
			.filter((z) => Math.abs(z - mid) < deep / 2 - 0.6);
		for (let k = 0; k <= 16; k++)
			for (const x of k ? [wanted + k * 0.25, wanted - k * 0.25] : [wanted])
				for (const z of zs) {
					const roof = Math.min(
						roofOver(own, x - half, z) ?? 0,
						roofOver(own, x + half, z) ?? 0,
					);
					const top = roof - 0.08;
					const hit = ([a, b]: P, more: number) =>
						x + half + more > a && x - half - more < b;
					if (
						top < HEAD - 0.14 + tall ||
						busy.some((it) => hit(it, 0.1)) ||
						across.some((it) => hit(it, 0)) ||
						hanging.some((it) => Math.abs(it.z - z) < 0.3 && hit(it.x, 0.15))
					)
						continue;
					const y = Math.min(top, HEAD + 0.1 + tall);
					const [from, to] = [y - tall - 0.05, y + 0.02];
					if (
						!clear([
							[x - half - 0.05, from, z - 0.12],
							[x + half + 0.05, to, z + 0.12],
						])
					)
						continue;
					put("board", x, y, z, rails.front ? 0 : Math.PI, [
						roof - y,
						roof - y,
					]);
					hanging.push({ x: [x - half, x + half], z });
					return true;
				}
		return false;
	};
	const along = namesAlong(asked);
	// (Between those that stand, where there are both.)
	const places =
		asked.nameBoards === "hung"
			? along
			: along.length > 1
				? along.slice(1).map((at, k) => (at + along[k]!) / 2)
				: along.map((at) => at - 0.24 * asked.long);
	let hung = 0;
	for (const at of places)
		if (hangName(at, size)) hung++;
		else if (asked.nameBoards === "hung") standName(room, at, land);
	if (!hung)
		tell(
			"nameBoards",
			"there is no roof high enough to hang one from",
			"standing",
		);
}
/** Signs and clocks that hang across the way, between the columns and the lamps, and plates on the columns. */
function signed(
	room: Room,
	hanging: Hanging,
	asked: StationAsked,
	lanes: readonly Lane[],
	tell: Tell,
) {
	const { on, rails, own, mid, columns, busy, put } = room;
	const { land, long, signs } = asked;
	const seen = signsOf(asked);
	/** Where along it something hangs across the way. */
	const across: P[] = [];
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
				const [a, b] = [
					roofOver(own, x, mid + reach),
					roofOver(own, x, mid - reach),
				];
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
				across.push([x - 0.6, x + 0.6]);
				return;
			}
	};
	const cross = { way: hangs.way[seen], next: hangs.next[seen] };
	if (signs !== "none") {
		for (const { x, turn, down, long: far } of lanes.filter(
			(it) => it.on === on,
		)) {
			const up = -Math.sign(turn);
			if (cross.way)
				hang("way", down ? x + up * (far + 1.5) : x - up * 1.5, cross.way, 1.2);
		}
		if (cross.way) hang("way", -0.3 * long, cross.way);
		const free = (at: number) =>
			!busy.some(([a, b]) => at > a - 0.6 && at < b + 0.6);
		for (const at of asked.size === "great" ? [-0.12, 0.2] : [-0.12])
			if (cross.next && free(at * long)) hang("next", at * long, cross.next);
		// Plates on the columns, each looking to the rails that are nearer to it.
		for (const it of own) {
			for (const [k, x] of it.xs.entries()) {
				if (k % 2 !== (land === "west" ? 1 : 0) && it.xs.length > 1) continue;
				// (Under the braces, and before where bent rails begin to part.)
				const low = LOWER[it.bears] ?? 0;
				const out = (z: number) =>
					FACE[it.bears] +
					(it.bears === "concrete"
						? pierWide(it.zs.length, 2.4 / heightAt(it.line, z)) / 2 - 0.19
						: 0);
				const [far, near] = [Math.min(...it.zs), Math.max(...it.zs)];
				if (rails.front && it.zs.length) put("plate", x, low, near + out(near));
				if (rails.back && it.zs.length)
					put("plate", x, low, far - out(far), Math.PI);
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
	if (signs !== "none" && asked.nameBoards !== "standing")
		namesHung(room, hanging, across, asked, tell);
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
			tell,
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
