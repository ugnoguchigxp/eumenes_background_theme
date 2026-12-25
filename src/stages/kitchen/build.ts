/** Puts the kitchen together (./layout.ts) into what is drawn and what throws shadows. */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { randomOf } from "../../algorithms/random";
import { heldFiles } from "../../parts/household/held-files";
import {
	isClear,
	stuffNames,
	type StuffName,
	stuffNumber,
} from "../../parts/household/kinds";
import { kitchenFiles } from "../../parts/household/kitchen-files";
import type { Thing } from "../../parts/household/pile";
import { fetchThings } from "../../parts/household/read";
import type { RoomBuilt } from "../room";
import { createHeap, type Heaped, shaded, type V } from "../shapes";
import {
	boards,
	DOOR,
	type FileName,
	fileNames,
	type Put,
	puts,
	ROOM,
	solids,
	WINDOWS,
} from "./layout";

const { left, right, back, front, high, thick } = ROOM;
const [wide, deep] = [right - left, front - back];
/** So fine are the walls and the floor cut, for their own shade to lie on them. */
const CELL = 0.12;

type Pile = Heaped<StuffName>;
type Hole = { from: number; to: number; low: number; high: number };
/** A wall `long` and as high as the room, with at most one hole in it: `at` says where so far along it and so high is; it is seen from where along × up looks. */
function wall(
	pile: Pile,
	at: (along: number, up: number) => V,
	long: number,
	hole?: Hole,
) {
	const piece = (from: number, to: number, low: number, top: number) => {
		const [a, b, c] = [at(from, low), at(to, low), at(from, top)];
		const way = (to: V): V => [to[0] - a[0], to[1] - a[1], to[2] - a[2]];
		pile.sheet("plaster", a, way(b), way(c), CELL);
	};
	if (!hole) return piece(0, long, 0, high);
	piece(0, hole.from, 0, high);
	piece(hole.to, long, 0, high);
	piece(hole.from, hole.to, hole.high, high);
	if (hole.low > 0) piece(hole.from, hole.to, 0, hole.low);
}

const window = {
	from: WINDOWS.back.from - left,
	to: WINDOWS.back.to - left,
	low: WINDOWS.back.low,
	high: WINDOWS.back.high,
};
const door = {
	from: front - DOOR.to,
	to: front - DOOR.from,
	low: 0,
	high: DOOR.high,
};
/** What one sees of the house itself from within. */
function shell(pile: Pile) {
	pile.sheet("oak", [left, 0, front], [wide, 0, 0], [0, 0, -deep], CELL);
	wall(pile, (along, up) => [left + along, up, back], wide, window);
	wall(pile, (along, up) => [left, up, front - along], deep, door);
	wall(pile, (along, up) => [right, up, back + along], deep);
	// (Tiles behind the counter, up to the window; and a skirting where nothing stands.)
	pile.board(
		"tile",
		[-1.19, 0.85, back],
		[WINDOWS.back.from, 1.36, back + 0.008],
	);
	pile.board(
		"tile",
		[WINDOWS.back.from, 0.85, back],
		[WINDOWS.back.to, WINDOWS.back.low - 0.02, back + 0.008],
	);
	pile.board("tile", [WINDOWS.back.to, 0.85, back], [1.29, 1.36, back + 0.008]);
	for (const [low, high] of [
		[
			[left, 0, DOOR.to + 0.01],
			[left + 0.012, 0.07, front],
		],
		[
			[left, 0, back],
			[left + 0.012, 0.07, DOOR.from - 0.01],
		],
		[
			[right - 0.012, 0, back],
			[right, 0.07, front],
		],
	] as const)
		pile.board("white-paint", low, high, { edge: 0.002 });
}
/** The walls as one sees them from above, cut through: so thick. */
function cut(pile: Pile) {
	const far = 0.004;
	const box = (low: V, high: V) =>
		pile.board("white-paint", low, high, { edge: 0 });
	box([left - thick, 0, back - thick], [left - far, high, DOOR.from]);
	box([left - thick, 0, DOOR.to], [left - far, high, front]);
	box([left - thick, DOOR.high, DOOR.from], [left - far, high, DOOR.to]);
	box([right + far, 0, back - thick], [right + thick, high, front]);
	const { from, to, low, high: top } = WINDOWS.back;
	box([left, 0, back - thick], [from, high, back - far]);
	box([to, 0, back - thick], [right, high, back - far]);
	box([from, top, back - thick], [to, high, back - far]);
	box([from, 0, back - thick], [to, low, back - far]);
	// (The hall is dark: nothing of the garden shows under the door.)
	pile.board(
		"print-dark",
		[left - thick - 0.04, 0, DOOR.from - 0.1],
		[left - thick - 0.02, high, DOOR.to + 0.1],
	);
	pile.board("oak", [left - thick, -0.02, DOOR.from], [left, 0.004, DOOR.to]);
}
/** What only throws shadows: the ceiling, and the front wall with its tall windows, which nobody sees. */
function unseen(pile: Pile) {
	const box = (low: V, high: V) => pile.board("white-paint", low, high);
	box(
		[left - thick, high, back - thick],
		[right + thick, high + 0.1, front + thick],
	);
	const { from, to, low, high: top } = WINDOWS.front;
	const z = [front, front + 0.08] as const;
	box([left - thick, 0, z[0]], [from, high, z[1]]);
	box([to, 0, z[0]], [right + thick, high, z[1]]);
	box([from, top, z[0]], [to, high, z[1]]);
	box([from, 0, z[0]], [to, low, z[1]]);
	const middle = (from + to) / 2;
	box([middle - 0.05, 0, z[0]], [middle + 0.05, high, z[1]]);
}

const one = new Vector3(1, 1, 1);
/** Where it is and how it stands, column by column. */
export function standing({ at, turn = 0, tilt }: Omit<Put, "file">) {
	const to = new Matrix4().compose(
		new Vector3(...at),
		new Quaternion().setFromEuler(new Euler(0, MathUtils.degToRad(turn), 0)),
		one,
	);
	if (!tilt) return to;
	const [x, y, z, by] = tilt;
	return to.multiply(
		new Matrix4().makeRotationAxis(
			new Vector3(x, y, z),
			MathUtils.degToRad(by),
		),
	);
}

type Things = Readonly<Record<FileName, Thing>>;
const all: Readonly<Record<FileName, URL>> = { ...kitchenFiles, ...heldFiles };
const files = Object.fromEntries(
	fileNames.map((name) => [name, all[name]]),
) as Record<FileName, URL>;

/** All of it from the things of the household that stand in it. `seed`: which grain each piece of wood has. */
export function pilesOf(things: Things, seed: number) {
	const chance = randomOf(seed, 83);
	const pile = () => createHeap(stuffNumber, chance);
	const piles = {
		walls: pile(),
		cuts: pile(),
		things: pile(),
		clear: pile(),
		lids: pile(),
		unseen: pile(),
	};
	shell(piles.walls);
	cut(piles.cuts);
	unseen(piles.unseen);
	piles.lids.sheet(
		"white-paint",
		[left, high, back],
		[wide, 0, 0],
		[0, 0, deep],
		0.3,
	);
	for (const { stuff, low, high, edge = 0.001 } of boards)
		piles.things.board(stuff, low, high, { edge });
	for (const { file, as, ...stands } of puts) {
		const { elements: to } = standing(stands);
		const own = Math.floor(chance() * 128);
		for (const part of things[file].parts) {
			const name = stuffNames[part.stuff]!;
			const stuff = as?.[name] ?? name;
			const into = isClear(stuff) ? piles.clear : piles.things;
			into.add(part, { to, own, stuff: stuffNumber[stuff] });
		}
	}
	return piles;
}

/** `pause` gives the page its turn between one part of the work and the next. */
export async function build(
	seed: number,
	pause: () => Promise<unknown>,
): Promise<RoomBuilt> {
	const piles = pilesOf(await fetchThings(files), seed);
	await pause();
	const [walls, cuts, things, clear, lids] = [
		piles.walls.heap(),
		piles.cuts.heap(),
		piles.things.heap(),
		piles.clear.heap(),
		piles.lids.heap(),
	];
	shaded(walls, solids);
	await pause();
	// (What is not cut fine has all the light that there is.)
	for (const { normal } of [cuts, things, clear, lids])
		for (let i = 3; i < normal.length; i += 4) normal[i] = 127;
	return {
		drawn: [walls, cuts, things],
		lids: [lids],
		clear: [clear],
		casting: [cuts, things, piles.unseen.heap()],
	};
}
