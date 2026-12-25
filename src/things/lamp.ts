import {
	block,
	meshOf,
	post,
	rounds,
	type Solid,
	solid,
	spun,
	curve,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";

const TAU = Math.PI * 2;

export const lamp = thing({
	means:
		"A lamp that hangs down from the ceiling: its top is where that is, and `high` is how far it hangs down",
	values: {
		kind: {
			means:
				"what it is like: chandelier (glass globes on brass arms), pendant (one shade on a cord), tube (two tubes under a plate), flush (a flat bowl close to the ceiling), paper (a ball of paper on hoops), lantern (six sides of paper in a wooden frame, with a tassel), pierced (a ball of brass with holes, on a chain), candles (an iron ring with candles) or highbay (a deep bell of metal under its housing, as high up in a warehouse)",
			usual: "pendant",
			of: [
				"chandelier",
				"pendant",
				"tube",
				"flush",
				"paper",
				"lantern",
				"pierced",
				"candles",
				"highbay",
			],
		},
		wide: { means: "how wide it is", usual: 0.4, least: 0.2, most: 1.4 },
		high: {
			means: "how far down from the ceiling it hangs",
			usual: 0.95,
			least: 0.07,
			most: 2.4,
		},
		stuff: {
			means: "what holds it",
			usual: "brass",
			of: [
				"brass",
				"black-steel",
				"iron",
				"walnut",
				"vermilion",
				"white-metal",
				"alu",
			],
		},
	},
	make({ kind, wide, high, stuff }) {
		const [holds, lit, more] = [solid(), solid(), solid()];
		const r = wide / 2;
		/** The cord or the chain, from what it holds up to the ceiling, and what covers its end there. */
		const hung = (from: number, thick = 0.007) => {
			if (high - from > 0.03) {
				post(holds, [0, from, 0], [0, high - 0.004, 0], [thick, thick], {
					sides: 8,
					bevel: 0,
				});
			}
			const own = Math.min(0.02, Math.max(0.004, high - from));
			spun(
				holds,
				rounds([
					[0, high - own],
					[0.045, high - own, 0.004],
					[0.05, high],
					[0, high],
				]),
				20,
			);
		};
		const ball = (out: Solid, [x, y, z]: readonly number[], own: number) => {
			const first = out.position.length;
			const n = 7;
			spun(
				out,
				Array.from({ length: n + 1 }, (_, k) => {
					const a = -Math.PI / 2 + (k / n) * Math.PI;
					const [c, s] = [Math.max(0, Math.cos(a)), Math.sin(a)];
					return [own * c, own * s, c, s] as const;
				}),
				16,
			);
			for (let i = first; i < out.position.length; i += 3) {
				out.position[i]! += x!;
				out.position[i + 1]! += y!;
				out.position[i + 2]! += z!;
			}
		};
		/** Metres that what gives light is high, of what there is. */
		const tall = (usual: number) => Math.min(usual, high * 0.86);
		let glass: Part["stuff"] = "opal";
		let name = "light";
		let other: Part["stuff"] = "black-steel";
		if (kind === "chandelier") {
			const own = Math.min(0.075, r * 0.24, high * 0.2);
			const [low, hub] = [own * 2, tall(own * 2 + 0.16)];
			hung(hub - 0.02, 0.018);
			post(
				holds,
				[0, Math.max(0.01, low - 0.06), 0],
				[0, hub, 0],
				[0.028, 0.034],
			);
			const many = wide > 0.9 ? 8 : 5;
			for (let i = 0; i < many; i++) {
				const a = (i / many) * TAU;
				const [x, z] = [Math.sin(a) * (r - own), Math.cos(a) * (r - own)];
				post(holds, [0, hub - 0.03, 0], [x, low + 0.012, z], [0.012, 0.01], {
					sides: 6,
					bevel: 0,
				});
				post(holds, [x, low - 0.012, z], [x, low + 0.022, z], [0.036, 0.026]);
				ball(lit, [x, own, z], own);
			}
		} else if (kind === "pendant") {
			const own = tall(r * 0.95 + 0.04);
			hung(own - 0.01, 0.006);
			spun(
				holds,
				rounds(
					[
						[r, 0],
						[r + 0.004, 0.003],
						[r * 0.32, own * 0.82, r * 0.2],
						[0.022, own],
						[0, own],
					],
					4,
				),
				40,
			);
			spun(
				more,
				rounds(
					[
						[0, own * 0.9],
						[r * 0.28, own * 0.78, r * 0.18],
						[r - 0.003, 0],
						[r, 0],
					],
					4,
				),
				40,
			);
			other = "white-metal";
			const bulb = Math.min(0.045, r * 0.3, own * 0.3);
			ball(lit, [0, own * 0.42, 0], bulb);
		} else if (kind === "tube") {
			const own = tall(0.075);
			const deep = Math.min(0.11, r * 0.5);
			block(holds, [-r, own * 0.4, -deep], [r, own, deep], own * 0.1);
			for (const s of [-1, 1])
				post(
					lit,
					[-r * 0.96, own * 0.26, s * deep * 0.5],
					[r * 0.96, own * 0.26, s * deep * 0.5],
					[own * 0.52, own * 0.52],
					{ sides: 10 },
				);
			// (Both ends of the two are held.)
			for (const s of [-1, 1])
				block(
					holds,
					[s * r * 0.95, 0, -deep * 0.8],
					[s * r * 0.99, own * 0.5, deep * 0.8],
					Math.min(own, r * 0.04) * 0.03,
				);
			for (const s of [-1, 1])
				if (high - own > 0.02)
					post(
						more,
						[s * r * 0.8, own - 0.004, 0],
						[s * r * 0.8, high, 0],
						[0.006, 0.006],
						{ sides: 6, bevel: 0 },
					);
			// (It ends at the ceiling, however close that is.)
			block(
				holds,
				[-r * 0.9, high - 0.006, -0.02],
				[r * 0.9, high, 0.02],
				0.001,
			);
		} else if (kind === "flush") {
			// (A bowl that is wider than high; on a rod, if it is not to be close to the ceiling.)
			const own = Math.min(high, 0.05 + wide * 0.16);
			if (high - own > 0.03) hung(own - 0.004, 0.02);
			spun(
				lit,
				rounds(
					[
						[0, 0],
						[r * 0.86, 0.004, r * 0.3],
						[r * 0.97, own * 0.8],
					],
					5,
				),
				40,
			);
			const over = high - own > 0.03 ? own : high;
			spun(
				holds,
				rounds([
					[r * 0.96, own * 0.72],
					[r, own * 0.72, 0.004],
					[r, over],
					[0, over],
				]),
				40,
			);
		} else if (kind === "paper") {
			glass = "tea-paper";
			name = "paper";
			const own = tall(wide * 0.92);
			hung(own - 0.01, 0.005);
			const hoops = 11;
			const out = (k: number) => {
				const a = -Math.PI / 2 + (k / (hoops + 1)) * Math.PI;
				return [
					Math.max(0.055, r * Math.cos(a)),
					(own * (1 + Math.sin(a))) / 2,
				] as const;
			};
			// (Between two hoops the paper lies a little in.)
			spun(
				lit,
				rounds(
					Array.from({ length: hoops * 2 + 3 }, (_, i) => {
						const k = i / 2;
						const [x, y] = out(k);
						return [i % 2 ? x * 0.975 : x, y, 0.006] as const;
					}),
					1,
				),
				32,
			);
			for (const k of [0, hoops + 1])
				spun(
					holds,
					rounds([
						[out(k)[0] - 0.004, k ? own - 0.008 : 0],
						[out(k)[0] + 0.004, k ? own - 0.008 : 0],
						[out(k)[0] + 0.004, k ? own : 0.008],
						[out(k)[0] - 0.004, k ? own : 0.008],
						[out(k)[0] - 0.004, k ? own - 0.008 : 0],
					]),
					32,
				);
		} else if (kind === "lantern") {
			glass = "tea-paper";
			name = "paper";
			const tassel = tall(0.5) * 0.36;
			const body = Math.min(wide * 1.15, high * 0.46);
			const [low, top] = [tassel, tassel + body];
			const eaves = Math.min(0.035, high * 0.1);
			hung(top + eaves, 0.008);
			const at = (i: number, far: number, y: number) => {
				const a = ((i + 0.5) / 6) * TAU;
				return [Math.sin(a) * far, y, Math.cos(a) * far] as const;
			};
			for (let i = 0; i < 6; i++) {
				post(holds, at(i, r * 0.9, low), at(i, r * 0.9, top), [0.018, 0.018], {
					sides: 6,
					bevel: 0,
				});
				for (const y of [
					low + 0.008,
					low + body * 0.2,
					top - body * 0.2,
					top - 0.008,
				])
					post(
						holds,
						at(i, r * 0.9, y),
						at(i + 1, r * 0.9, y),
						[0.012, 0.012],
						{ sides: 6, bevel: 0 },
					);
				post(
					holds,
					at(i, r * 0.86, top),
					at(i, r, top + eaves),
					[0.016, 0.01],
					{ sides: 6, bevel: 0 },
				);
				post(
					holds,
					at(i, r, top + eaves),
					[0, top + eaves * 0.9, 0],
					[0.01, 0.014],
					{
						sides: 6,
						bevel: 0,
					},
				);
			}
			spun(
				lit,
				rounds([
					[0, low + 0.004],
					[r * 0.87, low + 0.004],
					[r * 0.87, top - 0.004],
					[0, top - 0.004],
				]),
				6,
			);
			// (Its six sides lie between the six posts.)
			const [c, s] = [Math.cos(TAU / 12), Math.sin(TAU / 12)];
			for (const list of [lit.position, lit.normal])
				for (let i = 0; i < list.length; i += 3) {
					const [x, z] = [list[i]!, list[i + 2]!];
					list[i] = x * c * 1 - z * s * 1;
					list[i + 2] = x * s + z * c;
				}
			other = "cushion-red";
			spun(
				more,
				rounds([
					[0, 0],
					[0.022, 0],
					[0.014, tassel * 0.7, 0.01],
					[0.017, tassel * 0.78, 0.008],
					[0.004, tassel * 0.9],
					[0.004, tassel + 0.006],
				]),
				12,
			);
		} else if (kind === "pierced") {
			const own = tall(wide * 1.25);
			hung(own - 0.012, 0.009);
			const middle = own * 0.42;
			const body = curve(
				[
					[0.012, 0.012 + own * 0.03],
					[r * 0.5, own * 0.1],
					[r, middle],
					[r * 0.55, own * 0.76],
					[0.03, own * 0.86],
				],
				14,
			);
			// (The ball glows, and strips of brass lie over it so that light comes through between them.)
			spun(
				lit,
				body.map(([x, y, a, b]) => [Math.max(0, x - 0.006), y, a, b] as const),
				28,
			);
			const place = (t: number, turn: number, off: number) => {
				const k = Math.min(
					body.length - 1.001,
					Math.max(0, t * (body.length - 1)),
				);
				const [p, q] = [body[Math.floor(k)]!, body[Math.floor(k) + 1]!];
				const f = k - Math.floor(k);
				const [x, y] = [
					p[0] + (q[0] - p[0]) * f + off,
					p[1] + (q[1] - p[1]) * f,
				];
				return [Math.sin(turn) * x, y, Math.cos(turn) * x] as const;
			};
			const [round, steps] = [12, 7];
			for (let i = 0; i < round; i++)
				for (const way of [-1, 1])
					for (let k = 0; k < steps; k++) {
						const at = (n: number) =>
							place(
								0.04 + (0.92 * n) / steps,
								((i + (way * n) / 2) / round) * TAU,
								-0.001,
							);
						post(holds, at(k), at(k + 1), [0.011, 0.011], {
							sides: 5,
							bevel: 0,
						});
					}
			// (A bead ends it below.)
			spun(
				holds,
				rounds([
					[0, 0],
					[0.008, 0.003, 0.003],
					[0.016, 0.014 + own * 0.03],
				]),
				12,
			);
			spun(
				holds,
				rounds([
					[0.034, own * 0.84],
					[0.05, own * 0.87, 0.006],
					[0.02, own * 0.97, 0.01],
					[0.008, own],
				]),
				18,
			);
			for (const t of [0.5]) {
				const [, y] = place(t, 0, 0);
				spun(
					holds,
					rounds([
						[r - 0.012, y - 0.008],
						[r + 0.0, y - 0.006],
						[r + 0.0, y + 0.006],
						[r - 0.012, y + 0.008],
					]),
					36,
				);
			}
		} else if (kind === "highbay") {
			const own = tall(wide * 0.95);
			const [bell, neck] = [own * 0.62, r * 0.36];
			hung(own - 0.006, 0.012);
			// (A bell that is open below, and over it the housing with ribs that keep it cool.)
			spun(
				holds,
				rounds(
					[
						[r - 0.012, 0],
						[r, 0],
						[r, 0.012],
						[r * 0.9, bell * 0.35, r * 0.5],
						[neck, bell, 0.01],
						[0, bell],
					],
					5,
				),
				28,
			);
			spun(
				more,
				rounds(
					[
						[0, bell * 0.72],
						[neck * 0.95, bell * 0.72],
						[r * 0.86, bell * 0.33, r * 0.45],
						[r - 0.012, 0],
					],
					5,
				),
				28,
			);
			other = "white-metal";
			spun(
				lit,
				rounds([
					[0, bell * 0.3],
					[r * 0.78, bell * 0.3],
					[r * 0.74, bell * 0.38],
					[0, bell * 0.38],
				]),
				20,
			);
			const housing = own - bell;
			spun(
				holds,
				rounds([
					[neck * 0.8, bell - 0.002],
					[neck * 0.8, own - housing * 0.12],
					[neck * 0.55, own, 0.004],
					[0, own],
				]),
				12,
			);
			for (let i = 0; i < 10; i++) {
				const a = (i / 10) * TAU;
				const [x, z] = [Math.sin(a) * neck * 0.84, Math.cos(a) * neck * 0.84];
				post(
					holds,
					[x, bell - 0.002, z],
					[x, own - housing * 0.14, z],
					[neck * 0.16, neck * 0.16],
					{ sides: 4, bevel: 0 },
				);
			}
		} else {
			const many = wide > 0.7 ? 8 : 6;
			const own = tall(0.2);
			const ring = own * 0.22;
			spun(
				holds,
				rounds([
					[r - 0.03, 0],
					[r, 0],
					[r, ring],
					[r - 0.03, ring],
					[r - 0.03, 0],
				]),
				40,
			);
			const top = Math.max(own, high * 0.7);
			hung(top - 0.01, 0.014);
			for (let i = 0; i < 4; i++) {
				const a = ((i + 0.5) / 4) * TAU;
				post(
					holds,
					[Math.sin(a) * (r - 0.015), ring * 0.6, Math.cos(a) * (r - 0.015)],
					[0, top, 0],
					[0.009, 0.009],
					{ sides: 6, bevel: 0 },
				);
			}
			other = "milk";
			for (let i = 0; i < many; i++) {
				const a = (i / many) * TAU;
				const [x, z] = [Math.sin(a) * (r - 0.015), Math.cos(a) * (r - 0.015)];
				post(more, [x, ring * 0.9, z], [x, own * 0.72, z], [0.026, 0.024], {
					sides: 10,
				});
				const flame = own * 0.24;
				post(
					lit,
					[x, own * 0.72, z],
					[x, own * 0.72 + flame, z],
					[0.018, 0.003],
					{ sides: 8, bevel: 0 },
				);
			}
			glass = "glow";
		}
		const parts: Part[] = [{ name: "holder", stuff, shape: meshOf(holds) }];
		parts.push({ name, stuff: glass, shape: meshOf(lit) });
		if (more.index.length)
			parts.push({ name: "more", stuff: other, shape: meshOf(more) });
		return { parts };
	},
});
