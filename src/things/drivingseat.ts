import {
	block,
	cornered,
	line,
	meshOf,
	post,
	rounds,
	boxed,
	solid,
	swept,
	type V,
} from "../algorithms/solid";
import {
	covers,
	cushion,
	flatOf,
	inOrder,
	leant,
	moved,
	stoodUp,
} from "./kit/soft";
import { alike, thing } from "./kit/thing";

/** How wide its cushions are, how thick, and how deep one sits on it. */
const WIDE = 0.48;
const THICK = 0.1;
const DEEP = 0.46;
/** Each wheel: how large, how thick its rim is, and how far it lies back, in radians from upright. */
const wheels = {
	car: { wide: 0.37, thick: 0.03, back: 0.5 },
	bus: { wide: 0.46, thick: 0.032, back: 0.95 },
} as const;
/** How high the middle of it is over the seat, and how far before whoever sits there: clear of their legs. */
const OVER = 0.37;
const BEFORE = 0.45;
/** Where the post beside the seat stands that the wheel is on, and how far it goes round it to be out of the way. */
const POST = -0.34;
const AWAY = (80 * Math.PI) / 180;
const PIPE = 0.036;

export const drivingseat = thing({
	means:
		"A seat out of a car, a lorry or a bus with a wheel to steer by: the wheel stands beside it on an arm, and whoever has sat down draws it before them",
	values: {
		seat: {
			means: "how high one sits on it",
			usual: 0.42,
			least: 0.34,
			most: 0.52,
		},
		back: {
			means:
				"how far its back goes up over that, without what the head is before",
			usual: 0.52,
			least: 0.36,
			most: 0.6,
		},
		wheel: {
			means:
				"its wheel: upright as in a car, large and flat as in a bus, or none at all, for whoever only goes along",
			usual: "car",
			of: ["car", "bus", "none"],
		},
		cover: {
			means: "what it is covered with",
			usual: "nap-blue",
			of: covers,
		},
	},
	make({ seat, back, wheel, cover }) {
		const [soft, body, frame, rim, hub] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const crown = 0.014;
		const deck = seat - THICK;
		const front = DEEP / 2;
		// A foot, what the cushion lies on, and two rails on the floor.
		boxed(
			body,
			cornered(WIDE * 0.86, DEEP * 0.8, 0.03, 3),
			rounds([
				[-0.02, 0.022],
				[0, 0.022, 0.01],
				[0, deck + 0.004, 0.012],
				[-0.02, deck + 0.004],
			]),
		);
		for (const g of [-1, 1])
			block(
				frame,
				[g * 0.17 - 0.022, 0, -front],
				[g * 0.17 + 0.022, 0.026, front],
				0.004,
			);
		cushion(soft, [WIDE, THICK, DEEP], moved(0, deck, 0), {
			round: 0.03,
			crown,
		});
		// Its back leans a little, and has a place for the head on two rods.
		const behind = -front + 0.05;
		const foot = seat - 0.03;
		const tilt = 0.2;
		const upright = (y: number, z = 0) =>
			inOrder(moved(0, y, behind + z), leant(tilt, [0, foot, behind]));
		cushion(
			soft,
			[WIDE * 0.96, 0.1, back],
			inOrder(stoodUp(back), upright(foot, -0.05)),
			{ round: 0.035, crown: 0.02 },
		);
		cushion(
			soft,
			[0.25, 0.075, 0.16],
			inOrder(stoodUp(0.16), upright(foot + back + 0.045, -0.035)),
			{ round: 0.03, crown: 0.014 },
		);
		for (const g of [-1, 1]) {
			const on = leant(tilt, [0, foot, behind]);
			post(
				frame,
				on([g * 0.055, foot + back - 0.04, behind]),
				on([g * 0.055, foot + back + 0.09, behind]),
				[0.012, 0.012],
				{ sides: 8 },
			);
		}
		const flat = flatOf(WIDE, DEEP);
		const spots = {
			seat: { at: [0, seat, 0] as const, wide: flat.wide, deep: flat.deep },
		};
		const seats = [[0, seat, 0] as const];
		const grips = {
			both: alike({ palm: [WIDE * 0.43, deck * 0.6, 0], into: [-1, 0, 0] }),
		};
		const own = [
			{ name: "seat", stuff: cover, shape: meshOf(soft) },
			{ name: "foot", stuff: "black-steel" as const, shape: meshOf(body) },
			{ name: "frame", stuff: "steel" as const, shape: meshOf(frame) },
		];
		if (wheel === "none") return { parts: own, grips, spots, seats };

		const { wide, thick, back: lies } = wheels[wheel];
		const round = (wide - thick) / 2;
		const [c, s] = [Math.cos(lies), Math.sin(lies)];
		const at: V = [0, seat + OVER, BEFORE];
		/** To whoever drives, and up along the wheel. */
		const axis: V = [0, s, -c];
		const on = (turn: number, far: number, off = 0): V => [
			far * Math.cos(turn),
			at[1] + far * Math.sin(turn) * c + off * axis[1],
			at[2] + far * Math.sin(turn) * s + off * axis[2],
		];
		const many = 40;
		swept(
			rim,
			line(
				Array.from({ length: many + 1 }, (_, i) =>
					on((2 * Math.PI * i) / many, round),
				),
			),
			[thick, thick],
			{ up: axis, rows: many * 2, sides: 10 },
		);
		// Three spokes, and what is in the middle.
		for (const turn of [0, Math.PI, -Math.PI / 2])
			swept(
				hub,
				line([
					on(turn, 0.03, -0.012),
					on(turn, round * 0.6, -0.012),
					on(turn, round, 0),
				]),
				[0.012, 0.034],
				{ up: axis, rows: 8, sides: 8 },
			);
		post(hub, on(0, 0, -0.045), on(0, 0, 0.008), [0.1, 0.088], {
			sides: 24,
			bevel: 0.006,
		});
		const arm = solid();
		const elbow: V = [POST, at[1] - 0.16, 0.12];
		const under = on(0, 0, -0.04);
		const low: V = [0, under[1] - 0.1 * s - 0.02, under[2] + 0.1 * c + 0.02];
		swept(
			arm,
			line([
				[POST, at[1] - 0.17, 0],
				elbow,
				[POST * 0.8, low[1] - 0.01, low[2] - 0.05],
				[POST * 0.35, low[1], low[2] + 0.01],
				low,
				under,
			]),
			[PIPE, PIPE],
			{ rows: 36, sides: 12 },
		);
		// The post that it goes round stands on the frame of the seat.
		const stand = solid();
		post(stand, [POST, 0, 0], [POST, at[1] - 0.14, 0], [0.05, 0.05], {
			sides: 16,
		});
		block(stand, [POST - 0.05, 0, -0.06], [-0.14, 0.024, 0.06], 0.004);
		return {
			parts: [
				...own,
				{ name: "post", stuff: "black-steel", shape: meshOf(stand) },
				{ name: "arm", stuff: "black-steel", shape: meshOf(arm), on: "arm" },
				{ name: "rim", stuff: "shell", shape: meshOf(rim), on: "wheel" },
				{ name: "hub", stuff: "shell-low", shape: meshOf(hub), on: "wheel" },
			],
			joints: [
				{
					name: "arm",
					at: [POST, 0, 0],
					turns: { about: [0, -1, 0], most: AWAY },
				},
				{ name: "wheel", at, turns: { about: axis, most: Math.PI } },
			],
			grips,
			spots,
			seats,
			steers: { round, thick },
		};
	},
});
