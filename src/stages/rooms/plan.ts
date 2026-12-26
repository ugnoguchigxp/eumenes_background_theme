/**
 * A room of any kind as a stage: what is asked for makes the room (../../rooms), and where one stands, goes and looks
 * from in it follows from how it came out. All of that is called the same in every room, so that a work can change its
 * room and stay as it is. This is where a work plays indoors, if nothing speaks against it.
 */
import {
	boundsOf,
	ceilingOf,
	inside,
	type P,
	type RoomPlan,
	toWalls,
} from "../../algorithms/rooms";
import { outsideValues } from "../../algorithms/outside";
import { mended, type Values } from "../../algorithms/values";
import type { StagePlan } from "../../play";
import {
	type Planned,
	planRoom,
	roomAsked,
	type RoomValues,
	roomValues,
} from "../../rooms";
import { rugValues } from "./floors";
import { leaves, type Name, type Placed, placesIn } from "./places";
import { frames, seenFrom, type View, wholeOf } from "../view";
import { plansByName } from "../plans";

type Shot = StagePlan["shots"]["wide"];
const { wide, deep } = roomValues;
/** What may be asked of it: any of the values of a room, but none so small that people have no room in it. */
const values: Values = {
	...roomValues,
	wide: { ...wide, least: 4.6 },
	deep: { ...deep, least: 4 },
};
const choices = { ...outsideValues, ...rugValues, ...values };

/** Of these there is a whole number. */
const counts = ["windows", "doors", "gates", "pillars", "lamps"];

/** Metres from what the camera goes by, and how high it is there. */
const PAST = 0.3;
const EYES = 1.45;
const line = (a: P, b: P, t: number): P => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
];
/** Whether nothing that is higher than a table stands between an eye and what it looks at. */
const sees = (plan: RoomPlan, eye: P, at: P) =>
	plan.pillars.every((it) =>
		Array.from({ length: 21 }, (_, i) => line(eye, at, i / 20)).every(
			([x, z]) =>
				Math.hypot(x - it.at[0], z - it.at[1]) > it.wide / 2 + PAST * 0.6,
		),
	);

/** Two who stand side by side, from before them: as near as they are both large in the picture, and no further than the room is seen. */
function before(
	plan: RoomPlan,
	[a, b]: readonly [P, P],
	aims: number,
): Omit<Shot, "means"> {
	const [x, z] = line(a, b, 0.5);
	const all = [3.3, 3.1, 2.9, 2.7, 2.5, 2.3].map((far): View => ({
		eye: [x, 1.4, z + far],
		to: [x, aims, z],
		fov: 34,
	}));
	return (
		all.find(
			(view) =>
				frames(plan, view) &&
				[a, b].every((at) => sees(plan, [x, view.eye[2]], at)),
		) ?? all[3]!
	);
}
/** Somebody from the side, with what is before them. */
function beside(
	plan: RoomPlan,
	{ at, spot }: Placed["marks"][Name],
	others: readonly P[],
): Omit<Shot, "means"> {
	const ahead = Math.atan2(spot[0] - at[0], spot[1] - at[1]);
	let least = Infinity;
	let found: View | undefined;
	for (const far of [2.3, 2, 1.7, 1.4])
		for (let turn = 25; turn <= 120; turn += 5)
			for (const side of [-1, 1]) {
				const way = ahead + (side * turn * Math.PI) / 180;
				const eye: P = [
					at[0] + Math.sin(way) * far,
					at[1] + Math.cos(way) * far,
				];
				const to = line(at, spot, 0.35);
				const view: View = {
					eye: [eye[0], EYES + 0.05, eye[1]],
					to: [to[0], 1.18, to[1]],
					fov: 40,
				};
				const [middle, walls] = [
					line(eye, at, 0.5),
					inside(plan.outline, eye) ? toWalls(plan.outline, eye) : -1,
				];
				if (walls < PAST || !sees(plan, eye, at)) continue;
				const passed = Math.min(
					9,
					...others.map((it) =>
						Math.min(
							Math.hypot(it[0] - eye[0], it[1] - eye[1]),
							Math.hypot(it[0] - middle[0], it[1] - middle[1]) + 0.3,
						),
					),
				);
				const bad =
					Math.abs(turn - 60) / 60 +
					(2.3 - far) * 0.5 +
					(frames(plan, view) ? 0 : 3) +
					Math.max(0, 0.8 - passed) * 2;
				if (bad < least) [least, found] = [bad, view];
			}
	return (
		found ?? {
			eye: [at[0], EYES, at[1] + 2.2],
			to: [at[0], 1.1, at[1]],
			fov: 40,
		}
	);
}
/** All who stand there from high up, however far apart they are. */
function over(marks: readonly P[]): Omit<Shot, "means"> {
	const { left, right, back, front } = boundsOf(marks);
	const [x, z] = [(left + right) / 2, (back + front) / 2];
	for (let far = 4; ; far += 0.25) {
		const view: View = {
			eye: [x, far * 0.86, z + far * 0.51],
			to: [x, 0, z - 0.2],
			fov: 42,
		};
		const seenAt = seenFrom(view);
		const all = marks.every((at) =>
			[0, 1.8].every((up) => {
				const seen = seenAt(at, up);
				return (
					seen.far > 0 &&
					Math.min(seen.x, 1 - seen.x, seen.y, 1 - seen.y) > 0.05
				);
			}),
		);
		if (all) return view;
	}
}

const styles: Record<string, string> = {
	japanese: "a Japanese house",
	chinese: "a Chinese house",
	"middle-eastern": "a house of the Middle East",
	medieval: "a castle or an old inn",
	loft: "a workshop of brick and steel",
	garage: "a garage, with a wide door for a car",
	warehouse: "a warehouse: a high hall of steel with a shutter",
	western: "a Western house",
};

/** What the plate of the switch is of, where it is not white. */
const plates: Record<string, string> = {
	japanese: "brass",
	chinese: "brass",
	"middle-eastern": "brass",
	medieval: "brass",
	loft: "steel",
	garage: "steel",
	warehouse: "steel",
};
function staged(plan: Planned, whole: View, placed: Placed, style: string) {
	const low = isLow(plan);
	const { marks: at, table, seats, ways } = placed;
	const [x, z] = line(at["behind-table"].at, at["behind-table-beside"].at, 0.5);
	const all = Object.values(at).map((it) => it.at);
	const except = (name: Name) =>
		Object.entries(at).flatMap(([other, it]) =>
			other === name ? [] : [it.at],
		);
	const { up } = ceilingOf(plan);
	const { size: beam, over: battens } = plan.ceiling.beams ?? {};
	const under =
		Math.min(...plan.outline.map(up)) -
		(beam?.[1] ?? 0) -
		(battens?.size[1] ?? 0);
	const within = {
		walls: plan.outline,
		stands: [
			...plan.pillars.map(({ at, wide }) => ({ from: at, to: at, wide })),
			...leaves(plan).map(([from, to]) => ({ from, to, wide: 0.05 })),
		],
	};
	const top = { high: table.high, tight: true as const };
	const seat = (means: string, i: 0 | 1, by: Name) => ({
		means,
		by: [by] as const,
		at: seats[i],
		yaw: 0,
		prop: "stool",
		values: { wide: 0.32 },
		draws: 0.32,
	});
	const cushion = (means: string, i: 0 | 1, by: Name) => ({
		means,
		by,
		kind: "floor" as const,
		at: seats[i],
	});
	const said = [
		"The seat at the table there: a stool, or a cushion where the floor is of tatami",
		"The one next to it",
	] as const;
	const stage: StagePlan = {
		version: 2,
		means: `A room of ${styles[style] ?? styles.western}, with a table and two seats. Its style can be chosen for a scene indoors`,
		marks: {
			"behind-table": {
				means: "Behind the table, facing whoever watches",
				...at["behind-table"],
				...top,
			},
			"behind-table-beside": {
				means:
					"Behind the same table, within reach of whoever is at `behind-table`",
				...at["behind-table-beside"],
				...top,
			},
			"floor-middle": {
				means: "In the middle of the room, where there is most room",
				...at["floor-middle"],
			},
			"floor-middle-beside": {
				means: "There too, within reach of whoever is at `floor-middle`",
				...at["floor-middle-beside"],
			},
			"by-the-window": {
				means:
					"At a window, looking out; in a room without one, before the wall",
				...at["by-the-window"],
			},
			"inside-door": {
				means: "Just inside the door, beside the switch of the light",
				...at["inside-door"],
			},
		},
		places: {
			"table-middle": {
				means: "On the table, between `behind-table` and `behind-table-beside`",
				by: ["behind-table", "behind-table-beside"],
				at: [x, at["behind-table"].spot[1]],
				high: table.high,
			},
		},
		fixtures: {
			// (Nobody puts candles on or out at the wall.)
			...(plan.lamps.some(({ kind }) => kind !== "candles") && {
				light: {
					means: "The light under the ceiling, by its switch at the door",
					by: ["inside-door"] as const,
					at: placed.switch.at,
					high: placed.switch.high,
					yaw: placed.switch.yaw,
					prop: "toggle",
					values: { stuff: plates[style] ?? "white-plastic" },
					on: plan.sun === "none" ? everyTime : (["evening", "night"] as const),
				},
			}),
			...(!low && {
				"table-seat": seat(said[0], 0, "behind-table"),
				"table-seat-beside": seat(said[1], 1, "behind-table-beside"),
			}),
		},
		...(low && {
			seats: {
				"table-seat": cushion(said[0], 0, "behind-table"),
				"table-seat-beside": cushion(said[1], 1, "behind-table-beside"),
			},
		}),
		ways,
		narrow: true,
		reach: [
			["behind-table", "behind-table-beside"],
			["floor-middle", "floor-middle-beside"],
		],
		streams: {},
		shots: {
			wide: { means: "All of the room", ...whole },
			medium: {
				means: "Close to the two in the middle of the room",
				...before(
					plan,
					[at["floor-middle"].at, at["floor-middle-beside"].at],
					1.2,
				),
			},
			"at-the-table": {
				means: "Close to those behind the table",
				...before(
					plan,
					[at["behind-table"].at, at["behind-table-beside"].at],
					low ? 0.95 : 1.05,
				),
			},
			tabletop: {
				means: "Down onto the table: what lies there, and hands",
				eye: [x, Math.min(table.high + 1.03, up([x, z]) - 0.2), z + 2.1],
				to: [x, table.high, z + 0.56],
				fov: 40,
			},
			"at-the-window": {
				means: "Whoever is at the window, from the side",
				...beside(plan, at["by-the-window"], except("by-the-window")),
			},
			"at-the-door": {
				means: "Whoever is at the door, from the side",
				...beside(plan, at["inside-door"], except("inside-door")),
			},
			above: {
				means: "All the marks from high up: who is where",
				...over(all),
			},
		},
		opening: "wide",
		within,
		// (No picture is taken from between the beams.)
		roam: { ...within, high: under - 0.15 },
	};
	return stage;
}
/** Nobody puts a chair on tatami. */
const isLow = ({ finish }: Planned) => finish.floor === "tatami-floor";
const everyTime = ["morning", "day", "evening", "night"] as const;

export type RoomStage = { planned: Planned; stage: StagePlan; placed: Placed };
/** Rooms that have been asked for: a page asks for the same one again and again. */
const known = new Map<string, RoomStage>();
const KEPT = 40;
/** What of all that is asked for a room is not as it was asked for, and how it is. */
function otherwise(
	asked: RoomValues,
	got: RoomValues,
	{ walls, pillars, lamps }: Planned,
): StagePlan["instead"] {
	const openings = walls.flatMap((wall) => wall.openings);
	const many = (what: "window" | "door" | "gate") =>
		openings.filter(({ is }) => is === what).length;
	const { shape, doorOpen, gateOpen } = got;
	const all = {
		shape,
		wide: Math.round(got.wide * 100) / 100,
		deep: Math.round(got.deep * 100) / 100,
		windows: many("window"),
		doors: many("door"),
		doorOpen,
		gates: many("gate"),
		gateOpen,
		pillars: pillars.length,
		lamps: lamps.length,
	};
	const other = Object.entries(all).filter(([name, it]) => {
		const own = asked[name as keyof typeof all];
		return typeof it === "number"
			? Math.abs(it - Number(own)) > 0.005
			: it !== own;
	});
	return other.length ? Object.fromEntries(other) : undefined;
}
/** A room so small, or so full of doors and pillars, that people do not find a place in it gets larger and emptier until they do. */
function roomy(own: Readonly<Record<string, string | number>>): RoomStage {
	const asked = roomAsked(own);
	const { wide, deep, windows, doors, gates, pillars } = asked;
	const larger = (by: number) => ({
		...own,
		wide: Math.min(roomValues.wide.most, wide * by),
		deep: Math.min(roomValues.deep.most, deep * by),
	});
	const fewer = (
		most: readonly [
			windows: number,
			doors: number,
			pillars: number,
			gates: number,
		],
	) => ({
		doorOpen: 0,
		windows: Math.min(most[0], windows),
		doors: Math.min(most[1], doors),
		pillars: Math.min(most[2], pillars),
		gates: Math.min(most[3], gates),
	});
	const least = fewer([3, 1, 0, 1]);
	const tries = [
		...[1, 1.12, 1.25].map(larger),
		{ ...larger(1.25), ...fewer([8, 2, 4, 2]) },
		{ ...larger(1.25), ...fewer([5, 1, 2, 1]) },
		{ ...larger(1.25), ...least },
		{ ...larger(1.6), ...least },
		{ ...own, ...least, shape: "box", wide: 6, deep: 5 },
	];
	const seen = new Set<string>();
	for (const it of tries) {
		// (One that is as large as can be, or has no more than that in it, is the same again.)
		if (seen.size === seen.add(JSON.stringify(roomAsked(it))).size) continue;
		const planned = planRoom(it);
		const whole = wholeOf(planned);
		const placed = placesIn(planned, whole, isLow(planned));
		if (!placed) continue;
		const instead = otherwise(asked, roomAsked(it), planned);
		const stage = staged(planned, whole, placed, asked.style);
		return {
			planned,
			placed,
			stage: { ...stage, values: choices, ...(instead && { instead }) },
		};
	}
	throw new RangeError("a room in which nobody finds a place to stand");
}
/** The room that is asked for, and the stage that it makes. What is not to be had is put right, or left out. */
export function roomFor(
	asked: Readonly<Record<string, unknown>> = {},
): RoomStage {
	const own = Object.fromEntries(
		Object.entries(mended(values, asked)).map(([name, it]) => [
			name,
			counts.includes(name) ? Math.round(Number(it)) : it,
		]),
	);
	const key = JSON.stringify(own);
	const old = known.get(key);
	if (old) return old;
	const made = roomy(own);
	if (known.size >= KEPT) known.delete(known.keys().next().value!);
	known.set(key, made);
	return made;
}

export const roomStages = plansByName(["room"], () => ({
	...roomFor().stage,
	as: (asked) => roomFor(asked).stage,
}));
