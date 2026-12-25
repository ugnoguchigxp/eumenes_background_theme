import {
	block,
	line,
	meshOf,
	plate,
	post,
	solid,
	swept,
	type Flat,
	type V,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

/** How thick its handle is there where a hand closes round it, and its frame. */
const HANDLE = 0.03;
const FRAME = 0.02;
/** How far under its barrel a hand has it, and how far its handle goes on from there. */
const UNDER = 0.052;
const END = 0.05;

export const pistol = thing({
	means:
		"A pistol to aim with, for one hand; nobody here fires it, and nothing comes out of it",
	values: {
		long: {
			means: "how long it is, from the end of its barrel to its back",
			usual: 0.2,
			least: 0.15,
			most: 0.3,
		},
		like: {
			means: "what it is like: flat, or with a round of chambers that turns",
			usual: "flat",
			of: ["flat", "revolver"],
		},
		stuff: {
			means: "what it is made of",
			usual: "black-steel",
			of: ["black-steel", "steel", "brass"],
		},
		grip: {
			means: "what is on its handle",
			usual: "walnut",
			of: ["walnut", "dark-plastic", "porcelain"],
		},
	},
	make({ long, like, stuff, grip }) {
		// It lies on its left side, the barrel to -z and at -x, and its handle goes to +x: as a hand from above has it.
		const middle = HANDLE / 2;
		const [front, back] = [-long / 2, long / 2];
		const barrel = -(UNDER + END) / 2 + 0.004;
		const hand = barrel + UNDER;
		const end = hand + END;
		/** Its handle goes back a little the further it is from the barrel. */
		const at = back - 0.034;
		const metal = solid();
		const half = FRAME / 2;
		const slab = (places: Flat[], thick: number) =>
			plate(metal, places, "y", [middle - thick, middle + thick], 20);
		if (like === "flat") {
			slab(
				[
					[barrel - 0.017, front],
					[barrel + 0.012, front],
					[barrel + 0.012, back - 0.004],
					[barrel - 0.004, back],
					[barrel - 0.017, back - 0.002],
				],
				0.0125,
			);
			slab(
				[
					[barrel + 0.01, front + 0.018],
					[barrel + 0.027, front + 0.022],
					[barrel + 0.027, back - 0.05],
					[barrel + 0.034, back - 0.012],
					[barrel + 0.01, back - 0.006],
				],
				half,
			);
			// (What one draws it back by.)
			for (let k = 0; k < 5; k++)
				block(
					metal,
					[barrel - 0.012, middle - 0.0136, back - 0.014 - k * 0.006],
					[barrel + 0.008, middle + 0.0136, back - 0.011 - k * 0.006],
					0.0006,
				);
		} else {
			post(
				metal,
				[barrel, middle, front],
				[barrel, middle, back - 0.06],
				[0.018, 0.021],
				{ sides: 16 },
			);
			post(
				metal,
				[barrel + 0.013, middle, front + 0.012],
				[barrel + 0.013, middle, back - 0.07],
				[0.009, 0.009],
				{ sides: 10 },
			);
			slab(
				[
					[barrel - 0.017, back - 0.105],
					[barrel - 0.013, back - 0.034],
					[barrel + 0.006, back - 0.022],
					[barrel + 0.032, back - 0.02],
					[barrel + 0.032, back - 0.06],
					[barrel + 0.026, back - 0.105],
				],
				0.008,
			);
			post(
				metal,
				[barrel + 0.004, middle, back - 0.094],
				[barrel + 0.004, middle, back - 0.054],
				[0.031, 0.031],
				{ sides: 12, bevel: 0.003 },
			);
			block(
				metal,
				[barrel - 0.024, middle - 0.004, back - 0.03],
				[barrel - 0.004, middle + 0.004, back - 0.018],
				0.0015,
			);
		}
		// Its sights, the ring before the trigger, and that.
		block(
			metal,
			[barrel - 0.022, middle - 0.0015, front + 0.004],
			[barrel - 0.008, middle + 0.0015, front + 0.014],
			0.0006,
		);
		swept(
			metal,
			line([
				[barrel + 0.02, middle, at - 0.062],
				[barrel + 0.043, middle, at - 0.058],
				[barrel + 0.05, middle, at - 0.036],
				[barrel + 0.046, middle, at - 0.014],
			]),
			[0.0036, 0.008],
			{ up: [1, 0, 0], rows: 12, sides: 8 },
		);
		swept(
			metal,
			line([
				[barrel + 0.022, middle, at - 0.036],
				[barrel + 0.032, middle, at - 0.034],
				[barrel + 0.041, middle, at - 0.041],
			]),
			[0.004, 0.006],
			{ up: [1, 0, 0], rows: 6, sides: 8 },
		);
		const handle = solid();
		const turns = like === "revolver" ? 0.016 : 0;
		const lean = (x: number) =>
			at - 0.008 + 0.22 * (x - barrel) + turns * ((x - hand) / END) ** 2;
		swept(
			handle,
			(t): V => {
				const x = barrel + 0.018 + (end - barrel - 0.018) * t;
				return [x, middle, lean(x)];
			},
			[
				(t) => HANDLE * (0.94 + 0.06 * Math.min(1, 4 * t)),
				(t) => 0.046 - 0.006 * Math.sin(Math.PI * t),
			],
			{ up: [0, 1, 0], rows: 10, sides: 16, even: 0.8 },
		);
		// Set the assembled prop on the floor and keep its attachment points with it.
		const solids = [metal, handle];
		let bottom = Infinity;
		for (const { position } of solids)
			for (let i = 1; i < position.length; i += 3)
				bottom = Math.min(bottom, position[i]!);
		for (const { position } of solids)
			for (let i = 1; i < position.length; i += 3)
				position[i] = position[i]! - bottom;
		return {
			parts: [
				{ name: "metal", stuff, shape: meshOf(metal) },
				{ name: "handle", stuff: grip, shape: meshOf(handle) },
			],
			grips: {
				one: {
					palm: [hand, HANDLE - bottom, lean(hand)],
					into: [0, -1, 0],
					about: HANDLE,
					hangs: true,
				},
			},
			uses: { aim: { at: [barrel, middle - bottom, front] } },
		};
	},
});
