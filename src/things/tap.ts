import {
	line,
	meshOf,
	post,
	rounds,
	solid,
	spun,
	swept,
	type V,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

/** How thick its pipe is, and how far its lever stands out. */
const PIPE = 0.024;
const LEVER = 0.09;

export const tap = thing({
	means:
		"A tap beside a sink, which lets water run: a pipe bent over to the front, and a lever at its side that is pressed down",
	values: {
		high: {
			means: "how high it goes over what it stands on",
			usual: 0.28,
			least: 0.2,
			most: 0.42,
		},
		reach: {
			means: "how far to the front the water comes out",
			usual: 0.2,
			least: 0.12,
			most: 0.28,
		},
		fall: {
			means: "how far under its foot the water falls: to the floor of the sink",
			usual: 0.18,
			least: 0,
			most: 0.3,
		},
		stuff: {
			means: "what metal it is of",
			usual: "nickel",
			of: ["nickel", "polished", "brass"],
		},
	},
	make({ high, reach, fall, stuff }) {
		const body = solid();
		const neck = high * 0.42;
		spun(
			body,
			rounds([
				[0, 0],
				[0.03, 0],
				[0.03, 0.007, 0.003],
				[0.021, 0.011, 0.002],
				[0.021, neck, 0.003],
				[0, neck],
			]),
			24,
		);
		// Up, over, and down again a little, the bend as round as there is room for.
		const top = high - PIPE / 2;
		const [round, low] = [reach / 2, high * 0.52];
		const rise = Math.min(round, top - neck - 0.02);
		const bend = Array.from({ length: 13 }, (_, i): V => {
			const turn = (Math.PI * i) / 12;
			return [
				0,
				top - rise + rise * Math.sin(turn),
				round - round * Math.cos(turn),
			];
		});
		const mouth: V = [0, Math.min(low, top - rise - 0.012), reach];
		swept(body, line([[0, neck - 0.004, 0], ...bend, mouth]), [PIPE, PIPE], {
			up: [1, 0, 0],
			rows: 34,
			sides: 14,
			open: { wall: 0.002, deep: 0.05 },
		});
		// On the right of whoever stands before it.
		const at: V = [0.02, neck * 0.6, 0];
		const lever = solid();
		post(lever, [0.016, at[1], 0], [0.04, at[1], 0], [0.026, 0.026], {
			bevel: 0.002,
		});
		const end: V = [0.034 + LEVER * 0.35, at[1] + 0.036, LEVER];
		swept(
			lever,
			line([[0.032, at[1], 0], [0.036, at[1] + 0.016, LEVER * 0.4], end]),
			[0.017, 0.009],
			{ up: [1, 0, 0], rows: 8, sides: 12 },
		);
		const water = solid();
		post(
			water,
			[0, -fall, reach],
			[0, mouth[1] + 0.004, reach],
			[0.012, 0.016],
			{ sides: 12 },
		);
		return {
			parts: [
				{ name: "body", stuff, shape: meshOf(body) },
				{ name: "lever", stuff, shape: meshOf(lever), on: "lever" },
			],
			joints: [{ name: "lever", at, turns: { about: [1, 0, 0], most: 0.5 } }],
			works: {
				palm: [end[0], end[1] + 0.004, end[2] - 0.012],
				into: [0, -0.96, 0.28],
				along: [0, -0.28, -0.96],
				on: "lever",
				tips: true,
			},
			// (Hands go under it, a little way down.)
			uses: { wash: { at: [0, mouth[1] - 0.07, reach] } },
			seconds: [
				{ name: "water", stuff: "water", shape: meshOf(water), from: mouth },
			],
		};
	},
});
