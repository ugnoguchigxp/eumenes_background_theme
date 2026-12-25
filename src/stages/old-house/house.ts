/**
 * The farmhouse itself, without what stands in it: an earthen floor and the yard before it, walls of earth between
 * posts with a doorway and two lattice windows, great beams, and the raised wooden floor with its hearth. Where it
 * all is says ./layout.ts.
 */
import { mix } from "../../algorithms/vector";
import { tube } from "../../algorithms/works";
import { type Box, DOOR, FLOOR, HEARTH, ROOM, type V, WINDOWS } from "./layout";
import type { Heaped } from "./shapes";

/** The house's piles, and what takes light away from what is near. */
export type Building = {
	/** The floor and the yard, which throw no shadow on anything. */
	ground: Heaped;
	/** The walls, which carry their own shade and throw shadows. */
	walls: Heaped;
	things: Heaped;
	/** What only throws a shadow: the roof, which is not seen. */
	roof: Heaped;
	solids: Box[];
	chance: () => number;
};

const { left, right, back, front, thick, high, eaves } = ROOM;

/** A board that takes light away from what is near it. */
export function solid(
	{ things, solids }: Building,
	...[stuff, low, high, how]: Parameters<Heaped["board"]>
) {
	things.board(stuff, low, high, how);
	solids.push({ low, high });
}

/** A log from `a` to `b`, a little crooked. */
export function log(
	{ things, chance }: Building,
	a: V,
	b: V,
	radius: number,
	sag = 0.04,
) {
	const seed = Math.floor(chance() * 1000);
	things.work("smoked", (out) =>
		tube(
			out,
			Array.from({ length: 13 }, (_, i) => {
				const t = i / 12;
				const bend = Math.sin(Math.PI * t) * sag * (0.6 + chance() * 0.8);
				const at: V = [
					mix(a[0], b[0], t),
					mix(a[1], b[1], t) - bend,
					mix(a[2], b[2], t),
				];
				return [at, radius * (1.08 - 0.16 * t)] as const;
			}),
			{ stuff: "polished", seed, sides: 10, lump: 0.1 },
		),
	);
}

function ground({ ground }: Building) {
	const wide = right - left + 2 * thick;
	ground.sheet(
		"doma",
		[left - thick, 0, front],
		[wide, 0, 0],
		[0, 0, back - thick - front],
		0.1,
	);
	// (Under the floor a finger's breadth, so that the two never lie in one another.)
	ground.sheet("yard", [-24, -0.012, 12], [48, 0, 0], [0, 0, -40], 1);
	ground.board("smoked", [left, -0.05, front], [right, 0.035, front + 0.1]);
}

/**
 * A wall from `from` to `to` along itself, with holes in it: `place` says where on the stage so far along it and so
 * high is, its inner face turned the way that goes along × up.
 */
function wall(
	{ walls }: Building,
	place: (along: number, up: number) => V,
	long: number,
	holes: readonly { from: number; to: number; low: number; high: number }[],
) {
	const piece = (a: number, b: number, low: number, top: number) => {
		if (b - a < 1e-3 || top - low < 1e-3) return;
		const at = place(a, low);
		const along = place(b, low).map((v, k) => v - at[k]!) as unknown as V;
		walls.sheet("wall", at, along, [0, top - low, 0], 0.16);
	};
	let gone = 0;
	for (const { from, to, low, high: top } of holes.toSorted(
		(p, q) => p.from - q.from,
	)) {
		piece(gone, from, 0, high);
		piece(from, to, 0, low);
		piece(from, to, top, high);
		gone = to;
	}
	piece(gone, long, 0, high);
}

function walls(building: Building) {
	const { things, solids } = building;
	const deep = front - back;
	const wide = right - left;
	const { back: rear, right: side } = WINDOWS;
	wall(building, (a, up) => [left + a, up, back], wide, [
		{
			from: rear.from - left,
			to: rear.to - left,
			low: rear.low,
			high: rear.high,
		},
	]);
	wall(building, (a, up) => [left, up, front - a], deep, [
		{ from: front - DOOR.to, to: front - DOOR.from, low: 0, high: DOOR.high },
	]);
	wall(building, (a, up) => [right, up, back + a], deep, [
		{
			from: side.from - back,
			to: side.to - back,
			low: side.low,
			high: side.high,
		},
	]);
	solids.push(
		{ low: [left - thick, 0, back - thick], high: [right + thick, high, back] },
		{ low: [left - thick, 0, back], high: [left, high, DOOR.from] },
		{ low: [left - thick, 0, DOOR.to], high: [left, high, front] },
		{ low: [right, 0, back], high: [right + thick, high, front] },
	);
	// The cut ends of the walls and their tops.
	for (const x of [left - thick, right])
		things.board(
			"timber",
			[x, high, back - thick],
			[x + thick, high + 0.1, front],
		);
	for (const x of [left - thick - 0.01, right - 0.02])
		things.board(
			"smoked",
			[x, 0, front - 0.14],
			[x + thick + 0.03, high, front + 0.02],
			{
				edge: 0.012,
			},
		);
	things.board(
		"timber",
		[left - thick, high, back - thick],
		[right + thick, high + 0.1, back],
	);
}

/** Posts and tie beams that stand out of the walls. */
function frame(building: Building) {
	const { things } = building;
	const post = (x: number, z: number, deep: V = [0.08, 0, 0.08]) =>
		solid(
			building,
			"smoked",
			[x - deep[0], 0, z - deep[2]],
			[x + deep[0], high, z + deep[2]],
			{ edge: 0.012 },
		);
	for (const x of [left + 0.05, -2.9, -1.1, 0.75, 2.45, right - 0.05])
		post(x, back + 0.02, [0.08, 0, 0.06]);
	for (const z of [back + 0.08, -3.3, DOOR.from - 0.09, DOOR.to + 0.09, 0.5])
		post(left + 0.02, z, [0.06, 0, 0.08]);
	for (const z of [
		-3.3,
		-2.3,
		WINDOWS.right.from - 0.09,
		WINDOWS.right.to + 0.09,
	])
		post(right - 0.02, z, [0.06, 0, 0.08]);
	for (const [low, tall] of [
		[2.42, 0.14],
		[4.1, 0.2],
	] as const) {
		things.board("smoked", [left, low, back], [right, low + tall, back + 0.1]);
		things.board("smoked", [left, low, back], [left + 0.1, low + tall, front]);
		things.board(
			"smoked",
			[right - 0.1, low, back],
			[right, low + tall, front],
		);
	}
	// The great post, at the corner of the raised floor.
	solid(building, "smoked", [-0.62, 0, -2.12], [-0.38, high, -1.88], {
		edge: 0.02,
	});
	log(building, [left, 3.16, -2], [right, 3.1, -2], 0.15);
	log(building, [left, 3.02, -3.6], [right, 3.08, -3.6], 0.12);
	log(building, [-0.5, 3.38, back], [-0.5, 3.36, -1.85], 0.11, 0.02);
	log(building, [2.3, 3.3, back], [2.3, 3.28, -1.85], 0.1, 0.02);
}

/** The doorway with its sill and lintel, and its door, slid back. */
function doorway(building: Building) {
	const { things } = building;
	const { from, to, high: top } = DOOR;
	const through = [left - thick - 0.02, left + 0.03] as const;
	things.board("smoked", [through[0], -0.02, from], [through[1], 0.025, to]);
	things.board(
		"smoked",
		[through[0], top, from - 0.1],
		[through[1], top + 0.14, to + 0.1],
	);
	for (const z of [from - 0.05, to])
		things.board("smoked", [through[0], 0, z], [left + 0.01, top, z + 0.05]);
	// The door: boards in a frame, run back along the wall on its rail.
	const x = left + 0.1;
	const [a, b] = [from - 1.02, from + 0.06];
	things.board(
		"smoked",
		[x - 0.01, top + 0.02, a - 0.05],
		[x + 0.06, top + 0.08, to],
	);
	for (let i = 0; i < 6; i++) {
		const [p, q] = [mix(a, b, i / 6), mix(a, b, (i + 1) / 6)];
		things.board(
			"timber",
			[x, 0.05, p + 0.004],
			[x + 0.025, top - 0.02, q - 0.004],
			{
				edge: 0.004,
			},
		);
	}
	for (const y of [0.02, 0.62, 1.22, top - 0.05])
		things.board("smoked", [x + 0.025, y, a], [x + 0.045, y + 0.07, b]);
	for (const z of [a, b - 0.06])
		things.board(
			"smoked",
			[x + 0.025, 0.02, z],
			[x + 0.047, top + 0.02, z + 0.06],
		);
	building.solids.push({ low: [x, 0, a], high: [x + 0.05, top, b] });
}

/** The frame and the lattice of a window: `place` says where so far along it, so high, and so far into the room is. */
function lattice(
	{ things }: Building,
	place: (along: number, up: number, into: number) => V,
	{ from, to, low, high: top }: (typeof WINDOWS)[keyof typeof WINDOWS],
) {
	const bar = (
		a: number,
		b: number,
		y: number,
		up: number,
		deep: readonly [number, number],
	) => {
		const [p, q] = [place(a, y, deep[0]), place(b, up, deep[1])];
		things.board(
			"smoked",
			p.map((v, k) => Math.min(v, q[k]!)) as unknown as V,
			p.map((v, k) => Math.max(v, q[k]!)) as unknown as V,
			{ edge: 0.004 },
		);
	};
	const through = [-thick - 0.01, 0.05] as const;
	bar(from - 0.08, to + 0.08, low - 0.08, low, through);
	bar(from - 0.08, to + 0.08, top, top + 0.09, through);
	for (const a of [from - 0.07, to]) bar(a, a + 0.07, low, top, through);
	const many = Math.round((to - from) / 0.125);
	for (let i = 1; i < many; i++) {
		const a = mix(from, to, i / many);
		bar(a - 0.016, a + 0.016, low, top, [-0.075, -0.045]);
	}
	for (const y of [mix(low, top, 0.32), mix(low, top, 0.68)])
		bar(from, to, y - 0.012, y + 0.012, [-0.09, -0.07]);
}

/** The raised floor of boards, the thick board along its edge, what closes it below, and the hearth. */
function raised(building: Building) {
	const { things, chance } = building;
	const { left: from, front: edge, top, edge: board } = FLOOR;
	const hole = HEARTH.half + 0.085;
	const rear = edge - board.deep;
	const plank = 0.21;
	const many = Math.round((right - from - board.deep) / plank);
	const wide = (right - from - board.deep) / many;
	for (let i = 0; i < many; i++) {
		const a = from + board.deep + i * wide;
		const b = a + wide - 0.004;
		const lay = (p: number, q: number) =>
			things.board(
				chance() < 0.5 ? "timber" : "planed",
				[a, top - 0.045, p],
				[b, top, q],
				{ edge: 0.004 },
			);
		const cut = a < HEARTH.x + hole && b > HEARTH.x - hole;
		if (!cut) lay(back, rear);
		else {
			lay(back, HEARTH.z - hole);
			lay(HEARTH.z + hole, rear);
			// What of a plank reaches past the hearth's side is laid beside it.
			for (const [p, q] of [
				[a, HEARTH.x - hole],
				[HEARTH.x + hole, b],
			] as const)
				if (q - p > 0.01)
					things.board(
						"timber",
						[p, top - 0.045, HEARTH.z - hole],
						[q, top, HEARTH.z + hole],
						{
							edge: 0.004,
							along: 2,
						},
					);
		}
	}
	things.board("planed", [from, top - board.thick, rear], [right, top, edge], {
		edge: 0.016,
	});
	things.board(
		"planed",
		[from, top - board.thick, back],
		[from + board.deep, top, rear],
		{
			edge: 0.016,
			along: 2,
		},
	);
	// Below, set back so that there is room for one's toes, boards stood upright in the shade.
	for (let x = from + 0.02; x < right - 0.01; x += 0.3)
		things.board(
			"smoked",
			[x, 0, rear - 0.05],
			[Math.min(x + 0.29, right), top - 0.06, rear - 0.02],
			{
				edge: 0.004,
			},
		);
	for (let z = back; z < rear - 0.03; z += 0.3)
		things.board(
			"smoked",
			[from + 0.03, 0, z],
			[from + 0.06, top - 0.06, Math.min(z + 0.29, rear - 0.02)],
			{
				edge: 0.004,
			},
		);
	building.solids.push({
		low: [from, 0, back],
		high: [right, top - 0.005, rear - 0.02],
	});
	building.solids.push({
		low: [from, top - board.thick, rear],
		high: [right, top - 0.005, edge],
	});
}

export function house(building: Building) {
	ground(building);
	walls(building);
	frame(building);
	doorway(building);
	const { back: rear, right: side } = WINDOWS;
	lattice(building, (a, y, d) => [a, y, back + d], rear);
	lattice(building, (a, y, d) => [right - d, y, a], side);
	raised(building);
	building.roof.board(
		"smoked",
		[left - 0.3, eaves, back - 0.3],
		[right + 0.3, eaves + 0.05, 1.15],
		{ edge: 0 },
	);
}
