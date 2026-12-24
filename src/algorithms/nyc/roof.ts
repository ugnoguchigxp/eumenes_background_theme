/** What ends a building at its top, and what stands on its roofs. */
import { mix } from "../vector";
import { levelOf, type Tier } from "./building";
import type { Detail, Own } from "./front";
import type { Stuff } from "./kinds";
import { deepOf, sides, wideOf, type Plate, type Side } from "./law";
import { wallOf, type Look, type Writer } from "./writer";

const inset = ({ x0, x1, z0, z1 }: Plate, by: number): Plate => ({
	x0: x0 + by,
	x1: x1 - by,
	z0: z0 + by,
	z1: z1 - by,
});
/** A plate about a middle. */
export const about = (
	x: number,
	z: number,
	wide: number,
	deep: number,
): Plate => ({
	x0: x - wide / 2,
	x1: x + wide / 2,
	z0: z - deep / 2,
	z1: z + deep / 2,
});

/** A low wall along the sides of a roof that `along` names, or a high screen. */
export function ring(
	out: Writer,
	plate: Plate,
	height: readonly [number, number],
	thick: number,
	look: Look,
	along: readonly Side[] = sides,
) {
	const { x0, x1, z0, z1 } = plate;
	const [front, back] = [along.includes("front"), along.includes("back")];
	if (front) out.box({ x0, x1, z0: z1 - thick, z1 }, height, look);
	if (back) out.box({ x0, x1, z0, z1: z0 + thick }, height, look);
	const between = {
		z0: back ? z0 + thick : z0,
		z1: front ? z1 - thick : z1,
	};
	if (along.includes("left"))
		out.box({ x0, x1: x0 + thick, ...between }, height, look);
	if (along.includes("right"))
		out.box({ x0: x1 - thick, x1, ...between }, height, look);
}

/** Cooling towers: boxes with a round fan on each. */
function coolers(out: Writer, plate: Plate, y: number, random: () => number) {
	const [w, d] = [wideOf(plate), deepOf(plate)];
	const size = 2.6;
	const many = Math.min(5, Math.floor((w - 1) / (size + 0.7)));
	if (d < size + 1) return;
	const z = mix(plate.z0 + size / 2 + 0.5, plate.z1 - size / 2 - 0.5, random());
	const from = (plate.x0 + plate.x1 - many * (size + 0.7) + 0.7 + size) / 2;
	for (let i = 0; i < many; i++) {
		const x = from + i * (size + 0.7);
		out.box(about(x, z, size, size), [y, y + 2.3], {
			stuff: "aluminium",
			shade: 0.85,
		});
		out.round([x, z], [y + 2.3, y + 2.8], [0.95, 0.95], { stuff: "steel" }, 12);
	}
}
/** A tank of wood for the taps of all below it, on legs of steel. */
function tank(
	out: Writer,
	x: number,
	z: number,
	y: number,
	random: () => number,
) {
	const r = mix(1.6, 2.1, random());
	const legs = mix(2.4, 3.6, random());
	const high = r * 1.9;
	const look: Look = { stuff: "timber", shade: mix(0.8, 1.15, random()) };
	for (const a of [-1, 1])
		for (const b of [-1, 1])
			out.box(
				about(x + a * r * 0.62, z + b * r * 0.62, 0.18, 0.18),
				[y, y + legs],
				{ stuff: "steel" },
			);
	out.box(
		about(x, z, r * 1.9, r * 1.9),
		[y + legs, y + legs + 0.2],
		{ stuff: "steel" },
		true,
	);
	out.round(
		[x, z],
		[y + legs + 0.2, y + legs + 0.2 + high],
		[r, r * 0.96],
		look,
	);
	out.round(
		[x, z],
		[y + legs + 0.2 + high, y + legs + 0.2 + high + r * 0.6],
		[r * 1.07, 0],
		{ ...look, shade: 0.7 },
	);
}

/** What stands on the uppermost roof. */
export function crown(
	{ out, building, skin, wall: look, random }: Own,
	top: Tier,
	detail: Detail,
) {
	const y = levelOf(building, top.to);
	const [w, d] = [wideOf(top), deepOf(top)];
	const { kind, high } = building.crown;
	const [cx, cz] = [(top.x0 + top.x1) / 2, (top.z0 + top.z1) / 2];
	const plain: Look = {
		...look,
		stuff: skin.blind,
		shade: (look.shade ?? 1) * 0.9,
	};
	if (kind === "slope") {
		// One plane up over the whole roof, turned to the sun or away from it.
		const { x0, x1, z0, z1 } = top;
		const n = Math.hypot(high, d);
		out.face(
			[
				[x0, y, z1],
				[x1, y, z1],
				[x1, y + high, z0],
				[x0, y + high, z0],
			],
			[0, d / n, high / n],
			{ stuff: "aluminium", shade: 0.95 },
		);
		const back = wallOf(top, "back");
		out.sheet(back, [0, back.long], [y, y + high], 0, look);
		out.face(
			[
				[x1, y, z1],
				[x1, y, z0],
				[x1, y + high, z0],
			],
			[1, 0, 0],
			look,
		);
		out.face(
			[
				[x0, y, z0],
				[x0, y, z1],
				[x0, y + high, z0],
			],
			[-1, 0, 0],
			look,
		);
		return;
	}
	if (kind === "screen" && Math.min(w, d) > 6) {
		// Clad as the walls below it, or in slats, with the machines behind it.
		const own =
			random() < 0.5
				? look
				: { ...look, stuff: "aluminium" as Stuff, shade: 0.8 };
		ring(out, inset(top, 0.02), [y, y + high], 0.35, own);
		if (detail === "near") coolers(out, inset(top, 1.2), y, random);
		return;
	}
	const house = about(
		cx + (random() - 0.5) * w * 0.2,
		cz + (random() - 0.5) * d * 0.2,
		Math.max(Math.min(w * 0.4, 4), w * mix(0.4, 0.66, random())),
		Math.max(Math.min(d * 0.4, 4), d * mix(0.4, 0.66, random())),
	);
	out.box(house, [y, y + high], plain);
	if (detail === "far") return;
	if (kind === "tanks") {
		const many = w > 24 ? 2 : 1;
		const x = (house.x0 + house.x1) / 2;
		const room = wideOf(house) / 2 - 2.2;
		for (let i = 0; i < many; i++)
			tank(
				out,
				many > 1 ? x + (i ? 1 : -1) * Math.max(2.4, room) : x,
				(house.z0 + house.z1) / 2,
				y + high,
				random,
			);
	} else if (detail === "near")
		coolers(out, inset(house, 0.4), y + high, random);
}
