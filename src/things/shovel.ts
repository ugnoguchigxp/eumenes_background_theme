import { bent, line, meshOf, post, solid, swept } from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { thing } from "./kit/thing";
import { woods } from "./kit/woods";

/** How thick its shaft is, and the bar across the end of it; and how far that goes to either side. */
const SHAFT = 0.034;
const BAR = 0.032;
const ACROSS = 0.062;
/** Metres from the point of the blade back to its shoulders, and on to where its socket ends. */
const BLADE = 0.27;
const SOCKET = 0.13;
/** How far down its middle goes between its edges. */
const DISH = 0.024;

export const shovel = thing({
	means:
		"A shovel for both hands, to dig with: a blade of old iron on a shaft of wood that has a bar across its end",
	values: {
		long: {
			means: "how long all of it is, from the bar to the point of its blade",
			usual: 1.12,
			least: 0.95,
			most: 1.3,
		},
		wide: {
			means: "how wide its blade is",
			usual: 0.21,
			least: 0.16,
			most: 0.26,
		},
		wood: { means: "what wood its shaft is of", usual: "oak", of: woods },
	},
	make({ long, wide, wood }) {
		// (Along x to its point; and all of it is turned round in the end.)
		const [end, tip] = [BAR / 2 - long / 2, long / 2];
		const [shoulder, neck] = [tip - BLADE, tip - BLADE - SOCKET];
		/** Over the ground: the blade lies on that, and the shaft goes up from it a little. */
		const rise = (x: number) =>
			mix(0.075, 0.052, gently((x - end) / (shoulder - end)));
		const shaft = solid();
		swept(
			shaft,
			line([
				[end, rise(end), 0],
				[mix(end, neck, 0.5), rise(mix(end, neck, 0.5)), 0],
				[neck + 0.04, rise(neck + 0.04), 0],
			]),
			[(t) => SHAFT * mix(1.06, 0.94, t), (t) => SHAFT * mix(1.06, 0.94, t)],
			{ rows: 6, sides: 10, even: 1 },
		);
		post(
			shaft,
			[end, rise(end), -ACROSS],
			[end, rise(end), ACROSS],
			[BAR, BAR],
			{ sides: 10, bevel: 0.006 },
		);
		const iron = solid();
		// (Its socket goes over into the middle of the blade.)
		swept(
			iron,
			line([
				[neck, rise(neck), 0],
				[shoulder, 0.05, 0],
				[shoulder + 0.09, 0.012, 0],
			]),
			[
				(t) => mix(SHAFT * 1.22, 0.008, gently((t - 0.45) / 0.55)),
				(t) => SHAFT * mix(1.22, 1.1, t),
			],
			{ rows: 8, sides: 10, even: 1 },
		);
		const first = iron.position.length / 3;
		const half = wide / 2;
		const broad = (t: number) =>
			wide *
			(t < 0.1
				? mix(0.86, 1, gently(t / 0.1))
				: Math.sqrt(
						Math.max(0.004, 1 - Math.max(0, (t - 0.42) / 0.58) ** 2.4),
					));
		swept(
			iron,
			line([
				[shoulder, 0.003, 0],
				[tip, 0.003, 0],
			]),
			[0.006, broad],
			{ rows: 13, sides: 10, even: 1 },
		);
		// (Hollow from side to side, and its point a little up; at the shoulders its edge is rolled over to tread on.)
		bent(
			iron,
			([x, y, z]) => {
				const t = (x - shoulder) / BLADE;
				const side = Math.min(1, Math.abs(z) / half);
				const roll = 0.012 * (1 - gently(t / 0.08)) * side;
				return [
					x,
					y + DISH * side ** 2 * (1 - 0.35 * t) + 0.012 * t ** 2 + roll,
					z,
				];
			},
			first,
		);
		/** Where the lower hand has it: a little beyond the middle, as its blade is heavy. */
		const low = 0.02;
		const load = solid();
		swept(
			load,
			line([
				[shoulder + 0.02, 0.035, 0],
				[tip - 0.03, 0.04, 0],
			]),
			[
				(t) => 0.018 + 0.1 * Math.sin(Math.PI * (0.1 + 0.8 * t)) ** 0.8,
				(t) => wide * (0.3 + 0.6 * Math.sin(Math.PI * (0.12 + 0.72 * t))),
			],
			{ rows: 7, sides: 9, even: 1 },
		);
		// (Lumps, and no loaf.)
		bent(load, ([x, y, z]) => {
			const by = Math.sin(x * 71 + 1) * Math.sin(z * 83 + 2) * 0.012;
			return [x + by * 0.6, y + Math.max(0, y - 0.03) * 0.2 + by, z + by];
		});
		// (Its blade is to the left of whoever stands before it, and hollow side up.)
		for (const own of [shaft, iron, load])
			bent(own, ([x, y, z]) => [-x, y, -z]);
		return {
			parts: [
				{ name: "shaft", stuff: wood, shape: meshOf(shaft) },
				{ name: "blade", stuff: "iron", shape: meshOf(iron) },
			],
			grips: {
				both: {
					left: {
						palm: [BAR / 2 - end, rise(end), 0],
						into: [-1, 0, 0],
						about: BAR,
					},
					right: {
						palm: [-low, rise(low) + SHAFT / 2, 0],
						into: [0, -1, 0],
						about: SHAFT,
					},
				},
			},
			uses: { dig: { at: [-tip, 0.018, 0] } },
			seconds: [
				{
					name: "earth",
					stuff: "soil",
					shape: meshOf(load),
					from: [-mix(shoulder, tip, 0.45), 0.012, 0],
				},
			],
		};
	},
});
