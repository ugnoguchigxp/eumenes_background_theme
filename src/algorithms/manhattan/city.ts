/** The island as it was surveyed: a file of numbers, read into places and heights. */
import { counted } from "../limits";

/** What a building is for. */
export const buildingKinds = [
	"house",
	"walkup",
	"flats",
	"hotel",
	"office",
	"loft",
	"shop",
	"public",
] as const;
export type BuildingKind = (typeof buildingKinds)[number];

/** What stands along one edge of a roof: a wall with windows (0), one right at a neighbour's (1), or nothing that is ever seen (2). */
export type Face = 0 | 1 | 2;

/** One roof, and what is under it down to `base`. */
export type Roof = {
	/** Its corners: from which on in `City.corners`, and how many. They go round to the right as seen from above. */
	from: number;
	count: number;
	/** Metres over the ground of its building: the highest corner, and what it stands on. */
	top: number;
	base: number;
	/** Whether all its corners are as high as the highest. */
	level: boolean;
};
export type CityBuilding = {
	/** Metres over the sea, where it is lowest. */
	ground: number;
	/** The year it was built, or 0 if nobody knows. */
	year: number;
	kind: BuildingKind;
	/** 0 if nobody knows. */
	floors: number;
	roofs: Roof[];
};
/** An outline: the outer ring first, then what is cut out of it. x and z by turns. */
export type Outline = Float32Array[];
/** Heights at the corners of squares: x along a row, z from row to row. */
export type Relief = {
	x: number;
	z: number;
	metres: number;
	across: number;
	along: number;
	height: Float32Array;
};
export type City = {
	buildings: CityBuilding[];
	/** Of every roof's corners: x and z, how high they are over the ground of their building, and the `Face` of the edge from each to the next. */
	corners: { place: Float32Array; high: Float32Array; face: Uint8Array };
	/** The ground, in metres over the sea. */
	relief: Relief;
	/** Manhattan and the islands beside it, and the land on the other shores. */
	shores: Outline[];
	beyond: Outline[];
	/** Water that lies over that land's rough outline. */
	inlets: Outline[];
	parks: Outline[];
	waters: Outline[];
	roads: Outline[];
	/** Bridges over the Harlem River. */
	decks: Outline[];
};

/** What the file begins with. */
export const MARK = 0x4e594d31;
/** Metres to one step: of places near and far, and of heights. */
export const STEP = 0.1;
export const FAR_STEP = 10;
/** Which outlines the file holds, in turn, and in what steps. */
export const outlines = [
	["shores", STEP],
	["beyond", FAR_STEP],
	["inlets", 1],
	["parks", STEP],
	["waters", STEP],
	["roads", STEP],
	["decks", STEP],
] as const;

/** Whole numbers one after another, small ones in few bytes. */
class Reader {
	private at = 0;
	constructor(private readonly bytes: Uint8Array) {}
	byte() {
		const own = this.bytes[this.at++];
		if (own === undefined)
			throw new RangeError("the city's file ends too soon");
		return own;
	}
	count() {
		let [sum, scale] = [0, 1];
		for (;;) {
			const own = this.byte();
			sum += (own & 127) * scale;
			if (own < 128) return sum;
			scale *= 128;
		}
	}
	signed() {
		const own = this.count();
		return own % 2 ? -(own + 1) / 2 : own / 2;
	}
	/** Corners, each told from the one before it. */
	ring(
		count: number,
		step: number,
		from: [number, number],
		into: Float32Array,
		at: number,
	) {
		for (let i = 0; i < count; i++) {
			from[0] += this.signed();
			from[1] += this.signed();
			into[at + i * 2] = from[0] * step;
			into[at + i * 2 + 1] = from[1] * step;
		}
	}
	end() {
		if (this.at !== this.bytes.length)
			throw new RangeError("the city's file goes on past its end");
	}
}

/** Reads what `scripts/manhattan.ts` has written. */
export function readCity(bytes: Uint8Array): City {
	const reader = new Reader(bytes);
	if (reader.count() !== MARK)
		throw new RangeError("this is no file of the city");
	const relief: Relief = {
		x: reader.signed(),
		z: reader.signed(),
		metres: reader.count(),
		across: reader.count(),
		along: reader.count(),
		height: new Float32Array(),
	};
	counted("relief.metres", relief.metres, 1, 1000);
	counted("relief.across", relief.across, 2, 4096);
	counted("relief.along", relief.along, 2, 4096);
	relief.height = new Float32Array(relief.across * relief.along);
	let high = 0;
	for (let i = 0; i < relief.height.length; i++)
		relief.height[i] = (high += reader.signed()) * STEP;

	const lands = Object.fromEntries(
		outlines.map(([name, step]) => {
			const from: [number, number] = [0, 0];
			const all = Array.from({ length: reader.count() }, () =>
				Array.from({ length: reader.count() }, () => {
					const count = reader.count();
					const ring = new Float32Array(count * 2);
					reader.ring(count, step, from, ring, 0);
					return ring;
				}),
			);
			return [name, all];
		}),
	) as Record<(typeof outlines)[number][0], Outline[]>;

	const total = reader.count();
	const corners = {
		place: new Float32Array(total * 2),
		high: new Float32Array(total),
		face: new Uint8Array(total),
	};
	const from: [number, number] = [0, 0];
	let next = 0;
	const buildings = Array.from({ length: reader.count() }, () => {
		const ground = reader.signed() * STEP;
		const year = reader.count();
		const kind = buildingKinds[reader.byte()];
		if (!kind) throw new RangeError("a building of no known kind");
		const floors = reader.count();
		const roofs = Array.from({ length: reader.count() }, () => {
			const own = reader.count();
			const level = own % 2 === 0;
			const count = Math.floor(own / 2);
			if (count < 3 || next + count > total)
				throw new RangeError("a roof with too few corners, or too many");
			const top = reader.count();
			const roof: Roof = {
				from: next,
				count,
				top: top * STEP,
				base: reader.count() * STEP,
				level,
			};
			reader.ring(count, STEP, from, corners.place, next * 2);
			for (let i = 0; i < count; i++)
				corners.high[next + i] = (level ? top : top - reader.count()) * STEP;
			for (let i = 0; i < count; i += 5) {
				let five = reader.byte();
				for (let k = i; k < Math.min(count, i + 5); k++) {
					corners.face[next + k] = five % 3;
					five = Math.floor(five / 3);
				}
			}
			next += count;
			return roof;
		});
		if (!roofs.length) throw new RangeError("a building without a roof");
		return { ground, year, kind, floors, roofs };
	});
	reader.end();
	if (next !== total) throw new RangeError("corners that belong to no roof");
	return { buildings, corners, relief, ...lands };
}

/** Whether a place lies within an outline, and in none of its holes. */
export function isWithin(
	rings: readonly ArrayLike<number>[],
	x: number,
	z: number,
) {
	let within = false;
	for (const ring of rings)
		for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
			const az = ring[j + 1]!;
			const bz = ring[i + 1]!;
			if (az > z === bz > z) continue;
			const ax = ring[j]!;
			if (x < ax + ((ring[i]! - ax) * (z - az)) / (bz - az)) within = !within;
		}
	return within;
}

/** The ground's height at a place, along the slopes of the squares' two halves; past its edge that of the edge. */
export function groundAt(
	{ x, z, metres, across, along, height }: Relief,
	px: number,
	pz: number,
) {
	const u = Math.min(across - 1.0001, Math.max(0, (px - x) / metres));
	const v = Math.min(along - 1.0001, Math.max(0, (pz - z) / metres));
	const [i, k] = [Math.floor(u), Math.floor(v)];
	const [a, b] = [u - i, v - k];
	const at = k * across + i;
	const [h00, h10, h01, h11] = [
		height[at]!,
		height[at + 1]!,
		height[at + across]!,
		height[at + across + 1]!,
	];
	return a + b <= 1
		? h00 + (h10 - h00) * a + (h01 - h00) * b
		: h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
