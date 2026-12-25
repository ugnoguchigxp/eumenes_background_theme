import { block, meshOf, solid } from "../algorithms/solid";
import { thing } from "./kit/thing";

/** How far its plate stands out from the wall, and its rocker from the plate. */
const PLATE = 0.008;
const ROCKER = 0.004;

export const toggle = thing({
	means:
		"A switch for the light, in a plate on a wall: its rocker is pressed at the top or at the bottom",
	values: {
		wide: {
			means: "how wide its plate is",
			usual: 0.074,
			least: 0.06,
			most: 0.12,
		},
		high: {
			means: "how high its plate is",
			usual: 0.12,
			least: 0.1,
			most: 0.16,
		},
		stuff: {
			means: "what its plate is of",
			usual: "white-plastic",
			of: ["white-plastic", "steel", "brass", "dark-plastic"],
		},
	},
	make({ wide, high, stuff }) {
		const [plate, rocker, mark, lit] = [solid(), solid(), solid(), solid()];
		block(plate, [-wide / 2, 0, -PLATE], [wide / 2, high, 0], 0.002);
		const [x, tall] = [wide * 0.28, high * 0.29];
		const [low, top] = [high / 2 - tall, high / 2 + tall];
		block(rocker, [-x, low, -0.004], [x, top, ROCKER], 0.0015);
		const spot = (out: typeof mark, far: number) =>
			block(
				out,
				[-0.007, top - 0.016, ROCKER - 0.001],
				[0.007, top - 0.012, ROCKER + far],
				0.0003,
			);
		spot(mark, 0.0005);
		spot(lit, 0.0012);
		return {
			parts: [
				{ name: "plate", stuff, shape: meshOf(plate) },
				{
					name: "rocker",
					stuff: "white-plastic",
					shape: meshOf(rocker),
					on: "rocker",
				},
				{ name: "mark", stuff: "graphite", shape: meshOf(mark), on: "rocker" },
			],
			joints: [
				{
					name: "rocker",
					at: [0, high / 2, 0],
					turns: { about: [1, 0, 0], most: 0.07 },
				},
			],
			works: {
				palm: [0, high / 2 + tall * 0.3, ROCKER],
				into: [0, -0.96, -0.28],
				along: [0, 0.28, -0.96],
				tips: true,
			},
			seconds: [
				{
					name: "lit",
					stuff: "glow",
					shape: meshOf(lit),
					from: [0, top - 0.014, ROCKER],
				},
			],
		};
	},
});
