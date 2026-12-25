import {
	block,
	boxed,
	cornered,
	type Outline,
	post,
	rounds,
	solid,
	type V,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import {
	beside,
	covers,
	cushion,
	flatOf,
	leant,
	moved,
	partsOf,
	pillow,
	put,
	stoodUp,
	inOrder,
	type To,
} from "./kit/soft";
import { alike, seatsOf, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** How wide each kind of arm is; and how much there has to be between them. */
const ARMS = { none: 0, square: 0.16, round: 0.19, wood: 0.05 };
const BETWEEN = 0.5;
/** How thick the frame of its back is, and how far that leans over all of its height. */
const FRAME = 0.12;
const LEAN = 0.07;
/** Metres of a person's width: there is a cushion for each. */
const EACH = 0.6;

/** The front of a rolled arm: upright sides, and a roll over them that stands out; its foot at z = 0, and up is towards -z. */
function rolled(wide: number, high: number): Outline {
	const r = wide / 2;
	const slim = r * 0.8;
	const middle = high - r;
	// (Where the roll meets the sides, on the way down.)
	const low = Math.asin(slim / r);
	const round = 14;
	const turns = Array.from(
		{ length: round + 1 },
		(_, i) => mix(-1, 1, i / round) * (Math.PI - low),
	);
	return (inward) => {
		const corners = [
			...turns.map((turn) => {
				const look = [Math.sin(turn), -Math.cos(turn)] as const;
				const far = r - inward;
				return { at: [far * look[0], -middle + far * look[1]] as const, look };
			}),
			{ at: [slim - inward, -inward] as const, look: [1, 0] as const },
			{ at: [slim - inward, -inward] as const, look: [0, 1] as const },
			{ at: [inward - slim, -inward] as const, look: [0, 1] as const },
			{ at: [inward - slim, -inward] as const, look: [-1, 0] as const },
		];
		return corners;
	};
}

export const sofa = thing({
	means:
		"A soft seat with a back: an armchair, or, as wide as for two or three, a sofa",
	values: {
		wide: {
			means:
				"how wide all of it is: 0.85 for an armchair, 1.5 for two, 2.1 for three",
			usual: 1.5,
			least: 0.75,
			most: 2.6,
		},
		deep: {
			means: "how deep all of it is",
			usual: 0.82,
			least: 0.7,
			most: 1.05,
		},
		high: {
			means: "how high all of it is, to the top of its back",
			usual: 0.82,
			least: 0.62,
			most: 1.15,
		},
		seat: {
			means:
				"how high one sits on it; its back goes at least 0.24 higher than that",
			usual: 0.42,
			least: 0.32,
			most: 0.5,
		},
		clear: {
			means:
				"how far its body is off the floor, on short legs; at 0 it goes down to the floor",
			usual: 0.12,
			least: 0,
			most: 0.2,
		},
		arms: {
			means:
				"what its arms are like: boxes, rolls, a frame of wood, or none at all",
			usual: "square",
			of: ["square", "round", "wood", "none"],
		},
		back: {
			means:
				"what its back is like: loose cushions, one firm pad, or a row of upright folds",
			usual: "cushions",
			of: ["cushions", "firm", "folds"],
		},
		plump: {
			means: "how plump its cushions are: 0 is firm and flat, 1 is very soft",
			usual: 0.5,
			least: 0,
			most: 1,
		},
		pillows: {
			means:
				"how many small pillows of another colour lie at its ends, if there is room beside whoever sits in the middle",
			usual: "none",
			of: ["none", "one", "two"],
		},
		cover: {
			means: "what it is covered with",
			usual: "upholstery",
			of: covers,
		},
		wood: {
			means:
				"what wood its legs are of, and its arms if they are of wood, or what that is painted with",
			usual: "walnut",
			of: finishes,
		},
	},
	make({
		wide,
		deep,
		high,
		seat,
		clear,
		arms,
		back,
		plump,
		pillows,
		cover,
		wood,
	}) {
		const up = Math.min(seat, high - 0.24);
		// (So little under it would be a slit.)
		const low = clear < 0.03 ? 0 : clear;
		const arm = Math.min(ARMS[arms], (wide - BETWEEN) / 2);
		const inner = wide - 2 * arm;
		const [front, rear] = [deep / 2, -deep / 2];
		const thick = Math.min(0.17, (up - low) * 0.55);
		const deck = up - thick;
		const round = mix(0.018, 0.045, plump);
		const crown = mix(0.004, 0.026, plump);
		const [body, soft, small] = [solid(), solid(), solid()];
		const [standing, along] = [solid(), solid()];
		/** A box with round edges all over, between two corners. */
		const box = ([x0, y0, z0]: V, [x1, y1, z1]: V, r: number) =>
			put(
				body,
				() =>
					boxed(
						body,
						cornered(x1 - x0, z1 - z0, r, 3),
						rounds([
							[-0.02, 0],
							[0, 0, 0.012],
							[0, y1 - y0, r],
							[-r * 1.3, y1 - y0],
						]),
					),
				moved((x0 + x1) / 2, y0, (z0 + z1) / 2),
			);
		const wooden = arms === "wood";
		/** How far out its body goes: into its arms, if these go down as far as that. */
		const own =
			wooden || arms === "none"
				? inner / 2
				: wide / 2 - (arms === "round" ? 0.1 * arm : 0) - 0.006;

		// What its cushions lie on, and the frame of its back, which leans.
		box([-own, low, rear + 0.03], [own, deck + 0.004, front - 0.014], 0.02);
		const leans: To = ([x, y, z]) => [
			x,
			y,
			z + LEAN * (1 - (y - low) / (high - low)),
		];
		put(
			body,
			() => box([-own, low, rear], [own, high, rear + FRAME], 0.045),
			leans,
		);

		// Its back, as whoever sits there has it behind them.
		const many = Math.max(1, Math.floor((inner + 0.06) / EACH));
		const each = inner / many;
		/** How far out the frame is before which something lies. */
		const face = (y: number) => leans([0, y, rear + FRAME])[2];
		const fat = {
			cushions: mix(0.13, 0.19, plump),
			firm: mix(0.05, 0.08, plump),
			folds: mix(0.06, 0.1, plump),
		}[back];
		const foot = up - crown - 0.012;
		const tall = high - foot - (back === "cushions" ? 0.03 : 0.045);
		const tilt = Math.atan2(face(foot) - face(foot + tall), tall);
		const against = (x: number): To =>
			inOrder(
				stoodUp(tall),
				moved(x, foot, face(foot) - 0.012),
				leant(tilt, [0, foot, face(foot) - 0.012]),
			);
		if (back === "folds") {
			const count = Math.max(4, Math.round(inner / 0.125));
			for (let i = 0; i < count; i++)
				cushion(
					soft,
					[inner / count - 0.002, fat, tall],
					against(((i + 0.5) / count - 0.5) * inner),
					{ round: 0.05, crown: fat * 0.3, steps: 2 },
				);
		} else {
			const count = back === "firm" ? 1 : many;
			for (let i = 0; i < count; i++)
				cushion(
					soft,
					[inner / count - 0.006, fat, tall],
					against(((i + 0.5) / count - 0.5) * inner),
					{ round, crown: crown * 1.4 },
				);
		}

		// What one sits on.
		const behind = face(foot) + fat * 0.7;
		const size = [each - 0.006, thick, front - behind] as const;
		for (let i = 0; i < many; i++)
			cushion(
				soft,
				size,
				moved(((i + 0.5) / many - 0.5) * inner, deck, (front + behind) / 2),
				{ round, crown },
			);

		// Its arms.
		const rest = Math.min(up + 0.2, high - 0.05);
		/** Where hands take hold of it, at its side: how high, and how far out. */
		let hold: readonly [number, number] = [mix(low, deck, 0.5), wide / 2];
		for (const g of [-1, 1]) {
			const middle = g * (wide / 2 - arm / 2);
			if (arms === "square")
				box(
					[middle - arm / 2, low, rear + 0.05],
					[middle + arm / 2, rest, front - 0.004],
					0.026,
				);
			if (arms === "round") {
				const long = deep - 0.05;
				put(
					body,
					() =>
						boxed(
							body,
							rolled(arm, rest - low),
							rounds([
								[-0.014, 0],
								[0, 0, 0.012],
								[0, long, 0.016],
								[-0.018, long, 0.01],
								[-0.022, long - 0.006],
							]),
						),
					inOrder(stoodUp(0), moved(middle, low, rear + 0.05)),
				);
				hold = [hold[0], wide / 2 - 0.1 * arm];
			}
			if (wooden) {
				const [z0, z1] = [rear + 0.13, front - 0.07];
				for (const z of [z0, z1])
					post(
						standing,
						[middle, 0, z],
						[middle, rest - 0.02, z],
						[0.03, 0.04],
					);
				block(
					along,
					[middle - 0.03, rest - 0.024, z0 - 0.05],
					[middle + 0.03, rest, front - 0.01],
					0.005,
				);
				block(
					along,
					[g * inner * 0.5, low, z0],
					[g * (wide / 2 - 0.012), low + 0.05, z1],
					0.003,
				);
				hold = [low + 0.025, wide / 2 - 0.012];
			}
		}
		if (low && !wooden) {
			const inset = 0.07;
			const places = wide > 1.9 ? [-1, 0, 1] : [-1, 1];
			for (const g of places)
				for (const z of [rear + LEAN + inset, front - inset])
					post(
						standing,
						[g * (wide / 2 - inset), 0, z],
						[g * (wide / 2 - inset), low + 0.006, z],
						[0.026, 0.042],
					);
		}

		// Small pillows lean at its ends.
		const count = { none: 0, one: 1, two: 2 }[pillows];
		if (inner > 1.1)
			for (const g of [1, -1].slice(0, count)) {
				// (Smaller before a low back, over which it would else be seen.)
				const side = Math.min(0.4, (high - up + crown - 0.01) / 1.06);
				const turn = -g * 0.35;
				const [c, s] = [Math.cos(turn), Math.sin(turn)];
				pillow(
					small,
					[side, 0.325 * side, side],
					inOrder(
						stoodUp(side),
						leant(0.3, [0, 0, 0]),
						([x, y, z]) => [c * x + s * z, y, c * z - s * x],
						moved(g * (inner / 2 - 0.2), up - crown - 0.01, behind + 0.075),
					),
				);
			}

		const flat = flatOf(size[0], size[2]);
		return {
			parts: partsOf([
				["body", cover, body],
				["cushions", cover, soft],
				["pillows", beside[cover], small],
				["legs", grains[wood].up, standing],
				["arms", grains[wood].in, along],
			]),
			grips: { both: alike({ palm: [hold[1], hold[0], 0], into: [-1, 0, 0] }) },
			spots: {
				seat: {
					at: [many % 2 ? 0 : each / 2, up, (front + behind) / 2],
					wide: flat.wide,
					deep: flat.deep,
				},
			},
			seats: seatsOf(inner, up, front, many),
		};
	},
});
