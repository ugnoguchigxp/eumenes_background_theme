/** Where a station's house stands, and how one goes through it: from the street up its steps, by the gates and on to a platform. Numbers alone. */
import { stairsValues, treadsOf } from "../climbs";
import { frame, type P, point } from "../house/pieces";
import { understood } from "../values";
import type { V } from "../vector";
import { GROUND, type Platform, type Rect } from "./deck";
import { type Crossing, type Flight, type Lane, stepsOf } from "./exits";
import type { StationAsked, Tell } from "./styles";

/** A house of the station, in a frame of its own: x along it, the platform before it on the side of +z, the street behind it. */
export type House = {
	style: Exclude<StationAsked["house"], "none">;
	/** The middle of its foot on the platform's side, and how it is turned. */
	at: V;
	turn: number;
	wide: number;
	deep: number;
	/** How high its walls are inside, and how thick those to the outside. */
	high: number;
	thick: number;
	/** Where one goes through: the gates to the platform, and the door to the street. */
	gate: P;
	door: P;
	/** What lies to the left of this is the office; and right of that people wait. */
	office: number;
	wait: number;
};
/** The gates in a hall over the rails: across it at `z`; and `end`, its wall nearest to the street. */
export type Hall = {
	x: number;
	y: number;
	half: number;
	z: number;
	/** Half round for those towards the street in front of the last platform. */
	turn: number;
	end?: number;
};
/** Floor that is laid beside the platforms, with walls down to the ground if it is higher than that. */
export type Floor = Rect & { y: number };
export type Housed = {
	houses: House[];
	halls: Hall[];
	floors: Floor[];
	/** What of the fence behind a platform is left out, and what nothing may stand before. */
	gaps: { on: number; x: P; way: P }[];
	steps: Flight[];
};
/** So much higher than the ground the place before a house is. */
export const PAVED = 0.016;
/** A house's floor goes on for so much before its door. */
export const APRON = 1.9;
/** So far it stands back from the fence. */
export const BACK = 1.15;
/** How wide the place is where all the rails end. */
export const CROSS = 9;
/** How thick a house's walls are, and how far behind the one to the platform the gates stand. */
export const THICK = {
	wood: 0.17,
	brick: 0.36,
	concrete: 0.26,
	panel: 0.18,
	glass: 0.12,
} as const;
export const GATES = 1.3;

const sizes = {
	halt: [8, 5, 1.6],
	small: [11, 6, 2.4],
	town: [15, 7.5, 3.6],
	great: [24, 9.5, 6.4],
} as const satisfies Record<StationAsked["size"], readonly number[]>;
const highs = { wood: 3.3, brick: 4.1, concrete: 3.9, panel: 3.3, glass: 3.9 };

export function housed(
	asked: StationAsked,
	platforms: readonly Platform[],
	tracks: readonly { z: number }[],
	{
		crossings,
		lanes,
	}: { crossings: readonly Crossing[]; lanes: readonly Lane[] },
	boards: readonly Rect[],
	seed: number,
	tell: Tell,
): Housed {
	const out: Housed = {
		houses: [],
		halls: [],
		floors: [],
		gaps: [],
		steps: [],
	};
	const { house, size, long, laid, land, seen } = asked;
	const last = platforms.at(-1)!;
	const [wide, deep, way] = sizes[size];
	const over = crossings.some(({ kind }) => kind === "over");
	/** From a floor down to the street: steps, and a slope for wheels since there are such. */
	const down = (
		f: ReturnType<typeof frame>,
		turn: number,
		x: P,
		z: number,
		y: number,
	) => {
		const rise = y - GROUND;
		if (rise < 0.2) return;
		const own = understood(stairsValues, {
			...stepsOf(land, seen),
			...(seen === "1900" && { of: "stone" }),
			wide: Math.max(1.2, x[1] - x[0] - 0.3),
			rise,
			// (Broad steps in the open are lower and deeper than stairs.)
			riser: 0.12,
			tread: 0.34,
			flight: 16,
			guard: "rails",
			hands: 1,
		});
		const run = treadsOf(own).at(-1)!.far;
		const put = (
			kind: Flight["kind"],
			values: Flight["asked"],
			at: V,
			by: number,
		) => {
			const [px, , pz] = point(f, at);
			out.steps.push({
				on: -1,
				kind,
				asked: values,
				x: px,
				y: GROUND,
				z: pz,
				turn: turn + by,
				seed: (seed + 50 + out.steps.length * 13) % 1000,
			});
		};
		put("stairs", own, [(x[0] + x[1]) / 2, 0, z - run - 0.012], Math.PI);
		if (seen === "now" && rise > 0.3) {
			const far = rise * 12 + 1.5 * (Math.ceil(rise / 0.75) - 1);
			put(
				"ramp",
				{ rise, wide: 1.4, guard: "rails" },
				[x[1] + far, 0, z + APRON / 2],
				Math.PI / 2,
			);
		}
	};
	const build = (at: V, turn: number, room: number) => {
		if (house === "none") return;
		const w = Math.min(wide, room);
		const gate: P = [-way / 2, way / 2];
		out.houses.push({
			style: house,
			at,
			turn,
			wide: w,
			deep,
			high: highs[house] * (size === "great" ? 1.2 : 1),
			thick: THICK[house],
			gate,
			door: [-way / 2 - 0.2, way / 2 + 0.2],
			office: -way / 2 - 0.5,
			wait: way / 2 + 0.5,
		});
		const f = frame(at, turn);
		const place = (x: P, z: P): Floor => {
			const [a, b] = [point(f, [x[0], 0, z[0]]), point(f, [x[1], 0, z[1]])];
			const by = (p: number, q: number): P => [Math.min(p, q), Math.max(p, q)];
			return { x: by(a[0], b[0]), z: by(a[2], b[2]), y: at[1] };
		};
		const apron: P = [-way / 2 - 0.9, way / 2 + 0.9];
		out.floors.push(place(apron, [-deep - APRON, -deep]));
		down(f, turn, apron, -deep - APRON, at[1]);
		// The place before it, where the street comes up to it.
		out.floors.push({
			...place([-w / 2 - 3, w / 2 + 3], [-deep - APRON - 16, -deep]),
			y: GROUND + PAVED,
		});
		return { f, place };
	};

	if (laid === "terminus") {
		// All the platforms begin at one that lies across them, and the house stands behind that.
		const [z0, z1] = [last.back - 1.5, platforms[0]!.front + 4];
		const x1 = -long / 2;
		out.floors.push({ x: [x1 - CROSS, x1], z: [z0, z1], y: last.high });
		build(
			[x1 - CROSS, last.high, (z0 + z1) / 2],
			Math.PI / 2,
			Math.min(30, z1 - z0),
		);
		return out;
	}
	if (over) {
		// One leaves through the hall over the rails: the gates are between the stairs of the last platform and those to the street.
		for (const [k, { kind, x, half, z, level }] of crossings.entries()) {
			if (kind !== "over") continue;
			const own = lanes.filter((it) => it.of === k);
			const inner = own.filter((it) => it.on >= 0);
			if (!inner.length) continue;
			// (Of the stairs and the lifts to one side of the rails, what is nearest to the platforms.)
			for (const s of [-1, 1] as const) {
				const near = (all: typeof own, way: -1 | 1) =>
					Math.max(...all.map((it) => way * it.z + it.wide / 2)) * way;
				const last = near(inner, s);
				const streets = own.filter((it) => it.on < 0 && s * (it.z - last) > 0);
				if (!streets.length) continue;
				out.halls.push({
					x,
					y: level,
					half,
					z: (last + near(streets, s > 0 ? -1 : 1)) / 2,
					turn: s < 0 ? Math.PI : 0,
					...(s < 0 ? { end: z[0] + 0.32 } : {}),
				});
			}
		}
		if (house !== "none")
			tell("house", "the station is the hall over its rails", "none");
		return out;
	}
	if (!last.rails.back) {
		const on = platforms.length - 1;
		const none = house === "none";
		const half = none ? 1.3 : Math.min(wide, long * 0.45) / 2;
		const busy = lanes
			.filter((it) => it.on === on)
			.map(({ x, turn, long: l }): P => {
				const to = x - Math.sign(turn) * l;
				return [Math.min(x, to) - 2, Math.max(x, to) + 2];
			});
		// (On the left as a rule: there it leaves the middle of the platform to those who wait.)
		const free = (x: number) =>
			x - half > last.x[0] + 0.5 &&
			x + half < last.x[1] - 0.5 &&
			!busy.some(([a, b]) => x + way / 2 + 1 > a && x - way / 2 - 1 < b);
		const x =
			[-0.24, -0.2, -0.28, -0.12, 0, 0.12, 0.24, -0.33, 0.33]
				.map((k) => k * long)
				.find(free) ?? -0.24 * long;
		if (none) {
			out.gaps.push({ on, x: [x - half, x + half], way: [x - half, x + half] });
			const f = frame([x, last.high, last.back]);
			out.floors.push({
				x: [x - half, x + half],
				z: [last.back - APRON, last.back],
				y: last.high,
			});
			down(f, 0, [-half, half], -APRON, last.high);
			return out;
		}
		out.gaps.push({
			on,
			x: [x - half, x + half],
			way: [x - way / 2 - 0.3, x + way / 2 + 0.3],
		});
		out.floors.push({
			x: [x - half, x + half],
			z: [last.back - BACK, last.back],
			y: last.high,
		});
		build([x, last.high, last.back - BACK], 0, 2 * half);
		return out;
	}
	// Rails lie behind the last platform: it stands beyond them, where one comes over or under them.
	if (house === "none") return out;
	const far = Math.min(...tracks.map(({ z }) => z)) - 2.4;
	const lane = lanes.find((it) => it.on < 0);
	const from = boards[0]?.x[0];
	// (Of one that goes down the end on the ground is the upper one.)
	const up = lane ? -Math.sign(lane.turn) : 0;
	const x = lane
		? lane.down
			? lane.x + up * (lane.long + way / 2 + 2.4)
			: lane.x - up * (way / 2 + 2.4)
		: from !== undefined
			? from + 1.2
			: 0;
	const y = GROUND + 0.02;
	const z = far - (lane ? 5.4 : 1.6);
	out.floors.push({
		x: [x - wide / 2 - 0.6, x + wide / 2 + 0.6],
		z: [z, far + 0.4],
		y,
	});
	build([x, y, z], 0, wide);
	return out;
}
/** Where a place in a house's own frame is. */
export const inHouse = ({ at, turn }: House, p: V) => point(frame(at, turn), p);
