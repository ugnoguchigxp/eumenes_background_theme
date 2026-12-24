/** The buildings as they were surveyed in 2014, and those that were finished by the end of 2016. */
import type { BuildingKind } from "../../src/algorithms/manhattan";
import {
	areaOf,
	cornersKept,
	Finder,
	fromDegrees,
	metres,
	middleOf,
	placeOf,
	simpler,
	type Point,
	type Ring,
} from "./flat";
import { areas, modelsOf, rowsOf } from "./sources";

export type Outline = { coordinates: number[][][][] };
export type SurveyedRoof = {
	ring: Ring;
	/** Of each corner, over the sea. */
	heights: number[];
	/** The highest. */
	top: number;
	level: boolean;
};
export type Surveyed = {
	bin: number;
	ground: number;
	roofs: SurveyedRoof[];
	year: number;
	kind: BuildingKind;
	floors: number;
};

const LAST = 2016;
/** What the first letter of a lot's building class makes of it. */
const kinds: Record<string, BuildingKind> = {
	A: "house",
	B: "house",
	S: "walkup",
	C: "walkup",
	D: "flats",
	R: "flats",
	H: "hotel",
	O: "office",
	L: "loft",
	E: "loft",
	F: "loft",
	K: "shop",
	G: "shop",
};

const kindOf = (letters = ""): BuildingKind =>
	kinds[letters[0] ?? ""] ?? "public";

/** Metres up to which a tower fills its lot. */
const PODIUM = 26;
/** What of its lot a new tower goes up on, if not on all of it: about what the law lets it, and floors of a common size. */
function towerOf(ring: Ring, high: number, kind: BuildingKind) {
	const area = Math.abs(areaOf(ring));
	const most = kind === "office" ? area * 0.6 : Math.min(area * 0.45, 950);
	if (high < PODIUM * 2.3 || area < 1000) return;
	const [x, z] = middleOf(ring);
	const small = Math.sqrt(most / area);
	return ring.map(([px, pz]): Point => [
		x + (px - x) * small,
		z + (pz - z) * small,
	]);
}

/** A roof in as few corners as show it. */
function roofOf(ring: Ring, heights: number[]): SurveyedRoof | undefined {
	const top = Math.max(...heights);
	const level = top - Math.min(...heights) < 0.35;
	const keep = level ? cornersKept(ring, 0.25) : [...ring.keys()];
	const own = keep.map((i) => ring[i]!);
	const area = areaOf(own);
	if (own.length < 3 || Math.abs(area) < 2) return;
	const at = area > 0 ? keep : keep.toReversed();
	return {
		ring: at.map((i) => ring[i]!),
		heights: at.map((i) => heights[i]!),
		top,
		level,
	};
}

/** Reads the buildings out of the text of a CityGML file: of each only its roofs and its lowest ground. */
function* modelled(text: Buffer) {
	const begin = "<bldg:Building ";
	for (let i = text.indexOf(begin); i >= 0;) {
		const end = text.indexOf("</bldg:Building>", i);
		const own = text.toString("latin1", i, end);
		i = text.indexOf(begin, end);
		const bin = Number(/name="BIN">\s*<gen:value>(\d+)/.exec(own)?.[1] ?? 0);
		// (A building's number begins with its borough's.)
		if (Math.floor(bin / 1e6) !== 1) continue;
		let ground = Infinity;
		const roofs: SurveyedRoof[] = [];
		const faces = /<bldg:(Roof|Ground)Surface [\s\S]*?<\/bldg:\1Surface>/g;
		for (const [face, sort] of own.matchAll(faces))
			for (const [, list] of face.matchAll(
				/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]*)</g,
			)) {
				const numbers = list!.trim().split(/\s+/).map(Number);
				const ring: Ring = [];
				const heights: number[] = [];
				// (Its last corner is its first again.)
				for (let k = 0; k < numbers.length - 3; k += 3) {
					ring.push(placeOf(numbers[k]!, numbers[k + 1]!));
					heights.push(metres(numbers[k + 2]!));
				}
				if (sort === "Ground") ground = Math.min(ground, ...heights);
				else {
					const roof = roofOf(ring, heights);
					if (roof) roofs.push(roof);
				}
			}
		if (roofs.length && Number.isFinite(ground)) yield { bin, ground, roofs };
	}
}

export async function surveyed(): Promise<Surveyed[]> {
	const [facts, lots, recent] = await Promise.all([
		rowsOf<{ bin: string; y?: string; bbl?: string }>("facts"),
		rowsOf<{ bbl: string; bldgclass?: string; numfloors?: string }>("lots"),
		rowsOf<{ bin: string; y: string; h?: string; e?: string; g?: Outline }>(
			"recent",
		),
	]);
	const factOf = new Map(facts.map((fact) => [Number(fact.bin), fact]));
	const lotOf = new Map(lots.map((lot) => [Math.round(Number(lot.bbl)), lot]));
	const found = new Map<number, { ground: number; roofs: SurveyedRoof[] }>();
	for (const area of areas)
		for (const { bin, ground, roofs } of modelled(await modelsOf(area))) {
			const own = found.get(bin);
			// (A million and nothing: numbers of those that have none. The two areas hold no building twice.)
			if (bin % 1e6 === 0) found.set(-found.size - 1, { ground, roofs });
			else if (own) {
				own.ground = Math.min(own.ground, ground);
				own.roofs.push(...roofs);
			} else found.set(bin, { ground, roofs });
		}
	const highest = (roofs: SurveyedRoof[]) =>
		Math.max(...roofs.map(({ top }) => top));

	// What was not yet there in 2014, or not yet up. Of these only the outline at the ground and the height are known.
	const news = new Map<number, SurveyedRoof[]>();
	let raised = 0;
	const latest = recent
		.flatMap(({ bin, h, e, g }) => {
			const high = metres(Number(h ?? 0));
			const own = found.get(Number(bin));
			if (!g || !(high > 3)) return [];
			if (own && highest(own.roofs) - own.ground > high * 0.75) return [];
			const ground = own?.ground ?? metres(Number(e ?? 0));
			const rings = g.coordinates.map(([outer]) =>
				simpler(outer!.slice(0, -1).map(fromDegrees), 0.25),
			);
			return [{ bin: Number(bin), high, ground, rings, grown: !!own }];
		})
		.toSorted((a, b) => areaOf(b.rings[0]!) ** 2 - areaOf(a.rings[0]!) ** 2);
	const towers: { x: number; z: number; high: number }[] = [];
	for (const { bin, high, ground, rings, grown } of latest) {
		const { bbl } = factOf.get(bin) ?? {};
		const kind = kindOf(lotOf.get(Number(bbl))?.bldgclass);
		const [x, z] = middleOf(rings[0]!);
		// (Two numbers for one tower: it stands on the larger piece alone.)
		const twin = towers.some(
			(own) =>
				high > 100 &&
				Math.abs(own.high - high) < 0.5 &&
				Math.hypot(own.x - x, own.z - z) < 70,
		);
		const roofs = rings.flatMap((ring) => {
			const flat = (own: Ring, top: number) => {
				const roof = roofOf(
					own,
					own.map(() => ground + top),
				);
				return roof ? [roof] : [];
			};
			if (twin) return flat(ring, Math.min(high, PODIUM));
			const plate = towerOf(ring, high, kind);
			if (!plate) return flat(ring, high);
			return [...flat(ring, PODIUM), ...flat(plate, high)];
		});
		if (!roofs.length) continue;
		towers.push({ x, z, high });
		if (grown) raised++;
		found.set(bin, { ground, roofs });
		news.set(bin, roofs);
	}
	// What stood in their place is gone.
	const above = new Finder([...news.values()].flat());
	let gone = 0;
	for (const [bin, { roofs }] of found) {
		if (news.has(bin)) continue;
		const [x, z] = middleOf(
			roofs.reduce((a, b) => (areaOf(b.ring) > areaOf(a.ring) ? b : a)).ring,
		);
		if (above.at(x, z).next().done) continue;
		found.delete(bin);
		gone++;
	}
	console.log(
		`${found.size} buildings: ${news.size - raised} new since the survey, ${raised} grown, ${gone} gone`,
	);

	/** The highest of each lot, which its count of floors is of. */
	const tallest = new Map<string, number>();
	const highOf = (own: { ground: number; roofs: SurveyedRoof[] }) =>
		highest(own.roofs) - own.ground;
	for (const [bin, own] of found) {
		const bbl = factOf.get(bin)?.bbl;
		if (bbl) tallest.set(bbl, Math.max(tallest.get(bbl) ?? 0, highOf(own)));
	}
	return [...found].map(([bin, own]) => {
		const { y, bbl } = factOf.get(bin) ?? {};
		const lot = lotOf.get(Number(bbl));
		const high = highOf(own);
		const counted = Math.round(Number(lot?.numfloors ?? 0));
		const storey = high / counted;
		const year = Number(y ?? 0);
		return {
			bin,
			...own,
			// (A year past the survey is of what came later in its place.)
			year: year > LAST ? 0 : year,
			kind: kindOf(lot?.bldgclass),
			floors:
				bbl && high > tallest.get(bbl)! - 1 && storey > 2.6 && storey < 6
					? counted
					: 0,
		};
	});
}
