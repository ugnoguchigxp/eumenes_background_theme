/** Puts the house together as its `seed` has it, into what is drawn and what throws shadows. */
import { BufferAttribute, BufferGeometry } from "three";
import { randomOf } from "../../algorithms/random";
import { type Building, house } from "./house";
import { HEARTH, FLOOR, type V } from "./layout";
import { shaded } from "../shapes";
import { createHeap } from "./shapes";
import { furnish } from "./things";

/** Where the light of the fire comes from. */
export const fireOf = () => ({
	at: [HEARTH.x, FLOOR.top + 0.14, HEARTH.z] as V,
});

/** The piles of the house and all that takes light away in it: all but the drawing of it. */
export function pilesOf(seed: number) {
	const chance = randomOf(seed, 71);
	const building: Building = {
		ground: createHeap(chance),
		walls: createHeap(chance),
		things: createHeap(chance),
		roof: createHeap(chance),
		solids: [],
		chance,
	};
	house(building);
	furnish(building);
	return building;
}

/** The flames and the embers of the hearth: upright leaves of fire that cross, and coals that lie in the ash. */
function flamesOf(chance: () => number) {
	const position: number[] = [];
	const uv: number[] = [];
	const phase: number[] = [];
	const index: number[] = [];
	const quad = (corners: readonly V[], own: number) => {
		const first = phase.length;
		corners.forEach((corner, i) => {
			position.push(...corner);
			uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0);
			phase.push(own);
		});
		index.push(first, first + 1, first + 2, first, first + 2, first + 3);
	};
	const { x, z } = HEARTH;
	const bed = FLOOR.top - 0.008;
	for (let i = 0; i < 9; i++) {
		const [cx, cz] = [x + (chance() - 0.5) * 0.3, z + (chance() - 0.5) * 0.3];
		const r = 0.035 + chance() * 0.045;
		const y = bed + i * 0.0006;
		quad(
			[
				[cx - r, y, cz + r],
				[cx + r, y, cz + r],
				[cx + r, y, cz - r],
				[cx - r, y, cz - r],
			],
			-chance() - 0.01,
		);
	}
	for (let i = 0; i < 7; i++) {
		const turn = chance() * Math.PI;
		const [cx, cz] = [x + (chance() - 0.5) * 0.2, z + (chance() - 0.5) * 0.2];
		const w = 0.045 + chance() * 0.04;
		const h = 0.14 + chance() * 0.14;
		const [dx, dz] = [Math.cos(turn) * w, Math.sin(turn) * w];
		quad(
			[
				[cx - dx, bed, cz - dz],
				[cx + dx, bed, cz + dz],
				[cx + dx, bed + h, cz + dz],
				[cx - dx, bed + h, cz - dz],
			],
			chance(),
		);
	}
	const flames = new BufferGeometry();
	flames.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(position), 3),
	);
	flames.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	flames.setAttribute(
		"aPhase",
		new BufferAttribute(new Float32Array(phase), 1),
	);
	flames.setIndex(index);
	return flames;
}

/** `pause` gives the page its turn between one part of the work and the next. */
export async function build(seed: number, pause: () => Promise<unknown>) {
	const { ground, walls, things, roof, solids, chance } = pilesOf(seed);
	await pause();
	const [floor, sides, stuff] = [ground.heap(), walls.heap(), things.heap()];
	for (const heap of [floor, sides]) {
		shaded(heap, solids);
		await pause();
	}
	// (What is not cut fine has all the light that there is.)
	for (let i = 3; i < stuff.normal.length; i += 4) stuff.normal[i] = 127;
	return {
		drawn: [floor, sides, stuff],
		casting: [sides, stuff, roof.heap()],
		flames: flamesOf(chance),
	};
}
