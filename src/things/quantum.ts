import { block, line, post, rounds, spun, swept } from "../algorithms/solid";
import { clamp, mix, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { heap, patch, ringOf, round, sheet, thin, toUp } from "./kit/heap";
import { shineOf, shines, shone } from "./kit/shine";
import { alike, thing } from "./kit/thing";

const TAU = Math.PI * 2;
/** How many sides what is round takes, so that it is nowhere more than 2.5 mm off, and the same on all four sides. */
const sidesOf = (r: number) =>
	clamp(4 * Math.ceil(Math.PI / 4 / Math.acos(1 - 0.0025 / r)), 12, 48);
/** What goes with each metal: what else is of metal in it. */
const metals = {
	gold: "copper",
	copper: "gold",
	silver: "gold",
} as const satisfies Record<string, StuffName>;

export const quantum = thing({
	means:
		"A quantum computer: plates of gold hung one under the other, each smaller and colder than the one over it, with rods, coils and hundreds of thin lines between them, and the chip at the very bottom; it hangs in a frame or from a ceiling, open to be seen, half in its white vessel, or shut in",
	values: {
		high: {
			means: "how high all of it is, with what it hangs in",
			usual: 2.4,
			least: 1.4,
			most: 3.6,
		},
		wide: {
			means: "how wide its uppermost plate is",
			usual: 0.8,
			least: 0.45,
			most: 1.1,
		},
		stages: {
			means: "how many plates hang under one another",
			usual: 6,
			least: 4,
			most: 8,
			whole: true,
		},
		narrows: {
			means: "how much smaller the lowest plate is than the uppermost, 0 to 1",
			usual: 0.42,
			least: 0.1,
			most: 0.65,
		},
		lines: {
			means: "how many thin lines go down from plate to plate, 0 to 1",
			usual: 0.5,
			least: 0,
			most: 1,
		},
		vessel: {
			means:
				"the white vessel round it: none, so that all is seen; raised, only its upper half; or shut, with nothing of the plates to be seen",
			usual: "none",
			of: ["none", "raised", "shut"],
		},
		stands: {
			means:
				"what it hangs in: a frame of four posts, a case of glass as high as a room, or nothing, right under a ceiling",
			usual: "frame",
			of: ["frame", "glass", "ceiling"],
		},
		chip: {
			means:
				"what is at its bottom end: the chip on its holder, open to be seen, or a can that shields it",
			usual: "can",
			of: ["can", "open"],
		},
		lights: {
			means: "the light that falls out of its frame and round its lowest plate",
			usual: "none",
			of: shines,
		},
		metal: {
			means: "what its plates are of",
			usual: "gold",
			of: ["gold", "copper", "silver"],
		},
		stuff: {
			means: "what its frame is of",
			usual: "black-steel",
			of: ["black-steel", "white-body", "alu", "grey-body"],
		},
	},
	make(asked, chance) {
		const {
			high,
			wide,
			stages,
			narrows,
			lines,
			vessel,
			stands,
			metal,
			lights,
		} = asked;
		const stuff: StuffName = asked.stuff;
		const all = heap();
		const other = metals[metal];
		const gold = all.of(metal);
		const shine = shineOf(lights);
		const stood = stands !== "ceiling";
		/** Where the uppermost plate is, and how far down the lowest end of all is. */
		const top = stood ? high - clamp(high * 0.075, 0.12, 0.24) : high - 0.05;
		const bottom = stood ? clamp(high * 0.16, 0.2, 0.5) : 0;
		const r0 = wide / 2;
		const tail = clamp(
			(top - bottom) * (asked.chip === "open" ? 0.17 : 0.14),
			0.1,
			0.34,
		);
		const thick = 0.008 + 0.01 * wide;
		/** The plates: how high each is, and how far out it goes. The colder, the closer they are. */
		const last = bottom + tail;
		const steps = Array.from(
			{ length: stages - 1 },
			(_, i) => 1.5 - (0.8 * i) / (stages - 1),
		);
		const whole = steps.reduce((sum, it) => sum + it, 0);
		const plates = Array.from({ length: stages }, (_, i) => {
			const gone = steps.slice(0, i).reduce((sum, it) => sum + it, 0) / whole;
			return {
				y: mix(top, last, gone),
				r: r0 * (1 - narrows * (i / (stages - 1)) ** 0.8),
			};
		});
		const isShut = vessel === "shut";
		if (!isShut) hung();
		if (vessel !== "none") white();
		held();
		const x = stood ? frameHalf() : r0;
		if (lights !== "none") shone(all, "shine", lights, [-x, bottom], [x, top]);
		return {
			parts: all.parts(),
			grips: {
				both: alike(
					stood
						? {
								palm: [x, 1.05, x - (stands === "glass" ? 0.007 : 0.03)],
								into: [-1, 0, 0],
							}
						: { palm: [r0, high - 0.006, 0], into: [-1, 0, 0] },
				),
			},
		};

		/** Half of how wide the frame is. */
		function frameHalf() {
			return Math.max(r0 + 0.14, high * 0.17);
		}
		/** A plate or a drum about the middle line; under one that stands on another nobody looks. */
		function drum(
			into: StuffName,
			r: number,
			from: number,
			to: number,
			stands = false,
		) {
			const box = all.of(into);
			const sides = sidesOf(r);
			round(box, [0, 0], [from, to], r, { sides, lid: true });
			if (!stands)
				spun(
					box,
					[
						[0, from, 0, -1],
						[r, from, 0, -1],
					],
					sides,
				);
		}
		function hung() {
			for (const { y, r } of plates) drum(metal, r, y - thick, y);
			all.onAllSides(() => {
				for (const [i, { y, r }] of plates.entries()) {
					// Screws all round its edge.
					for (let k = 0; k < 2; k++) {
						const at = ((k + 0.5) / 8) * TAU;
						const place = [Math.cos(at) * r * 0.94, Math.sin(at) * r * 0.94];
						thin(
							all.of("steel"),
							place as [number, number],
							[y, y + 0.0045],
							0.0068,
							{ lid: true },
						);
					}
					const next = plates[i + 1];
					if (!next) continue;
					// A rod to the next one, beside the lines.
					const [at, far] = [i % 2 ? 0.24 : 0.42, next.r * 0.84];
					const [a, b] = [Math.cos(at) * far, Math.sin(at) * far];
					thin(
						all.of(i < 2 ? "steel" : metal),
						[a, b],
						[next.y, y - thick],
						0.0075,
						{ sides: 4 },
					);
					thin(gold, [a, b], [next.y, next.y + 0.014], 0.014, {
						lid: true,
					});
				}
				wires();
			});
			cold();
			end();
		}
		/** What makes it cold: two pipes from above, a pot, a coil, and the drum where it is coldest. */
		function cold() {
			const [first, second] = [plates[0]!, plates[1]!];
			const size = Math.min(1, second.r / 0.3);
			const third = plates[Math.min(2, stages - 2)]!;
			for (const s of [-1, 1]) {
				round(
					all.of("polished"),
					[s * 0.036 * size, 0],
					[second.y, first.y - thick],
					0.026 * size,
					{ sides: 12 },
				);
				round(
					all.of("polished"),
					[s * 0.03 * size, 0],
					[third.y, second.y - thick],
					0.018 * size,
					{ sides: 12 },
				);
			}
			drum(other, 0.085 * size, second.y, second.y + 0.03, true);
			drum(other, 0.07 * size, third.y, third.y + 0.026, true);
			const [above, below] = [plates.at(-2)!, plates.at(-1)!];
			const pot = plates.at(-3)!;
			const room = pot.y - above.y;
			drum(metal, above.r * 0.3, above.y, above.y + room * 0.5, true);
			// The coil between the two lowest plates.
			const coil = below.r * 0.27;
			const [low, up] = [below.y + 0.05, above.y - 0.03];
			if (up - low > 0.04) {
				const turns = clamp(Math.round((up - low) / 0.022), 2, 6);
				// (Each turn is a piece of its own, the same as the one over it, and they meet behind.)
				const steps = 8;
				for (let i = 0; i < turns; i++) {
					const places = Array.from({ length: steps + 1 }, (_, k): V => {
						const at = (k / steps - 0.25) * TAU;
						return [
							Math.cos(at) * coil,
							mix(up, low, (i + k / steps) / turns),
							Math.sin(at) * coil,
						];
					});
					swept(all.of(other), line(places, 2), [0.011, 0.011], {
						rows: steps,
						sides: 4,
						even: 1,
					});
				}
			}
			drum(
				metal,
				below.r * 0.34,
				below.y,
				below.y + Math.min(0.05, (above.y - below.y) * 0.4),
				true,
			);
		}
		/** A quarter of the thin lines down from plate to plate, with something on each where it goes through; lower down they go in loops. */
		function wires() {
			const each = Math.round(12 * lines);
			for (const [i, { y }] of plates.entries()) {
				const next = plates[i + 1];
				if (!next) continue;
				const isLow = i >= stages - 3;
				for (let k = 0; k < each; k++) {
					const at =
						Math.PI / 2 - ((k + 0.5) / each) * Math.min(1.1, each * 0.14);
					const isOuter = k % 2 === 0;
					const far = next.r * (isOuter ? 0.74 : 0.58);
					const [c, s] = [Math.cos(at), Math.sin(at)];
					const [a, b] = [c * far, s * far];
					const wire = all.of(k % 4 === 3 ? "copper" : "steel");
					const under = y - thick;
					if (isLow && isOuter) {
						// (A loop to the side takes up what it shrinks by when it is cold.)
						const bow = next.r * (0.09 + 0.06 * chance());
						const aside = [(c - s * 0.5) * bow, (s + c * 0.5) * bow] as const;
						thin(wire, [a, b], [next.y, under], 0.0029, {
							through: [
								[0.2, 0, 0],
								[0.5, ...aside],
								[0.8, 0, 0],
							],
						});
					} else thin(wire, [a, b], [next.y, under], 0.0029);
					thin(gold, [a, b], [next.y, next.y + 0.024], 0.0072, { lid: true });
					// (Of those further in, nobody sees where they come out.)
					if (isOuter && !isLow)
						thin(gold, [a, b], [under - 0.014, under], 0.0062);
				}
			}
		}
		/** What is under the lowest plate. */
		function end() {
			const { y, r } = plates.at(-1)!;
			const under = y - thick;
			const low = bottom;
			if (asked.chip === "can") {
				const far = Math.min(r * 0.52, 0.13);
				drum(metal, far * 1.16, under - 0.012, under + 0.001);
				spun(
					all.of(other),
					rounds([
						[0, low],
						[far, low, 0.016],
						[far, under - 0.011],
					]),
					24,
				);
				for (const up of [0.3, 0.7])
					drum(
						metal,
						far * 1.02,
						mix(low, under, up),
						mix(low, under, up) + 0.008,
						true,
					);
			} else {
				// Two arms down to a frame, and in that the chip on its board, looking ahead.
				const half = Math.min(r * 0.62, 0.16);
				const size = Math.min(half, (under - low) * 0.42);
				for (const s of [-1, 1])
					block(
						gold,
						[s * half, low, -0.009],
						[s * (half - 0.014), under + 0.001, 0.009],
						0.002,
					);
				const middle = low + size + 0.012;
				block(gold, [-half, low, -0.007], [half, low + 0.012, 0.007], 0.002);
				block(
					gold,
					[0.013 - half, middle - size, -0.004],
					[half - 0.013, middle + size, 0.003],
					0.001,
				);
				const w = half - 0.024;
				const h = Math.min(size - 0.008, w);
				block(
					all.of("circuit-dark"),
					[-w, middle - h, 0.0025],
					[w, middle + h, 0.0065],
					0.0008,
					["-z"],
				);
				const chip = h * 0.46;
				patch(
					gold,
					[-chip * 1.3, middle - chip * 1.3],
					[chip * 1.3, middle + chip * 1.3],
					0.0069,
				);
				block(
					all.of("ink"),
					[-chip, middle - chip, 0.0068],
					[chip, middle + chip, 0.0095],
					0.0006,
					["-z"],
				);
				// (A grid of what it reckons with.)
				const many = 5;
				for (let i = 0; i < many; i++)
					for (let k = 0; k < many; k++) {
						const [a, b] = [
							((i + 0.5) / many - 0.5) * chip * 1.7,
							middle + ((k + 0.5) / many - 0.5) * chip * 1.7,
						];
						const d = chip * 0.085;
						sheet(
							gold,
							[
								[
									[a - d, b],
									[a, b - d],
									[a + d, b],
									[a, b + d],
								],
							],
							0.0099,
						);
					}
				for (let i = 0; i < 6; i++)
					for (const s of [-1, 1]) {
						const a = ((i + 0.5) / 6 - 0.5) * 2 * w * 0.9;
						const b = middle + s * h * 0.86;
						post(gold, [a, b, 0.006], [a, b, 0.014], [0.008, 0.007], {
							sides: 8,
							bevel: 0,
						});
					}
			}
			if (lights !== "none")
				all.moved(
					() =>
						sheet(
							all.of(shine, "shine"),
							[ringOf([0, 0], r * 0.97, 40), ringOf([0, 0], r * 0.88, 40)],
							0,
							-1,
						),
					toUp([0, under - 0.0006, 0]),
				);
		}
		/** The white vessel, with the rings that hold its parts together. */
		function white() {
			const r = r0 + 0.022;
			const low = isShut ? bottom : mix(top, bottom, 0.42);
			const out = all.of("white-body");
			if (isShut)
				spun(
					out,
					rounds(
						[
							[0, low],
							[r, low, 0.05],
							[r, top - 0.006],
						],
						5,
					),
					56,
				);
			else {
				// (It is open below: one sees up into it.)
				spun(
					out,
					rounds([
						[r, low],
						[r, top - 0.006],
					]),
					56,
				);
				spun(
					out,
					rounds([
						[r - 0.004, top - 0.012],
						[r - 0.004, low],
					]),
					56,
				);
				spun(
					all.of("alu"),
					rounds([
						[r - 0.004, low],
						[r + 0.016, low],
						[r + 0.016, low + 0.02],
						[r, low + 0.02],
					]),
					56,
				);
			}
			const rings = isShut ? [0.36, 0.72] : [0.55];
			for (const t of rings) {
				const y = mix(top, low, t);
				spun(
					all.of("alu"),
					rounds([
						[r - 0.001, y - 0.016],
						[r + 0.02, y - 0.016],
						[r + 0.02, y + 0.016],
						[r - 0.001, y + 0.016],
					]),
					56,
				);
				for (let k = 0; k < 20; k++) {
					const at = (k / 20) * TAU;
					const [a, b] = [
						Math.cos(at) * (r + 0.011),
						Math.sin(at) * (r + 0.011),
					];
					post(
						all.of("steel"),
						[a, y - 0.021, b],
						[a, y + 0.021, b],
						[0.011, 0.011],
						{ sides: 6, bevel: 0 },
					);
				}
			}
			if (lights !== "none" && isShut)
				spun(
					all.of(shine, "shine"),
					rounds([
						[r + 0.0008, mix(top, low, 0.86)],
						[r + 0.0008, mix(top, low, 0.85)],
					]),
					56,
				);
		}
		/** What it hangs in, and what stands on that. */
		function held() {
			if (!stood) {
				drum("steel", r0, high - 0.012, high);
				for (let k = 0; k < 4; k++) {
					const at = ((k + 0.5) / 4) * TAU;
					const [a, b] = [Math.cos(at) * r0 * 0.7, Math.sin(at) * r0 * 0.7];
					post(
						all.of("steel"),
						[a, top - 0.002, b],
						[a, high - 0.01, b],
						[0.02, 0.02],
						{ sides: 10, bevel: 0 },
					);
				}
				if (vessel !== "none") drum("alu", r0 + 0.03, top - 0.012, top + 0.002);
				return;
			}
			const half = frameHalf();
			const out = all.of(stuff);
			const beam = 0.06;
			const over = top + 0.004;
			drum("steel", r0 + 0.04, top - 0.012, over);
			const plate = over + 0.05;
			if (stands === "frame") {
				for (const s of [-1, 1])
					for (const t of [-1, 1]) {
						block(
							out,
							[s * half, 0.012, t * half],
							[s * (half - beam), plate, t * (half - beam)],
							0.004,
						);
						round(
							all.of("rubber-dark"),
							[s * (half - beam / 2), t * (half - beam / 2)],
							[0, 0.014],
							0.042,
							{ sides: 12 },
						);
					}
				for (const s of [-1, 1])
					for (const y of [plate - beam, 0.05]) {
						block(
							out,
							[beam - half - 0.004, y, s * half],
							[half - beam + 0.004, y + beam * 0.98, s * (half - beam)],
							0,
							["-x", "+x"],
						);
						block(
							out,
							[s * half, y, beam - half - 0.004],
							[s * (half - beam), y + beam * 0.98, half - beam + 0.004],
							0,
							["-z", "+z"],
						);
					}
			} else {
				// A room of glass: a floor, a roof, and a pane between them on each side.
				block(out, [-half, 0, -half], [half, 0.06, half], 0.004);
				block(out, [-half, plate - beam, -half], [half, plate, half], 0.004);
				for (const s of [-1, 1]) {
					block(
						all.of("pane"),
						[-half + 0.004, 0.059, s * (half - 0.004)],
						[half - 0.004, plate - beam + 0.001, s * (half - 0.016)],
						0,
					);
					block(
						all.of("pane"),
						[s * (half - 0.004), 0.059, -half + 0.017],
						[s * (half - 0.016), plate - beam + 0.001, half - 0.017],
						0,
					);
					for (const t of [-1, 1])
						block(
							all.of("alu"),
							[s * half, 0.059, t * half],
							[s * (half - 0.014), plate - beam + 0.001, t * (half - 0.014)],
							0.001,
						);
				}
			}
			for (const s of [-1, 1]) {
				const bar = r0 * 0.7;
				block(
					out,
					[s * bar - 0.03, over - 0.002, -half + 0.01],
					[s * bar + 0.03, over + 0.04, half - 0.01],
					0,
					["-z", "+z"],
				);
			}
			if (lights !== "none")
				for (const s of [-1, 1]) {
					const far = half - beam * 0.5;
					const y = plate - beam - 0.0006;
					all.moved(
						() =>
							patch(
								all.of(shine, "shine"),
								[-half + 0.09, -0.008],
								[half - 0.09, 0.008],
								0,
								-1,
							),
						toUp([0, y, s * far]),
					);
				}
			// What drives the cold, on its roof, and the hoses away from there.
			const pump = high - over;
			drum("steel", 0.085, over - 0.002, over + pump * 0.45, true);
			drum("polished", 0.055, over + pump * 0.44, high, true);
			for (const s of [-1, 1]) {
				const y = over + pump * 0.6;
				swept(
					all.of("steel"),
					line(
						[
							[s * 0.04, y, 0],
							[s * 0.09, y, -0.08],
							// (Over the beam, and only then down.)
							[s * 0.13, y, -half + 0.02],
							[s * 0.14, y - 0.01, -half - 0.045],
							[s * 0.14, y - 0.12, -half - 0.085],
							[s * 0.14, y - 0.5, -half - 0.08],
						],
						8,
					),
					[0.03, 0.03],
					{ rows: 7, sides: 5 },
				);
			}
		}
	},
});
