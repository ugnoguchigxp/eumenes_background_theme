/** Things (../../things) put among the houses: made of the same corners, and of the stuffs that are drawn out of doors. */
import {
	type Built,
	type Frame,
	type Of,
	point,
	type Rgb,
	way,
} from "../../algorithms/house/pieces";
import { type HouseStuff, stuffs } from "../../algorithms/house/stuffs";
import type { V } from "../../algorithms/vector";
import {
	type Look,
	type StuffName,
	stuffOf,
} from "../../parts/household/kinds";
import { bench } from "../../things/bench";
import { bin } from "../../things/bin";
import { boat } from "../../things/boat";
import { bollard } from "../../things/bollard";
import { clock } from "../../things/clock";
import { fence } from "../../things/fence";
import { fountain } from "../../things/fountain";
import type { Making } from "../../things/kit/thing";
import { lamppost } from "../../things/lamppost";
import { monument } from "../../things/monument";
import { planter } from "../../things/planter";
import { stall } from "../../things/stall";
import { stool } from "../../things/stool";
import { table } from "../../things/table";
import { well } from "../../things/well";

const things: Readonly<Record<string, Making>> = {
	bench,
	bin,
	boat,
	bollard,
	clock,
	fence,
	fountain,
	lamppost,
	monument,
	planter,
	stall,
	stool,
	table,
	well,
};

/** What each way of drawing a thing indoors is out here. */
const byLook: Partial<Record<Look, HouseStuff>> = {
	wood: "timber",
	woodUp: "timber",
	woodEnd: "timber",
	woodIn: "timber",
	leafy: "leaves",
	canvas: "cloth",
	granite: "plaster",
	clay: "plaster",
	plaster: "plaster",
	earth: "earth",
};
const byName: Partial<Record<StuffName, HouseStuff>> = {
	glow: "lamp",
	water: "water",
	iron: "iron",
	petal: "leaves",
	bark: "timber",
};
/** A colour in the open is paler than on a table, and has more grey in it. */
const outside = ([r, g, b]: readonly [number, number, number]): Rgb => {
	const grey = (r + g + b) / 3;
	return [r, g, b].map(
		(c) => (0.86 * (c * 0.8 + grey * 0.2)) / 255,
	) as unknown as Rgb;
};
const ofStuff = (name: StuffName, seed: number): Of => {
	const { colour, look, metal } = stuffOf(name);
	const stuff =
		byName[name] ?? (look && byLook[look]) ?? (metal ? "iron" : "paint");
	// (Wood that stands in the rain goes grey.)
	const tint = outside(colour);
	const pale = (tint[0] + tint[1] + tint[2]) / 3;
	const grey = tint.map((c) => 0.72 * (0.55 * c + 0.45 * pale));
	return {
		stuff,
		tint: stuff === "timber" ? (grey as unknown as Rgb) : tint,
		seed: seed % 256,
	};
};
/** The colour of what gives light, while it gives none: of a lamp's glass, and of a torch. */
const [LIT, CHAR] = [
	[0.7, 0.68, 0.62],
	[0.17, 0.15, 0.13],
] as const;
/** Along which two ways a stuff's grain is counted on a face that looks so: the first along it, the second across. */
function grainOf(stuff: HouseStuff, upright: boolean, [x, y, z]: V, n: V) {
	const flat = Math.abs(n[1]) > 0.7;
	const side = Math.abs(n[0]) > Math.abs(n[2]);
	if (stuff === "timber" && upright) return [y, side ? z : x] as const;
	return [flat ? x : side ? z : x, flat ? z : y] as const;
}

/** Puts one in a frame, its foot at the frame's place. */
export function furnish(
	out: Built,
	f: Frame,
	name: string,
	asked: Readonly<Record<string, number | string>>,
	seed: number,
) {
	const make = things[name];
	if (!make) throw new Error(`no such thing: ${name}`);
	for (const [k, { shape, stuff }] of make(asked, seed).parts.entries()) {
		const own = ofStuff(stuff, seed * 37 + k * 11);
		// (A torch that does not burn is black.)
		const of: Of =
			own.stuff === "lamp"
				? { ...own, tint: asked.kind === "torch" ? CHAR : LIT }
				: own;
		const upright = stuffOf(stuff).look === "woodUp";
		const first = out.position.length / 3;
		const number = stuffs.indexOf(of.stuff);
		for (let i = 0; i < shape.position.length; i += 3) {
			const at: V = [
				shape.position[i]!,
				shape.position[i + 1]!,
				shape.position[i + 2]!,
			];
			const n: V = [
				shape.normal[i]!,
				shape.normal[i + 1]!,
				shape.normal[i + 2]!,
			];
			out.position.push(...point(f, at));
			out.normal.push(...way(f, n));
			out.grain.push(...grainOf(of.stuff, upright, at, n));
			out.tint.push(...of.tint);
			out.look.push(number, of.seed!, 255);
		}
		for (const i of shape.index) out.index.push(first + i);
	}
}
