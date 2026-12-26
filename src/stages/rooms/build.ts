/** A room (../../rooms) put into piles for the stage to draw, each corner with how much of the light from all round gets to it. */
import type { P, RoomPlan } from "../../algorithms/rooms";
import { inside, wallAt } from "../../algorithms/rooms";
import type { Mesh } from "../../algorithms/mesh";
import type { V } from "../../algorithms/vector";
import { createPile, type Heap } from "../../parts/household/pile";
import { roomNumber, type RoomStuff } from "../../parts/rooms/kinds";
import type { Room } from "../../rooms";
import type { RoomBuilt } from "../room";
import { createHeap } from "../shapes";

const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Metres within which a wall, a floor or a ceiling takes light away from another. */
const NEAR = 0.32;
/** How much of it at the most, right in the corner. */
const MOST = 0.44;
/** What gets past a door of it. */
const PAST = 0.12;
const kept = (far: number) => 1 - MOST * Math.exp(-Math.max(0, far) / NEAR);

/** Something that stands on the floor: a box, or a round thing. */
export type Standing = { at: P; half: P; low: number; high: number };

/** How much of the light from all round comes to a place on a floor, a ceiling or a wall, by what is large near it. */
function openness(
	{ outline, walls: own, pillars }: RoomPlan<RoomStuff>,
	over: Room["over"],
	things: readonly Standing[],
) {
	// (Where one looks in there is nothing.)
	const walls = own.flatMap(({ away }, i) =>
		away ? [] : [wallAt({ outline }, i)],
	);
	/** What stands on the floor of each wall: nothing where a gate is up. */
	const feet = own.flatMap(({ away, openings }, i) => {
		if (away) return [];
		const { from, along, long } = wallAt({ outline }, i);
		const up = openings
			.filter(({ is, open }) => is === "gate" && open)
			.toSorted((a, b) => a.at - b.at);
		const stops = up.flatMap(({ at, wide }) => [at - wide / 2, at + wide / 2]);
		const all = [0, ...stops, long];
		return Array.from({ length: all.length / 2 }, (_, k) => ({
			from,
			along,
			start: all[k * 2]!,
			end: all[k * 2 + 1]!,
		}));
	});
	const toWalls = (x: number, z: number, of: typeof feet) =>
		Math.min(
			...of.map(({ from, along, start, end }) => {
				const [dx, dz] = [x - from[0], z - from[1]];
				const on = Math.min(
					end,
					Math.max(start, dx * along[0] + dz * along[1]),
				);
				return Math.hypot(dx - along[0] * on, dz - along[1] * on);
			}),
		);
	const heads = walls.map(({ from, along, long }) => ({
		from,
		along,
		start: 0,
		end: long,
	}));
	return ([x, y, z]: V, [nx, ny, nz]: V) => {
		const at: P = [x, z];
		let open = 1;
		if (Math.abs(ny) > 0.5) {
			open *= kept(toWalls(x, z, ny > 0 ? feet : heads));
			if (ny > 0)
				for (const it of things) {
					const off = Math.hypot(
						Math.max(0, Math.abs(x - it.at[0]) - it.half[0]),
						Math.max(0, Math.abs(z - it.at[1]) - it.half[1]),
					);
					// (The higher over the floor it is, the softer and the wider its shade.)
					const wide = 0.1 + it.low * 0.45;
					const under = Math.exp(-off / wide);
					open *= 1 - (0.5 / (1 + it.low * 0.9)) * under;
				}
		} else {
			open *= kept(y) * kept(over(at) - y);
			// (The next wall takes light away by how far it turns from this one, and only where they meet in the room.)
			for (const { inward, from, along, long } of walls) {
				const facing = 1 - (inward[0] * nx + inward[1] * nz);
				if (facing < 0.1) continue;
				const [dx, dz] = [x - from[0], z - from[1]];
				const out = dx * inward[0] + dz * inward[1];
				const on = dx * along[0] + dz * along[1];
				if (out < -0.02 || on < -0.05 || on > long + 0.05) continue;
				const much = Math.min(1, (facing - 0.1) / 0.8);
				open *= 1 - much * MOST * Math.exp(-out / NEAR);
			}
		}
		for (const { at: stands, wide } of pillars) {
			const far = Math.hypot(x - stands[0], z - stands[1]) - wide / 2;
			if (far < 1.2) open *= 1 - 0.4 * Math.exp(-Math.max(0, far) / 0.2);
		}
		return open;
	};
}

/** Something flat on the floor by itself, for a shader of its own. */
export function heapOfRug({ position, normal, index }: Mesh): Heap {
	const pile = createPile();
	pile.add(
		{
			stuff: 0,
			position,
			normal,
			on: new Float32Array(position.length),
			index,
		},
		{ to: SAME, own: 0 },
	);
	const heap = pile.heap();
	for (let i = 3; i < heap.normal.length; i += 4) heap.normal[i] = 127;
	return heap;
}

export type Heaps = {
	floor: Heap;
	drawn: Heap[];
	lids: Heap[];
	clear: Heap[];
	casting: Heap[];
	near: NonNullable<RoomBuilt["near"]>;
};
/** `things`: what stands on the floor. */
export function heapsOf(
	{ plan, pieces, over }: Room,
	chance: () => number,
	things: readonly Standing[] = [],
): Heaps {
	const piles = {
		floor: createPile(),
		walls: createPile(),
		solid: createHeap(roomNumber, chance),
		clear: createPile(),
		unseen: createPile(),
		nearWalls: createPile(),
		nearSolid: createHeap(roomNumber, chance),
	};
	// (Those last: all others get the same numbers by chance as without them.)
	for (const { name, role, stuff, shape, near } of pieces.toSorted(
		(a, b) => Number(!!a.near) - Number(!!b.near),
	)) {
		const usual = {
			floor: piles.floor,
			wall: piles.walls,
			solid: piles.solid,
			clear: piles.clear,
			unseen: piles.unseen,
		};
		const pile = (
			near ? { ...usual, wall: piles.nearWalls, solid: piles.nearSolid } : usual
		)[role];
		pile.add(
			{
				stuff: roomNumber[stuff],
				position: shape.position,
				normal: shape.normal,
				on: shape.extra.on!.data.map((v) => v * 1000),
				index: shape.index,
			},
			{
				to: SAME,
				own: Math.floor(chance() * 128),
				// (Little light gets past a door.)
				...(name.startsWith("hall") && { sways: () => PAST }),
			},
		);
	}
	const heaps = {
		floor: piles.floor.heap(),
		walls: piles.walls.heap(),
		solid: piles.solid.heap(),
		clear: piles.clear.heap(),
		unseen: piles.unseen.heap(),
		nearWalls: piles.nearWalls.heap(),
		nearSolid: piles.nearSolid.heap(),
	};
	const open = openness(plan, over, things);
	for (const { position, normal } of [
		heaps.floor,
		heaps.walls,
		heaps.nearWalls,
	])
		for (let i = 0; i < position.length / 3; i++) {
			if (normal[i * 4 + 3]) continue;
			const [at, look] = [position, normal].map((list, k) =>
				[0, 1, 2].map((j) => list[i * (3 + k) + j]! / (k ? 127 : 1)),
			) as unknown as [V, V];
			normal[i * 4 + 3] = Math.round(127 * Math.max(0.1, open(at, look)));
		}
	for (const { normal } of [heaps.solid, heaps.clear, heaps.nearSolid])
		for (let i = 3; i < normal.length; i += 4) normal[i] ||= 127;
	return {
		floor: heaps.floor,
		drawn: [heaps.solid],
		lids: [heaps.walls],
		clear: heaps.clear.index.length ? [heaps.clear] : [],
		casting: [heaps.walls, heaps.solid, heaps.unseen],
		near: {
			drawn: [heaps.nearSolid],
			lids: [heaps.nearWalls],
			seenFrom: ([x, , z]) => inside(plan.outline, [x, z]),
		},
	};
}
