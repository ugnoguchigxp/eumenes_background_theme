/** What a stage at a station is laid out by: what stands about there, the ways round it, and from where those who act are seen. */
import type { P } from "../../algorithms/house/pieces";
import {
	benchesIn,
	GATES,
	gatesOf,
	type House,
	type Rect,
	type StationPlan,
	takes,
} from "../../algorithms/station";
import type { StagePlan } from "../../play";
import { fallsFrom } from "../../algorithms/grounds/layouts/kind";
import { seenFrom, type View } from "../view";
import { waysOf } from "../ways";
import { inside, into, outOf, type Put, rectOut } from "./put";

export type Shot = StagePlan["shots"][string];
export type Mark = StagePlan["marks"][string];
type Marks = Readonly<Record<string, Mark>>;
/** What stands there; `low`: one looks over it. */
export type Block = Rect & { low?: true };

const about = ([x, z]: P, wide: number, deep: number): Rect => ({
	x: [x - wide / 2, x + wide / 2],
	z: [z - deep / 2, z + deep / 2],
});
const ordered = (a: number, b: number): P => [Math.min(a, b), Math.max(a, b)];

/** What stands on the platforms and before the houses, and where the stairs are: as the station has it. */
export function standing({
	sheds,
	fittings,
	holes,
	lanes,
	flights,
	doors,
	vault,
}: StationPlan): Block[] {
	return [
		...(vault?.xs ?? []).flatMap((x) =>
			[vault!.front, vault!.back].map((z) =>
				about([x, z], 0.66, vault!.rib + 0.34),
			),
		),
		...sheds.flatMap(({ xs, zs }) =>
			xs.flatMap((x) => zs.map((z) => about([x, z], 0.36, 0.36))),
		),
		...fittings.flatMap(({ kind, x, z, turn }): Block[] => {
			const size =
				kind === "name"
					? [2.5, 0.2]
					: kind === "post"
						? [0.3, 0.3]
						: kind === "bench" ||
							  kind === "vending" ||
							  kind === "kiosk" ||
							  kind === "cart"
							? takes[kind]
							: undefined;
			if (!size) return [];
			const own = rectOut({ x, z, turn }, about([0, 0], size[0]!, size[1]!));
			return [kind === "bench" ? { ...own, low: true } : own];
		}),
		...holes,
		...lanes.map(({ x, z, turn, long, wide }) => ({
			x: ordered(x, x - Math.sign(turn) * long),
			z: [z - wide / 2 - 0.1, z + wide / 2 + 0.1] as const,
		})),
		...flights
			.filter(({ kind }) => kind === "lift")
			.map(({ x, z }) => about([x, z], 3.2, 3.2)),
		...doors.map(({ x, z }) => ({ x, z: [z - 0.15, z + 0.15] as const })),
	];
}

/** What stands in a house, and its walls: in its own frame. */
export function within(
	house: House,
	seen: StationPlan["asked"]["seen"],
): { blocks: Block[]; open: number; before: number } {
	const { wide, deep, thick, gate, door, office } = house;
	const half = wide / 2;
	const gates = gatesOf(gate[1] - gate[0] + 0.5, seen);
	const middle = (gate[0] + gate[1]) / 2;
	const wall = (x: P, z: P): Block => ({ x, z });
	return {
		/** The middle of the way through the gates that stands open, and where one comes to them. */
		open: middle + gates.open,
		before: -thick - GATES - gates.long / 2,
		blocks: [
			wall([-half, gate[0]], [-thick, 0]),
			wall([gate[1], half], [-thick, 0]),
			wall([-half, door[0]], [-deep, thick - deep]),
			wall([door[1], half], [-deep, thick - deep]),
			wall([-half, office + 0.02], [-deep, 0]),
			wall([half - thick, half], [-deep, 0]),
			...gates.at.map((x): Block => ({
				x: [middle + x, middle + x + gates.wide],
				z: [-thick - GATES - gates.long / 2, -thick - GATES + gates.long / 2],
				low: true,
			})),
			// (What tickets come out of, and the shelf before the window.)
			{
				x: [office, office + (seen === "1980" || seen === "now" ? 0.18 : 0.06)],
				z: [-deep, 0],
				low: true,
			},
			...benchesIn(house).map(({ at: [x, , z], turn }): Block => ({
				...rectOut({ x, z, turn }, about([0, 0], ...takes.bench)),
				low: true,
			})),
		],
	};
}

/** Metres to the nearest of what stands there, and to the edge of where one may go. */
export function freeAt(ground: Rect, blocks: readonly Block[]) {
	// (Whatever stands beyond its edge is further off than that edge.)
	const there = blocks.filter(
		({ x, z }) =>
			x[0] < ground.x[1] &&
			x[1] > ground.x[0] &&
			z[0] < ground.z[1] &&
			z[1] > ground.z[0],
	);
	return (at: P): number => {
		let least = inside(ground, at);
		for (const it of there) least = Math.min(least, -inside(it, at));
		return least;
	};
}
export const moved = (put: Put, blocks: readonly Block[]): Block[] =>
	blocks.map((it) => ({ ...rectOut(put, it), ...(it.low && { low: true }) }));
/** As a place and a turn put into another. */
export const facing = (
	{ at: [x, , z], turn }: Pick<House, "at" | "turn">,
	/** What of its own frame comes to be the middle of the stage. */
	[a, b]: P,
): Put => {
	const half: Put = { x: 0, z: 0, turn: Math.PI - turn };
	const [px, pz] = outOf(half, [x, z]);
	return { x: a - px, z: b - pz, turn: half.turn };
};
export { into, outOf };

/** The marks, each with whether one can fall there on one's back or on one's face. */
export const fallen = (
	marks: Marks,
	free: (at: P) => number,
	level: (at: P) => number,
): StagePlan["marks"] =>
	Object.fromEntries(
		Object.entries(marks).map(([name, mark]) => {
			const clear = ([x, z]: P) =>
				Array.from({ length: 20 }, (_, i): P => {
					const t = (i + 1) / 20;
					return [
						mark.at[0] + (x - mark.at[0]) * t,
						mark.at[1] + (z - mark.at[1]) * t,
					];
				}).every(
					(at) =>
						free(at) > 0.24 && Math.abs(level(at) - level(mark.at)) < 0.05,
				);
			const [behind, before] = fallsFrom(mark);
			return [
				name,
				{
					...mark,
					...(!clear(behind) && { tight: true as const }),
					...(clear(before) && { open: true as const }),
				},
			];
		}),
	);

const ASPECT = 16 / 9;
/** Whether nothing that is higher than a table stands between an eye and what it looks at. */
export const sees = (blocks: readonly Block[], from: P, to: P, room = 0.12) =>
	blocks.every((it) => {
		if (it.low) return true;
		const many = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.1);
		for (let k = 0; k < many; k++) {
			const t = k / many;
			const at: P = [
				from[0] + (to[0] - from[0]) * t,
				from[1] + (to[1] - from[1]) * t,
			];
			if (inside(it, at) > -room) return false;
		}
		return true;
	});
type Point = readonly [x: number, y: number, z: number];
/** The view from an eye that frames all of some points, and no more. */
export function framed(
	eye: Point,
	points: readonly Point[],
	margin = 0.06,
): View {
	const ways = points.map(([x, y, z]) => {
		const [a, b, c] = [x - eye[0], y - eye[1], z - eye[2]];
		return [Math.atan2(a, -c), Math.atan2(b, Math.hypot(a, c))] as const;
	});
	const middle = (all: readonly number[]) =>
		(Math.min(...all) + Math.max(...all)) / 2;
	let [yaw, pitch] = [
		middle(ways.map(([it]) => it)),
		middle(ways.map(([, it]) => it)),
	];
	const view = (fov: number): View => ({
		eye: [...eye],
		to: [
			eye[0] + Math.sin(yaw) * Math.cos(pitch) * 4,
			eye[1] + Math.sin(pitch) * 4,
			eye[2] - Math.cos(yaw) * Math.cos(pitch) * 4,
		],
		fov,
	});
	let tan = 1;
	// (Those further from its middle lie closer together: it is put right a few times.)
	for (let k = 0; k < 4; k++) {
		const at = seenFrom(view(90));
		const all = points.map(([x, y, z]) => at([x, z], y));
		if (all.some(({ far }) => far < 0.2)) return view(179);
		const [xs, ys] = [
			all.map(({ x }) => (x - 0.5) * 2 * ASPECT),
			all.map(({ y }) => (0.5 - y) * 2),
		];
		tan =
			Math.max(
				...xs.map((it) => Math.abs(it) / ASPECT),
				...ys.map((it) => Math.abs(it)),
			) /
			(1 - 2 * margin);
		yaw += Math.atan(middle(xs)) * 0.9;
		pitch += Math.atan(middle(ys)) * 0.9;
	}
	const at = seenFrom(view(90));
	const all = points.map(([x, y, z]) => at([x, z], y));
	tan =
		Math.max(...all.flatMap(({ x, y }) => [x - 0.5, y - 0.5]).map(Math.abs)) *
		2;
	return view((Math.atan(tan / (1 - 2 * margin)) * 360) / Math.PI);
}
const rounded = ({ eye, to, fov }: View): Omit<Shot, "means"> => {
	const by = (all: readonly number[]) =>
		all.map((it) => Math.round(it * 1000) / 1000) as [number, number, number];
	return { eye: by(eye), to: by(to), fov: Math.round(fov * 10) / 10 };
};

/** The same view, or as much wider a one as it takes for all who stand there to be in it from head to foot. */
export function holding(
	view: View,
	marks: Marks,
	level: (at: P) => number,
): View {
	for (let { fov } = view; ; fov += 1) {
		const seen = seenFrom({ ...view, fov });
		const all = Object.values(marks).every(({ at }) =>
			[-0.05, 1.86].every((up) => {
				const { x, y } = seen([at[0], at[1]], level(at) + up);
				return Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) < 0.47;
			}),
		);
		if (all || fov >= 64) return { ...view, fov };
	}
}

/** All who stand there from head to foot, from whichever of some eyes sees them with the narrowest view. */
export function whole(
	eyes: readonly Point[],
	marks: Marks,
	level: (at: P) => number,
	blocks: readonly Block[],
	least = 30,
): Omit<Shot, "means"> {
	const points = Object.values(marks).flatMap(({ at }) =>
		[-0.05, 1.86].map((up): Point => [at[0], level(at) + up, at[1]]),
	);
	let best: View | undefined;
	let found = Infinity;
	for (const eye of eyes) {
		const view = framed(eye, points);
		const hidden = Object.values(marks).filter(
			({ at }) => !sees(blocks, [eye[0], eye[2]], at),
		).length;
		const bad = view.fov + hidden * 12;
		if (bad < found) [best, found] = [view, bad];
	}
	return rounded({ ...best!, fov: Math.max(least, best!.fov) });
}

/** One or two who stand there from near by, so that their faces are seen: from before them, or from as little to the side as there is room. */
export function close(
	names: readonly string[],
	marks: Marks,
	/** Which way they look, as seen from above: 0 to those who watch. */
	front: number,
	free: (at: P) => number,
	level: (at: P) => number,
	blocks: readonly Block[],
	/** Metres up from their feet to what one looks at. */
	aims = 1.12,
): Omit<Shot, "means"> {
	const own = names.map((it) => marks[it]!.at);
	const others = Object.entries(marks)
		.filter(([name]) => !names.includes(name))
		.map(([, { at }]) => at);
	const [x, z] = [0, 1].map(
		(k) => own.reduce((sum, at) => sum + at[k]!, 0) / own.length,
	) as [number, number];
	const foot = level([x, z]);
	let best: Omit<Shot, "means"> | undefined;
	let found = Infinity;
	for (const far of [3.9, 3.5, 3.1, 2.8, 2.5, 2.2])
		for (const aside of [0, 12, -12, 24, -24, 36, -36, 50, -50, 65, -65]) {
			const way = front + (aside * Math.PI) / 180;
			const eye: P = [x + Math.sin(way) * far, z + Math.cos(way) * far];
			if (free(eye) < 0.12) continue;
			const hidden = own.filter((at) => !sees(blocks, eye, at)).length;
			const passed = Math.min(
				9,
				...others.map((it) => Math.hypot(it[0] - eye[0], it[1] - eye[1])),
				...others.map(
					(it) =>
						Math.hypot(it[0] - (eye[0] + x) / 2, it[1] - (eye[1] + z) / 2) +
						0.25,
				),
			);
			const bad =
				Math.abs(aside) / 50 +
				Math.abs(far - 3.5) * 0.35 +
				hidden * 4 +
				Math.max(0, 0.75 - passed) * 3;
			if (bad >= found) continue;
			found = bad;
			best = {
				eye: [eye[0], foot + 1.5, eye[1]],
				to: [x, foot + aims, z],
				fov: Math.min(44, 34 * (3.9 / far) ** 0.6),
			};
		}
	return rounded(
		(best ?? {
			eye: [x, foot + 1.5, z + 2.5],
			to: [x, foot + aims, z],
			fov: 40,
		}) as View,
	);
}

/** From every mark to every other, or nothing where there is no way. */
export const waysIn = (
	marks: Marks,
	{ x, z }: Rect,
	free: (at: P) => number,
	also: Parameters<typeof waysOf>[3] = {},
): StagePlan["ways"] | undefined =>
	waysOf(
		marks,
		[
			[x[0], z[0]],
			[x[1], z[0]],
			[x[1], z[1]],
			[x[0], z[1]],
		],
		free,
		also,
	);
