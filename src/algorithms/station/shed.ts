/**
 * The roof over a platform, in numbers: where its columns stand, and the line that its underside follows from the front to the back.
 * What does not hold up is put right here, and told.
 */
import type { P, Rgb } from "../house/pieces";
import type { V } from "../vector";
import type { Lasting, StationAsked, Tell } from "./styles";
import { paints } from "./values";

export type Shed = Pick<StationAsked, "bears" | "edge" | "cover"> & {
	roof: Exclude<StationAsked["roof"], "none" | "hall">;
	/** Along the platform, and where its columns stand along it and across it. */
	from: number;
	to: number;
	xs: readonly number[];
	zs: readonly number[];
	bay: number;
	/** Its edges, the first of them nearer to who watches; and its underside from there to the back, as z and height over the platform. */
	front: number;
	back: number;
	line: readonly P[];
	eave: number;
	pitch: number;
	/** Whether another one goes on from its left end, and from its right one. */
	joins: readonly [boolean, boolean];
	/** Whether a wall stands along its side without rails, behind its columns. */
	walled: boolean;
	paint: Rgb;
	seed: number;
};
export type Under = {
	front: number;
	back: number;
	/** Rails lie along these sides of the platform. */
	rails: { front: boolean; back: boolean };
};
/** Nobody walks by a column nearer to the rails than so. */
export const PASS = 1.5;
/** How far iron and wood may stand out over a single row of columns; steel and concrete go further. */
const REACH = {
	iron: 2.3,
	timber: 2,
	rail: 3,
	tube: 4.2,
	concrete: 4,
	steel: 4.6,
};

/** How wide a pier of concrete is across the platform, at so much of its height: it spreads to the roof, more so where it stands alone. */
export const pierWide = (rows: number, much: number) =>
	0.38 + ((rows === 1 ? 0.92 : 0.6) - 0.38) * much ** 1.8;
/** How high the underside is there. */
export function heightAt(line: readonly P[], z: number) {
	for (let i = 1; i < line.length; i++) {
		const [[z0, y0], [z1, y1]] = [line[i - 1]!, line[i]!];
		if (z <= z0 + 1e-6 && z >= z1 - 1e-6)
			return z0 === z1 ? y0 : y0 + ((y1 - y0) * (z0 - z)) / (z0 - z1);
	}
	return z > line[0]![0] ? line[0]![1] : line.at(-1)![1];
}

function lineOf(
	roof: Shed["roof"],
	[front, back]: P,
	middle: number,
	eave: number,
	pitch: number,
): P[] {
	const half = (front - back) / 2;
	const mid = (front + back) / 2;
	const round = (rise: (t: number) => number, steps = 10) =>
		Array.from({ length: steps + 1 }, (_, k): P => {
			const t = k / steps;
			return [front + (back - front) * t, eave + rise(t)];
		});
	switch (roof) {
		case "gable":
			return [
				[front, eave],
				[mid, eave + half * pitch],
				[back, eave],
			];
		case "lean":
			return [
				[front, eave],
				[back, eave + 2 * half * Math.max(0.12, pitch * 0.6)],
			];
		case "butterfly": {
			const rise = Math.max(0.12, pitch);
			if (rise < 0.16)
				return [
					[front, eave + (front - middle) * rise],
					[middle, eave],
					[back, eave + (middle - back) * rise],
				];
			// (Of thin plates it goes up in a bow, as wings do.)
			return Array.from({ length: 9 }, (_, k): P => {
				const z = front + ((back - front) * k) / 8;
				const far =
					Math.abs(z - middle) / Math.max(front - middle, middle - back);
				return [z, eave + rise * half * far ** 1.7];
			});
		}
		case "upswept":
			return [
				[front, eave + (front - back) * 0.17],
				[back, eave],
			];
		case "barrel":
			return round((t) => half * 0.42 * Math.sin(t * Math.PI) ** 0.8);
		default:
			return [
				[front, eave],
				[back, eave],
			];
	}
}

/** The roof over so much of a platform; `cut`: parts of it that something else takes. */
export function shedOf(
	asked: StationAsked,
	look: Lasting,
	{ front, back, rails }: Under,
	[from, to]: P,
	seed: number,
	told: Tell,
): Shed | undefined {
	if (asked.roof === "none" || asked.roof === "hall" || to - from < 2.5) return;
	let { roof, bears, cover, rows } = asked;
	const [island, deep] = [rails.front && rails.back, front - back];
	if (roof === "upswept" && island) {
		told(
			"roof",
			"an island has rails on both sides: it rises to both of them",
			"butterfly",
		);
		roof = "butterfly";
	}
	if (roof === "saw" && (bears === "timber" || bears === "tube")) {
		told(
			"bears",
			"many small roofs side by side need a girder of iron or steel",
			"iron",
		);
		bears = "iron";
	}
	if (cover === "membrane" && roof !== "barrel") {
		told("cover", "cloth is drawn over bows alone", "folded");
		cover = "folded";
	}
	if (cover === "tile" && !["gable", "lean", "saw"].includes(roof)) {
		told("cover", "tiles lie on a steep roof alone", "slate");
		cover = "slate";
	}
	const over = bears === "timber" ? 0.45 : 0.15;
	const [near, far] = [
		front - (rails.front ? over : 0),
		back + (rails.back ? over : -0.1),
	];
	const middle = (front + back) / 2;
	const least = (side: boolean) => (side ? PASS : 0.4);
	const [high, low] = [front - least(rails.front), back + least(rails.back)];
	const inside = (z: number) => Math.min(high, Math.max(low, z));
	const single =
		island || roof === "gable" || roof === "barrel"
			? middle
			: rails.front
				? back + Math.max(0.45, roof === "butterfly" ? 0.36 * deep : 0)
				: front - Math.max(0.45, roof === "butterfly" ? 0.36 * deep : 0);
	const pair = island
		? [middle + Math.min(2.1, deep * 0.24), middle - Math.min(2.1, deep * 0.24)]
		: rails.front
			? [Math.min(front - PASS, back + 0.5 + deep * 0.56), back + 0.5]
			: [front - 0.5, Math.max(back + PASS, front - 0.5 - deep * 0.56)];
	const roomy =
		pair[0]! <= high && pair[1]! >= low && pair[0]! - pair[1]! > 1.1;
	const reach = (zs: readonly number[]) =>
		Math.max(near - Math.max(...zs), Math.min(...zs) - far);
	if (rows === "two" && !roomy) {
		told("rows", "there is no room for two rows and a way beside them", "one");
		rows = "one";
	}
	/** By a wall behind, on the side without rails. */
	const against = rails.front ? back + 0.47 : front - 0.47;
	if (rows === "wall" && (island || deep > 5)) {
		rows = roomy ? "two" : "one";
		told("rows", "there is no wall behind, or it is too far off", rows);
	}
	if (rows === "wall" && reach([against]) > REACH[bears]) {
		told("bears", `${bears} does not stand out so far from a wall`, "steel");
		bears = "steel";
	}
	if (rows === "one" && reach([inside(single)]) > REACH[bears]) {
		if (roomy) {
			told("rows", `${bears} does not stand out so far over one row`, "two");
			rows = "two";
		} else {
			told("bears", `${bears} does not stand out so far over one row`, "steel");
			bears = "steel";
		}
	}
	const zs =
		rows === "wall" ? [against] : rows === "two" ? pair : [inside(single)];
	const many = Math.max(1, Math.round((to - from) / look.bay));
	const bay = (to - from) / many;
	const { eave } = look;
	return {
		roof,
		bears,
		edge: asked.edge,
		cover,
		from,
		to,
		bay,
		xs: Array.from({ length: many }, (_, k) => from + bay * (k + 0.5)),
		zs,
		front: near,
		back: far,
		line: lineOf(
			roof,
			[near, far],
			zs.length === 1 ? zs[0]! : middle,
			eave,
			look.pitch,
		),
		eave,
		pitch: look.pitch,
		joins: [false, false],
		walled: rows === "wall",
		paint: paints[asked.paint] as Rgb,
		seed,
	};
}
/** So much of a roof's length; `by`: where its columns stand instead, across, for what lies between them. */
export function partOf(
	whole: Shed,
	{ bay: usual }: Lasting,
	[from, to]: P,
	by?: P,
): Shed | undefined {
	if (to - from < 2.5) return;
	const many = Math.max(1, Math.round((to - from) / usual));
	const bay = (to - from) / many;
	return {
		...whole,
		from,
		to,
		bay,
		xs: Array.from({ length: many }, (_, k) => from + bay * (k + 0.5)),
		zs: by && !whole.walled ? [by[1], by[0]] : whole.zs,
	};
}
/** A place under the roof, so far below it. */
export const below = (line: readonly P[], x: number, z: number, by = 0): V => [
	x,
	heightAt(line, z) - by,
	z,
];
