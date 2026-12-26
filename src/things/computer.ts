import { block, boxed, cornered, post, rounds } from "../algorithms/solid";
import { clamp, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { fan, vents } from "./kit/fans";
import { airy, type Front, lying, ports, sober, stacked } from "./kit/fronts";
import { heap, patch, ringOf, sheet, toRear, toUp } from "./kit/heap";
import { innards } from "./kit/innards";
import { shineOf, type Shine, shines, shone } from "./kit/shine";
import { moved, type To } from "./kit/soft";
import { alike, type Spot, thing } from "./kit/thing";

/** What is usual for each kind: how wide, high and deep it is, what it is of, and what its side is. */
const kinds = {
	desktop: {
		size: [0.43, 0.15, 0.4],
		stuff: "beige-plastic",
		side: "closed",
		lights: "none",
	},
	tower: {
		size: [0.19, 0.42, 0.42],
		stuff: "beige-plastic",
		side: "closed",
		lights: "none",
	},
	office: {
		size: [0.155, 0.34, 0.3],
		stuff: "dark-plastic",
		side: "closed",
		lights: "none",
	},
	mini: {
		size: [0.18, 0.052, 0.18],
		stuff: "alu",
		side: "closed",
		lights: "none",
	},
	gaming: {
		size: [0.225, 0.47, 0.45],
		stuff: "black-steel",
		side: "glass",
		lights: "rainbow",
	},
	showcase: {
		size: [0.29, 0.45, 0.44],
		stuff: "white-body",
		side: "glass",
		lights: "rainbow",
	},
} as const satisfies Record<
	string,
	{ size: V; stuff: StuffName; side: string; lights: Shine }
>;
type Kind = keyof typeof kinds;
const names = Object.keys(kinds) as [Kind, ...Kind[]];
/** Metres: how thick its walls are drawn, and how high its feet are. */
const WALL = 0.0035;
const FEET = 0.012;

export const computer = thing({
	means:
		"A computer without its monitor, from a beige one of the eighties that lies flat to one for playing, with glass at its side and fans that shine: what is in it is there as well, and is seen if its side is of glass or open",
	values: {
		kind: {
			means:
				"what it is like: desktop (flat and beige, a monitor stands on it), tower (upright and beige, of the nineties), office (a plain dark one), mini (as small as a hand), gaming (a large one with a frame before its fans) or showcase (all glass before and at the side)",
			usual: "gaming",
			of: names,
		},
		tall: {
			means: "how high it is, 1 being usual for its kind",
			usual: 1,
			least: 0.75,
			most: 1.35,
		},
		broad: {
			means: "how wide it is, 1 being usual for its kind",
			usual: 1,
			least: 0.8,
			most: 1.3,
		},
		deep: {
			means: "how deep it is, 1 being usual for its kind",
			usual: 1,
			least: 0.8,
			most: 1.25,
		},
		side: {
			means:
				"its left side as one stands before it, or the lid of one that lies flat: closed, of glass, or taken off; the smallest is always closed",
			usual: "natural",
			of: ["natural", "closed", "glass", "open"],
		},
		front: {
			means:
				"of one for playing, what its front is: a net, glass, slats of wood, or plain",
			usual: "mesh",
			of: ["mesh", "glass", "slats", "plain"],
		},
		drives: {
			means:
				"how many drives for discs its front has, if it is an old one or one for the office: as many as there is room for, and one at the most for the office",
			usual: 2,
			least: 0,
			most: 4,
			whole: true,
		},
		fans: {
			means:
				"how many fans one sees at the front of one for playing, if there is room for as many",
			usual: 3,
			least: 1,
			most: 3,
			whole: true,
		},
		cooling: {
			means:
				"what cools the middle of its board: fins and a fan, or water in hoses",
			usual: "air",
			of: ["air", "water"],
		},
		card: {
			means:
				"its graphics card: across the board, upright with its fans to the side, or none; an old one has small cards",
			usual: "across",
			of: ["across", "upright", "none"],
		},
		lights: {
			means:
				"what its fans and all else in it shine in: as is usual for its kind, if natural. Those of the eighties and nineties and the smallest have none",
			usual: "natural",
			of: ["natural", ...shines],
		},
		power: { means: "whether it is on", usual: "on", of: ["on", "off"] },
		stuff: {
			means: "what it is of outside: as is usual for its kind, if natural",
			usual: "natural",
			of: [
				"natural",
				"beige-plastic",
				"white-body",
				"grey-body",
				"dark-plastic",
				"black-steel",
				"alu",
				"paint-green",
				"paint-blue",
			],
		},
	},
	make(asked) {
		const { kind, drives, fans, cooling, card } = asked;
		const own = kinds[kind];
		const on = asked.power === "on";
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const wished: Shine =
			asked.lights === "natural" ? own.lights : asked.lights;
		const shine: Shine = on ? wished : "none";
		const [wide, high, deep] = [
			own.size[0] * asked.broad,
			own.size[1] * asked.tall,
			own.size[2] * asked.deep,
		];
		const [x, back, ahead] = [wide / 2, -deep / 2, deep / 2];
		const all = heap();
		if (kind === "mini") {
			palm();
			return done(-deep / 2, deep / 2);
		}
		const old = kind === "desktop" || kind === "tower";
		const flat = kind === "desktop";
		const playing = kind === "gaming" || kind === "showcase";
		const side = asked.side === "natural" ? own.side : asked.side;
		const other: StuffName =
			stuff === "beige-plastic"
				? "beige-deep"
				: stuff === "dark-plastic" || stuff === "black-steel"
					? "graphite"
					: "foot";
		const front: Front = {
			wide,
			low: FEET,
			high,
			// (Fans are within the front itself.)
			from:
				ahead -
				(kind === "gaming" && asked.front !== "plain"
					? 0.05
					: old
						? 0.032
						: 0.028),
			to: ahead - (old ? 0.012 : playing ? 0 : 0.006),
			stuff,
			other,
			on,
		};
		for (const s of [-1, 1])
			for (const z of [back + 0.05, front.from - 0.05])
				post(
					all.of("rubber-dark"),
					[s * (x - 0.03), 0, z],
					[s * (x - 0.03), FEET + 0.001, z],
					[0.026, 0.03],
					{ sides: 8, bevel: 0 },
				);

		const isClosed = side === "closed" && kind !== "showcase";
		const end = kind === "showcase" ? ahead : front.from;
		// Whatever lies flat is the same as an upright one, turned over to its right.
		const [thick, up] = flat ? [high - FEET, wide] : [wide, high - FEET];
		const laid: To = flat
			? ([a, b, c]) => [b - up / 2, FEET + thick / 2 - a, c]
			: moved(0, FEET, 0);
		const inner = heap();
		if (isClosed) block(all.of(stuff), [-x, FEET, back], [x, high, end], 0.003);
		else walls();
		behind();
		all.take(inner, laid);

		if (kind === "desktop") lying(all, front, drives);
		else if (kind === "tower") stacked(all, front, drives);
		else if (kind === "office") sober(all, front, drives);
		else if (kind === "gaming") airy(all, front, asked.front, fans, shine);
		if (playing) {
			// What it is switched on with, at the front of its roof.
			const z = (kind === "showcase" ? ahead : front.from) - 0.022;
			post(
				all.of("graphite"),
				[x - 0.03, high - 0.002, z],
				[x - 0.03, high, z],
				[0.014, 0.0135],
				{ sides: 12, bevel: 0 },
			);
			all.moved(
				() => {
					sheet(
						all.of(
							on ? "lit-white" : "graphite",
							on ? "led-lit-white" : "graphite",
						),
						[ringOf([0, 0], 0.0092, 16), ringOf([0, 0], 0.0076, 16)],
						0,
					);
					ports(all, -0.052, 0, 2, 0);
				},
				toUp([x - 0.03, high + 0.0002, z]),
			);
		}
		if (shine !== "none")
			shone(all, "shine", shine, [-x, high * 0.15], [x * 0.6, high]);
		return done(back, end, side === "open");

		/** The walls of one that is not closed, what is in it, and glass if there is some. */
		function walls() {
			const [a, b] = [-thick / 2, thick / 2];
			const [z0, z1] = [back, end];
			const out = inner.of(stuff);
			const wall = (from: V, to: V, bevel = 0) => block(out, from, to, bevel);
			const isShown = kind === "showcase";
			// (Only at its outer edges one sees that they are not sharp.)
			wall([b - WALL, 0, z0], [b, up, z1], 0.0008);
			wall([a, 0, z0], [b - WALL, isShown ? 0.03 : WALL, z1]);
			wall([a, up - (isShown ? 0.018 : WALL), z0], [b - WALL, up, z1], 0.0008);
			wall([a, WALL, z0], [b - WALL, up - WALL, z0 + WALL]);
			// (What the board is on, with room for its cords behind.)
			const hides = isShown ? Math.min(0.085, thick * 0.3) : 0.018;
			block(
				inner.of(shades()),
				[b - hides, WALL, z0 + WALL],
				[b - WALL, up - WALL, z1 - 0.001],
				0,
				["-z", "+x"],
			);
			if (!isShown)
				block(
					inner.of(shades()),
					[a + 0.001, WALL, z1 - WALL],
					[b - hides, up - WALL, z1],
					0,
				);
			// (The one of glass has its fans beside the board.)
			const [low, roof] = [0.032, up - 0.02];
			const count = clamp(Math.min(fans, Math.floor((roof - low) / 0.1)), 1, 3);
			const each = (roof - low) / count;
			const fanned = {
				low,
				roof,
				count,
				each,
				size: Math.min(0.125, each - 0.004, deep * 0.3),
			};
			innards(
				inner,
				{
					low: [a + 0.006, isShown ? 0.03 : WALL, z0 + WALL],
					high: [
						b - hides,
						up - (isShown ? 0.018 : WALL),
						z1 - (isShown ? 0.012 : WALL),
					],
				},
				{
					old,
					cooling,
					card,
					shine: old ? "none" : shine,
					shroud: kind === "gaming",
					taken: isShown ? fanned.size + 0.018 : 0,
				},
			);
			if (isShown) shown([a, b - hides], hides, z1, fanned);
			if (side === "closed")
				wall([a, 0.03, z0], [a + WALL, up - 0.018, z1 - 0.004]);
			if (side !== "glass") return;
			block(
				inner.of("tinted-glass"),
				[a - 0.0005, 0.006, z0 + 0.004],
				[a + 0.0035, up - 0.006, z1 - 0.002],
				0,
			);
			if (isShown) return;
			for (const y of [0.02, up - 0.02])
				for (const z of [z0 + 0.018, z1 - 0.016])
					post(
						inner.of("steel"),
						[a - 0.0025, y, z],
						[a + 0.001, y, z],
						[0.009, 0.01],
						{ sides: 6, bevel: 0 },
					);
		}
		/** What only the one of glass has: fans at the wall and on the floor, and no post at the corner. */
		function shown(
			[a, b]: readonly [number, number],
			hides: number,
			z1: number,
			{
				low,
				roof,
				count,
				each,
				size,
			}: Record<"low" | "roof" | "count" | "each" | "size", number>,
		) {
			const lit =
				shine === "none" ? {} : { lit: ["shine", shineOf(shine)] as const };
			for (let i = 0; i < count; i++) {
				const y = roof - each * (i + 0.5);
				fan(
					inner,
					size,
					([p, q, r]) => [b - 0.026 - r, y + q, z1 - 0.016 - size / 2 + p],
					{
						...lit,
						frame: stuff === "white-body" ? "white-plastic" : "dark-plastic",
					},
				);
			}
			const floor = Math.min(0.12, b - a - 0.03, (deep - 0.05) / count);
			for (let i = 0; i < count; i++)
				fan(
					inner,
					floor,
					toUp([
						(a + b) / 2 - 0.012,
						low + 0.024,
						z1 - 0.02 - (floor + 0.004) * (i + 0.5),
					]),
					lit,
				);
			block(
				inner.of("tinted-glass"),
				[a, 0.03, z1 - 0.004],
				[b, up - 0.018, z1],
				0.0008,
			);
			block(
				inner.of(stuff),
				[b, WALL, z1 - 0.02],
				[b + hides - WALL, up - WALL, z1],
				0.001,
			);
			vents(
				inner,
				[b + hides / 2, up / 2],
				[hides * 0.5, up * 0.7],
				z1 + 0.0004,
				{ each: 0.012 },
			);
		}
		function shades(): StuffName {
			return old || kind === "office"
				? "steel"
				: stuff === "white-body"
					? "white-body"
					: "black-steel";
		}
		/** What is plugged in behind, as an upright one has it. */
		function behind() {
			const z = back - 0.0004;
			const x0 = thick / 2 - 0.02;
			// (Seen from there, +x is on the left.)
			const flatly = (
				name: StuffName,
				[a, b]: readonly [number, number],
				[c, d]: readonly [number, number],
				more = 0,
			) =>
				patch(
					inner.of(name),
					[Math.min(a, c), Math.min(b, d)],
					[Math.max(a, c), Math.max(b, d)],
					z - more,
					-1,
				);
			const box = Math.min(0.086, up * 0.24);
			const isAbove = old || kind === "office" || kind === "showcase";
			const foot = isAbove ? up - box - 0.012 : 0.012;
			const from = isAbove ? foot - 0.01 : up - 0.014;
			const across = Math.min(0.15, thick - 0.02);
			flatly("graphite", [-across / 2, foot], [across / 2, foot + box]);
			inner.moved(
				() => {
					sheet(inner.of("well"), [ringOf([0, 0], box * 0.4, 20)], 0);
					for (const far of [0.32, 0.2])
						sheet(
							inner.of("steel"),
							[
								ringOf([0, 0], box * far, 14),
								ringOf([0, 0], box * (far - 0.02), 14),
							],
							0.0004,
						);
				},
				toRear([across * 0.18, foot + box / 2, z - 0.0004]),
			);
			flatly(
				"well",
				[-across * 0.42, foot + box * 0.2],
				[-across * 0.26, foot + box * 0.6],
				0.0004,
			);
			// The board's own places, one over the other, and the covers of its slots under them.
			const plate = Math.min(0.16, (from - 0.02) * 0.5);
			flatly("steel", [x0, from], [x0 - 0.042, from - plate]);
			for (let i = 0; i < 6; i++) {
				const y = from - plate * ((i + 0.5) / 6);
				flatly(
					i % 3 === 1 ? "ink-blue" : "well",
					[x0 - 0.007, y - plate * 0.055],
					[x0 - 0.019, y + plate * 0.055],
					0.0004,
				);
				flatly(
					i === 4 ? "ink-green" : "well",
					[x0 - 0.024, y - plate * 0.05],
					[x0 - 0.036, y + plate * 0.05],
					0.0004,
				);
			}
			const slots = clamp(
				Math.floor(
					(from - plate - (isAbove ? 0.02 : foot + box + 0.008)) / 0.0205,
				),
				0,
				7,
			);
			for (let i = 0; i < slots; i++) {
				const y = from - plate - 0.012 - 0.0205 * i;
				flatly(
					"steel",
					[x0, y + 0.0055],
					[Math.max(x0 - 0.11, -thick / 2 + 0.01), y - 0.0055],
				);
			}
			const blows = Math.min(0.11, x0 - 0.05 + thick / 2 - 0.008, from - 0.03);
			if (blows > 0.05) {
				const middle: V = [x0 - 0.05 - blows / 2, from - blows / 2, z];
				inner.moved(() => {
					sheet(inner.of("well"), [ringOf([0, 0], blows * 0.48, 22)], 0);
					for (const far of [0.4, 0.28, 0.16])
						sheet(
							inner.of("steel"),
							[
								ringOf([0, 0], blows * far, 14),
								ringOf([0, 0], blows * far - 0.0016, 14),
							],
							0.0004,
						);
				}, toRear(middle));
			}
		}
		/** The smallest: a slab with round corners, all closed. */
		function palm() {
			const round = Math.min(wide, deep) * 0.17;
			boxed(
				all.of(stuff),
				cornered(wide, deep, round, 5),
				rounds([
					[-0.004, 0.003],
					[0, 0.006, 0.002],
					[0, high, 0.004],
					[-0.02, high],
				]),
			);
			boxed(
				all.of("rubber-dark"),
				cornered(wide - 0.016, deep - 0.016, round, 4),
				[
					[0, 0, 1, 0],
					[0, 0.0035, 1, 0],
				],
			);
			const y = 0.004 + (high - 0.004) / 2;
			const far = ahead + 0.0003;
			ports(all, -x + round + 0.012, y, 2, far);
			sheet(all.of("well"), [ringOf([0.012, y], 0.0028, 10)], far);
			post(
				all.of("graphite"),
				[x - round - 0.014, y, ahead - 0.001],
				[x - round - 0.014, y, ahead + 0.0012],
				[0.012, 0.0115],
				{ sides: 12, bevel: 0 },
			);
			patch(
				all.of(
					on ? "lit-white" : "graphite",
					on ? "led-lit-white" : "graphite",
				),
				[x - round - 0.034, y - 0.0012],
				[x - round - 0.028, y + 0.0012],
				far,
			);
			const z = back - 0.0003;
			const well = all.of("well");
			vents(all, [0, high - 0.012], [wide - 2 * round, 0.01], z, {
				each: 0.007,
				upright: true,
				look: -1,
			});
			for (let i = 0; i < 6; i++) {
				const a =
					-x + round + 0.006 + ((wide - 2 * round - 0.012) / 6) * (i + 0.5);
				patch(
					well,
					[a - 0.0065, 0.012],
					[a + 0.0065, 0.012 + Math.min(0.012, high * 0.3)],
					z,
					-1,
				);
			}
			all.moved(
				() =>
					sheet(
						all.of("graphite"),
						[ringOf([0, 0], 0.013, 20), ringOf([0, 0], 0.0112, 20)],
						0,
					),
				toUp([0, high + 0.0002, 0]),
			);
		}
		/** Its roof goes from `from` to `to`; what is `open` is held under its foot, or, if it lies, has no roof. */
		function done(from: number, to: number, open = false) {
			const y =
				open && kind !== "desktop" ? FEET + 0.002 : Math.max(0.02, high * 0.42);
			const top = {
				at: [0, high, (from + to) / 2] as V,
				wide: wide * 0.92,
				deep: (to - from) * 0.92,
			};
			const spots: Record<string, Spot> =
				open && kind === "desktop" ? {} : { top };
			return {
				parts: all.parts(),
				grips: { both: alike({ palm: [x, y, 0], into: [-1, 0, 0] }) },
				spots,
			};
		}
	},
});
