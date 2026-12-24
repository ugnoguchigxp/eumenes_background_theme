/** Packs the island into the one file that `readCity` reads (../../src/algorithms/manhattan/city.ts). */
import {
	buildingKinds,
	MARK,
	outlines,
	STEP,
	type Face,
} from "../../src/algorithms/manhattan";
import {
	areaOf,
	Finder,
	fromDegrees,
	holds,
	metres,
	middleOf,
	offEdge,
	simpler,
	type Point,
	type Ring,
} from "./flat";
import { counties, farWaters, rowsOf } from "./sources";
import {
	surveyed,
	type Outline,
	type Surveyed,
	type SurveyedRoof,
} from "./survey";

class Writer {
	private readonly out: number[] = [];
	byte(v: number) {
		this.out.push(v);
	}
	count(v: number) {
		if (!Number.isSafeInteger(v) || v < 0) throw new Error(`no count: ${v}`);
		while (v > 127) {
			this.out.push((v % 128) + 128);
			v = Math.floor(v / 128);
		}
		this.out.push(v);
	}
	signed(v: number) {
		this.count(v < 0 ? -v * 2 - 1 : v * 2);
	}
	ring(ring: Ring, step: number, from: [number, number]) {
		for (const [x, z] of ring) {
			const [a, b] = [Math.round(x / step), Math.round(z / step)];
			this.signed(a - from[0]);
			this.signed(b - from[1]);
			from[0] = a;
			from[1] = b;
		}
	}
	bytes() {
		return Uint8Array.from(this.out);
	}
}

/** The outlines of the city's tables, in as few corners as show them; what is smaller than `least` square metres is left out. */
function outlinesOf(
	rows: { g?: Outline }[],
	off: number,
	least: number,
	where: (at: Ring) => boolean = () => true,
) {
	return rows.flatMap(({ g }) =>
		(g?.coordinates ?? []).flatMap((rings) => {
			const [outer, ...holes] = rings.map((ring) =>
				simpler(ring.slice(0, -1).map(fromDegrees), off),
			);
			if (!outer || outer.length < 3 || Math.abs(areaOf(outer)) < least)
				return [];
			if (!where(outer)) return [];
			return [
				[
					outer,
					...holes.filter(
						(hole) => hole.length > 2 && Math.abs(areaOf(hole)) >= least,
					),
				],
			];
		}),
	);
}

/** The rings of each record of a shapefile. */
function* recordsOf(shapes: Buffer) {
	for (let at = 100; at < shapes.length;) {
		const own = at + 8;
		at = own + shapes.readInt32BE(at + 4) * 2;
		const [parts, points] = [
			shapes.readInt32LE(own + 36),
			shapes.readInt32LE(own + 40),
		];
		const base = own + 44 + parts * 4;
		yield Array.from({ length: parts }, (_, i): Ring => {
			const from = shapes.readInt32LE(own + 44 + i * 4);
			const to = i + 1 < parts ? shapes.readInt32LE(own + 48 + i * 4) : points;
			// (Its last corner is its first again.)
			return Array.from({ length: to - from - 1 }, (_, k) =>
				fromDegrees([
					shapes.readDoubleLE(base + (from + k) * 16),
					shapes.readDoubleLE(base + (from + k) * 16 + 8),
				]),
			);
		});
	}
}
/** The land across the rivers: the city's other boroughs, and the counties beyond it as far as one sees. */
async function beyond(boroughs: { borocode: string; g: Outline }[]) {
	const own = outlinesOf(
		boroughs.filter(({ borocode }) => borocode !== "1"),
		25,
		3e4,
	);
	const { shapes, table } = await counties();
	const [head, long] = [table.readUInt16LE(8), table.readUInt16LE(10)];
	const others: Ring[][] = [];
	let row = 0;
	for (const rings of recordsOf(shapes)) {
		const from = head + row++ * long;
		const [, state, county] =
			/^ (\d{2})(\d{3})/.exec(table.toString("latin1", from, from + long)) ??
			[];
		const inCity = ["005", "047", "061", "081", "085"];
		if (state !== "34" && (state !== "36" || inCity.includes(county!)))
			continue;
		for (const ring of rings) {
			if (Math.min(...ring.map(([x, z]) => Math.hypot(x, z))) > 32e3) continue;
			const plain = simpler(ring, 40);
			if (plain.length > 2 && Math.abs(areaOf(plain)) > 1e5)
				others.push([plain]);
		}
	}
	return [...own, ...others];
}
/** The rough outline of a county goes on to the border in the middle of the river: there its water is to go some way past it, so that no strip of land is left between. */
function pastBorder(ring: Ring, lands: Ring[][]): Ring {
	const way = Math.sign(areaOf(ring));
	return ring.map((at, i) => {
		// (Farther west lies the border between the two counties.)
		if (at[0] < -4200 || !lands.some(([outer]) => offEdge(outer!, at) < 90))
			return at;
		const [ax, az] = ring.at(i - 1)!;
		const [bx, bz] = ring[(i + 1) % ring.length]!;
		const long = Math.hypot(bx - ax, bz - az) || 1;
		return [
			at[0] + ((bz - az) / long) * way * 130,
			at[1] - ((bx - ax) / long) * way * 130,
		];
	});
}
/** The Hudson and what flows into it, as far as they lie across the state's border. */
async function inlets(lands: Ring[][]) {
	const all: Ring[][] = [];
	for (const shapes of await farWaters())
		for (const rings of recordsOf(shapes)) {
			const [outer, ...holes] = rings
				.map((ring) => simpler(ring, 12))
				.filter((ring) => ring.length > 2);
			if (!outer || Math.abs(areaOf(outer)) < 6e4) continue;
			if (Math.min(...outer.map(([x]) => Math.abs(x))) > 12e3) continue;
			all.push([
				pastBorder(outer, lands),
				...holes.filter((ring) => Math.abs(areaOf(ring)) > 5e3),
			]);
		}
	return all;
}

const CELL = 40;
/** The ground between the places it was measured at. */
function reliefOf(shores: Ring[][], spots: { at: Point; high: number }[]) {
	const all = shores.flatMap(([outer]) => outer!);
	const edge = (k: 0 | 1, pick: (...of: number[]) => number) =>
		all.reduce((a, p) => pick(a, p[k]), pick(all[0]![k]));
	const x = Math.floor(edge(0, Math.min) / CELL - 1) * CELL;
	const z = Math.floor(edge(1, Math.min) / CELL - 1) * CELL;
	const across = Math.ceil((edge(0, Math.max) - x) / CELL) + 2;
	const along = Math.ceil((edge(1, Math.max) - z) / CELL) + 2;
	const near: number[][] = Array.from({ length: across * along }, () => []);
	for (const { at, high } of spots) {
		const [i, k] = [
			Math.round((at[0] - x) / CELL),
			Math.round((at[1] - z) / CELL),
		];
		if (i >= 0 && k >= 0 && i < across && k < along)
			near[k * across + i]!.push(high);
	}
	// (The middle one, not the mean: some were measured on bridges.)
	const known = near.map((own) =>
		own.length ? own.toSorted((a, b) => a - b)[own.length >> 1]! : Number.NaN,
	);
	const height = Float64Array.from(known, (v) => (Number.isNaN(v) ? 8 : v));
	for (let round = 0; round < 600; round++)
		for (let k = 0; k < along; k++)
			for (let i = 0; i < across; i++) {
				const at = k * across + i;
				const mean =
					(height[k * across + Math.max(0, i - 1)]! +
						height[k * across + Math.min(across - 1, i + 1)]! +
						height[Math.max(0, k - 1) * across + i]! +
						height[Math.min(along - 1, k + 1) * across + i]!) /
					4;
				const own = known[at]!;
				height[at] = Number.isNaN(own) ? mean : own * 0.6 + mean * 0.4;
			}
	return {
		x,
		z,
		across,
		along,
		height: Float64Array.from(height, (v) => Math.max(1.2, v)),
	};
}

type Standing = {
	own: Surveyed;
	roof: SurveyedRoof;
	ring: Ring;
	heightAt: (x: number, z: number) => number;
};
/** The plane through a roof, by the three of its corners that span the most. */
function planeOf({ ring, heights, top, level }: SurveyedRoof) {
	if (level) return () => top;
	let [best, a, b, c] = [0, 0, 0, top];
	const [[x0, z0], h0] = [ring[0]!, heights[0]!];
	for (let i = 1; i < ring.length; i++)
		for (let k = i + 1; k < ring.length; k++) {
			const [ux, uz, uh] = [
				ring[i]![0] - x0,
				ring[i]![1] - z0,
				heights[i]! - h0,
			];
			const [vx, vz, vh] = [
				ring[k]![0] - x0,
				ring[k]![1] - z0,
				heights[k]! - h0,
			];
			const span = ux * vz - vx * uz;
			if (Math.abs(span) <= best) continue;
			best = Math.abs(span);
			a = (uh * vz - vh * uz) / span;
			b = (ux * vh - vx * uh) / span;
			c = h0 - a * x0 - b * z0;
		}
	return (x: number, z: number) => Math.min(top, a * x + b * z + c);
}

/** What of each building's walls is to be seen, and whether there are windows in it. */
function facesOf(
	{ own, roof, ring, heightAt }: Standing,
	base: number,
	all: Finder<Standing>,
) {
	return ring.map(([ax, az], i): Face => {
		const [bx, bz] = ring[(i + 1) % ring.length]!;
		const long = Math.hypot(bx - ax, bz - az);
		if (long < 0.05) return 2;
		// Going round to the right as seen from above, what is outside lies to the left.
		const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
		let [covered, beside] = [0, 0];
		for (const t of [0.12, 0.5, 0.88]) {
			const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
			const high = heightAt(x, z);
			let [cover, other] = [0, 0];
			for (const out of [0.35, 1.4])
				for (const next of all.at(x + nx * out, z + nz * out)) {
					if (next.roof === roof) continue;
					const up = next.heightAt(x + nx * out, z + nz * out);
					if (out < 1) cover = Math.max(cover, up);
					if (next.own !== own) other = Math.max(other, up);
				}
			if (cover > high - 0.3) covered++;
			if (other > base + (high - base) * 0.5) beside++;
		}
		return covered === 3 ? 2 : beside >= 2 ? 1 : 0;
	});
}

export async function packed() {
	const [boroughs, parks, waters, roads, decks, measured, buildings] =
		await Promise.all([
			rowsOf<{ borocode: string; g: Outline }>("boroughs"),
			rowsOf<{ g: Outline }>("parks"),
			rowsOf<{ g: Outline }>("waters"),
			rowsOf<{ g: Outline }>("roads"),
			rowsOf<{ g: Outline }>("decks"),
			rowsOf<{ g?: { coordinates: number[] }; e?: string }>("spots"),
			surveyed(),
		]);
	const shores = outlinesOf(
		boroughs.filter(({ borocode }) => borocode === "1"),
		0.8,
		800,
	);
	const ashore = ([x, z]: Point) =>
		shores.some(([outer]) => holds(outer!, x, z));
	const onLand = (ring: Ring) => ring.filter(ashore).length > ring.length * 0.6;
	/** How far it is to the shore. */
	const edge = (at: Point) =>
		Math.min(...shores.flat().map((ring) => offEdge(ring, at)));
	const across = await beyond(boroughs);
	const lands = {
		shores,
		beyond: across,
		inlets: await inlets(across),
		parks: outlinesOf(parks, 0.8, 250, onLand),
		// (The rivers are what is no land.)
		waters: outlinesOf(
			waters,
			0.8,
			250,
			(ring) => onLand(ring) && Math.abs(areaOf(ring)) < 6e5,
		),
		// (Tunnels and bridges are in the table too.)
		roads: outlinesOf(
			roads,
			0.4,
			40,
			(ring) => onLand(ring) && ring.every((at) => ashore(at) || edge(at) < 25),
		),
		// Those over the Harlem River and round Randall's Island: the great ones are made (bridges.ts).
		decks: outlinesOf(
			decks,
			1,
			1500,
			(ring) => middleOf(ring)[1] < -4500 && !ring.every(ashore),
		),
	};
	const relief = reliefOf(
		shores,
		measured.flatMap(({ g, e }) =>
			g && e
				? [{ at: fromDegrees(g.coordinates), high: metres(Number(e)) }]
				: [],
		),
	);

	const out = new Writer();
	out.count(MARK);
	out.signed(relief.x);
	out.signed(relief.z);
	out.count(CELL);
	out.count(relief.across);
	out.count(relief.along);
	let high = 0;
	for (const v of relief.height) {
		const own = Math.round(v / STEP);
		out.signed(own - high);
		high = own;
	}
	for (const [name, step] of outlines) {
		const from: [number, number] = [0, 0];
		out.count(lands[name].length);
		for (const rings of lands[name]) {
			out.count(rings.length);
			for (const ring of rings) {
				out.count(ring.length);
				out.ring(ring, step, from);
			}
		}
	}

	const standing = buildings.flatMap((own) =>
		own.roofs.map((roof): Standing => ({
			own,
			roof,
			ring: roof.ring,
			heightAt: planeOf(roof),
		})),
	);
	const all = new Finder(standing);
	const of = Map.groupBy(standing, ({ own }) => own);
	const placed = buildings.map((own) => {
		const [x, z] = middleOf(own.roofs[0]!.ring);
		return { own, tile: Math.floor(z / 60) * 1000 + Math.floor(x / 60) };
	});
	placed.sort((a, b) => a.tile - b.tile || a.own.bin - b.own.bin);
	out.count(standing.reduce((sum, { ring }) => sum + ring.length, 0));
	const from: [number, number] = [0, 0];
	out.count(placed.length);
	const count = { windows: 0, blind: 0, none: 0 };
	for (const { own } of placed) {
		const ground = Math.round(own.ground / STEP);
		const over = (v: number) => Math.max(0, Math.round(v / STEP) - ground);
		out.signed(ground);
		out.count(own.year);
		out.byte(buildingKinds.indexOf(own.kind));
		out.count(own.floors);
		out.count(own.roofs.length);
		for (const each of of.get(own)!) {
			const { roof, ring } = each;
			const middle = middleOf(ring);
			// It stands on the highest roof that it lies wholly within.
			let base = own.ground;
			for (const under of of.get(own)!)
				if (
					under.roof.level &&
					under.roof.top < roof.top - 0.3 &&
					under.roof.top > base &&
					ring.every(([x, z]) =>
						holds(
							under.ring,
							x + (middle[0] - x) * 0.06,
							z + (middle[1] - z) * 0.06,
						),
					)
				)
					base = under.roof.top;
			out.count(ring.length * 2 + (roof.level ? 0 : 1));
			out.count(over(roof.top));
			out.count(Math.min(over(base), over(roof.top)));
			out.ring(ring, STEP, from);
			if (!roof.level)
				for (const own of roof.heights) out.count(over(roof.top) - over(own));
			const faces = facesOf(each, base, all);
			for (const face of faces)
				count[(["windows", "blind", "none"] as const)[face]]++;
			for (let i = 0; i < faces.length; i += 5)
				out.byte(
					faces
						.slice(i, i + 5)
						.reduceRight((sum: number, face) => sum * 3 + face, 0),
				);
		}
	}
	const sizes = Object.entries(lands).map(
		([name, own]) =>
			`${name} ${own.length} (${own.flat().reduce((sum, r) => sum + r.length, 0)} corners)`,
	);
	console.log(
		`walls: ${JSON.stringify(count)}\n${sizes.join(", ")}\nground ${relief.across} x ${relief.along}, up to ${Math.max(...relief.height).toFixed(0)} m`,
	);
	return out.bytes();
}
