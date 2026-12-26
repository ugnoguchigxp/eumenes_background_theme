import { block, boxed, cornered, post, rounds } from "../algorithms/solid";
import { clamp } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { vents } from "./kit/fans";
import { heap, patch, ringOf, sheet, toFront } from "./kit/heap";
import { shineOf, shines, shone } from "./kit/shine";
import { alike, thing } from "./kit/thing";
import {
	ACROSS,
	corded,
	heights,
	OVER,
	UNIT,
	unit,
	type UnitKind,
} from "./kit/units";

/** What there is in it, by how often each is taken. */
const mixes = {
	mixed: [
		"server",
		"server",
		"server",
		"disks",
		"network",
		"network",
		"blades",
		"blank",
	],
	servers: ["server", "server", "server", "server", "network"],
	disks: ["disks", "disks", "disks", "server", "network"],
	network: ["network", "network", "network", "blank", "server"],
	blades: ["blades", "blades", "network", "server"],
} as const satisfies Record<string, readonly UnitKind[]>;
type Mix = keyof typeof mixes;
/** Metres: what its walls and posts take. */
const WALL = 0.022;
const FOOT = 0.05;

export const serverrack = thing({
	means:
		"A rack with servers, disks and network gear in it, or a row of them as in a computer hall, with small lights and cords; or, as they were in the sixties, cabinets with reels of tape behind glass",
	values: {
		kind: {
			means:
				"a cabinet with walls, an open frame of posts, or a cabinet of the sixties with two reels of tape",
			usual: "cabinet",
			of: ["cabinet", "frame", "tape"],
		},
		high: {
			means:
				"how high it is: 2 for a whole one, 0.7 for one that stands under a desk",
			usual: 2,
			least: 0.6,
			most: 2.3,
		},
		wide: {
			means: "how wide each one is",
			usual: 0.6,
			least: 0.55,
			most: 0.85,
		},
		deep: { means: "how deep it is", usual: 0.95, least: 0.55, most: 1.2 },
		many: {
			means: "how many there are side by side",
			usual: 1,
			least: 1,
			most: 6,
			whole: true,
		},
		holds: {
			means:
				"what most of it holds: some of everything, servers, disks, network gear or blades",
			usual: "mixed",
			of: Object.keys(mixes) as [Mix, ...Mix[]],
		},
		full: { means: "how full it is, 0 to 1", usual: 0.85, least: 0, most: 1 },
		door: {
			means:
				"what a cabinet is shut with: nothing, glass, or a net of metal that air goes through",
			usual: "none",
			of: ["none", "glass", "mesh"],
		},
		cords: {
			means: "how many cords hang before its network gear, 0 to 1",
			usual: 0.5,
			least: 0,
			most: 1,
		},
		loose: {
			means: "how untidy those are: 0 is laid close, 1 hangs out in loops",
			usual: 0.35,
			least: 0,
			most: 1,
		},
		lights: {
			means:
				"the strips that shine on what is in it, and along the edge of a cabinet",
			usual: "blue",
			of: shines,
		},
		power: { means: "whether it is on", usual: "on", of: ["on", "off"] },
		stuff: {
			means:
				"what it is of outside: black, or pale if it is of the sixties, if natural",
			usual: "natural",
			of: [
				"natural",
				"black-steel",
				"white-body",
				"grey-body",
				"paint-blue",
				"beige-plastic",
			],
		},
	},
	make(asked, chance) {
		const { kind, high, wide, deep, many, full, cords, loose, door, lights } =
			asked;
		const stuff: StuffName =
			asked.stuff === "natural"
				? kind === "tape"
					? "white-body"
					: "black-steel"
				: asked.stuff;
		const on = asked.power === "on";
		const shine = shineOf(on ? lights : "none");
		const all = heap();
		const front = deep / 2;
		const whole = wide * many;
		for (let i = 0; i < many; i++) {
			const x = wide * (i - (many - 1) / 2);
			if (kind === "tape") reels(x, i);
			else rack(x, i);
		}
		if (on && lights !== "none")
			shone(all, "shine", lights, [-whole / 2, 0], [whole / 2, high]);
		const [from, to] = all.reach(2);
		const off = -(from + to) / 2;
		const done = heap();
		done.take(all, ([a, b, c]) => [a, b, c + off]);
		return {
			parts: done.parts(),
			grips: {
				both: alike({
					palm: [
						whole / 2,
						clamp(high * 0.5, 0.35, 1.1),
						kind === "frame" ? front - 0.03 + off : off,
					],
					into: [-1, 0, 0],
				}),
			},
		};

		function rack(x: number, nth: number) {
			const isOpen = kind === "frame";
			const out = all.of(stuff);
			const [left, right] = [x - wide / 2, x + wide / 2];
			const back = -deep / 2;
			const top = high - (isOpen ? 0.04 : 0.05);
			if (isOpen) {
				// (No broader than what is between them leaves.)
				const post = clamp((wide - ACROSS) / 2 - 0.0285, 0.02, 0.04);
				for (const a of [left, right - post])
					for (const z of [back, front - 0.05])
						block(out, [a, 0.03, z], [a + post, high, z + 0.05], 0.002);
				for (const y of [0.03, high - 0.04]) {
					for (const z of [back, front - 0.05])
						block(
							out,
							[left + post - 0.001, y, z + 0.004],
							[right - post + 0.001, y + 0.04, z + 0.046],
							0.001,
						);
					for (const a of [left, right - post])
						block(
							out,
							[a + 0.004, y, back + 0.049],
							[a + post - 0.004, y + 0.04, front - 0.049],
							0.001,
						);
				}
			} else {
				// (Of those in a row, one sees the walls at the ends.)
				if (!nth)
					block(out, [left, 0.03, back], [left + WALL, high, front], 0.002);
				else
					block(
						out,
						[left, 0.03, front - 0.04],
						[left + WALL, high, front],
						0.001,
					);
				if (nth === many - 1)
					block(out, [right - WALL, 0.03, back], [right, high, front], 0.002);
				else
					block(
						out,
						[right - WALL, 0.03, front - 0.04],
						[right, high, front],
						0.001,
					);
				// (Where another one is beside it, what is above, below and behind goes on to there.)
				const [a, b] = [
					left + (nth ? 0.001 : WALL),
					right - (nth < many - 1 ? 0.001 : WALL),
				];
				block(out, [a, top, back], [b, high, front - 0.041], 0.001);
				block(
					out,
					[left + WALL, top, front - 0.041],
					[right - WALL, high, front],
					0.001,
				);
				block(out, [a, 0.03, back], [b, FOOT, front - 0.041], 0.001);
				block(
					out,
					[left + WALL, 0.03, front - 0.041],
					[right - WALL, FOOT, front],
					0.001,
				);
				block(out, [a, FOOT, back], [b, top, back + 0.012], 0);
				vents(
					all,
					[x, (high + FOOT) / 2],
					[wide * 0.76, (high - FOOT) * 0.86],
					back - OVER,
					{ each: 0.045, look: -1 },
				);
				block(
					all.of("steel"),
					[x - wide * 0.4, high * 0.5, back - 0.012],
					[x - wide * 0.37, high * 0.5 + 0.12, back],
					0.002,
					["+z"],
				);
				if (on && lights !== "none")
					patch(
						all.of(shine, "shine"),
						[right - WALL * 0.62, FOOT + 0.03],
						[right - WALL * 0.38, top],
						front + OVER,
					);
			}
			for (const a of [left + 0.05, right - 0.05])
				for (const z of [back + 0.07, front - 0.07])
					post(all.of("steel"), [a, 0, z], [a, 0.032, z], [0.044, 0.03], {
						sides: 8,
						bevel: 0,
					});
			// The posts that all is screwed to.
			const face = front - (isOpen ? 0.004 : 0.075);
			const low = isOpen ? 0.074 : FOOT + 0.004;
			const units = Math.floor((top - low - 0.004) / UNIT);
			for (const s of [-1, 1]) {
				const a = x + s * (ACROSS / 2 + 0.014);
				block(
					all.of("steel"),
					[a - 0.014, low - 0.004, face - 0.03],
					[a + 0.014, top, face - 0.003],
					0,
				);
			}
			// What is within, dark, behind what is not filled.
			if (!isOpen) {
				patch(
					all.of("well"),
					[left + WALL, FOOT],
					[right - WALL, top],
					back + 0.012 + OVER,
				);
				for (const s of [-1, 1]) {
					const a = x + s * (ACROSS / 2 + 0.03);
					const b = s < 0 ? left + WALL : right - WALL;
					if (Math.abs(b - a) > 0.004)
						block(
							all.of("graphite"),
							[Math.min(a, b), FOOT, face - 0.012],
							[Math.max(a, b), top, face - 0.006],
							0,
						);
				}
			}
			const mix: readonly UnitKind[] = mixes[asked.holds];
			const isMixed = asked.holds === "mixed";
			const length = isOpen ? deep - 0.1 : deep - 0.14;
			const put = (what: UnitKind, at: number, tall: number) =>
				unit(what, {
					into: all,
					at: [x, low + UNIT * at, face],
					units: tall,
					backed: isOpen,
					deep:
						length *
						(what === "network" ? 0.45 : what === "blank" ? 0.004 : 0.9),
					lit: on,
					shine,
					chance,
				});
			let at = 0;
			let fresh = true;
			const used = Math.round(units * full);
			if (used >= 6) {
				const tall = units > 20 ? 3 : 2;
				put("power", 0, tall);
				at = tall;
			}
			while (at < units) {
				// (What is empty is left so, here and there and above.)
				if (at >= used) break;
				const drawn = mix[Math.floor(chance() * mix.length)]!;
				// (What is as high as blades are is not wanted twice on end where there is to be some of everything.)
				const what: UnitKind =
					isMixed && drawn === "blades" && !fresh ? "server" : drawn;
				fresh = what !== "blades";
				const fits = heights[what].filter((it) => it <= Math.max(1, used - at));
				if (!fits.length) {
					put("blank", at, 1);
					at++;
					continue;
				}
				const tall = fits[Math.floor(chance() * fits.length)]!;
				put(what, at, tall);
				if (what === "network" && cords > 0)
					corded(
						all,
						[x, low + UNIT * at, face + 0.002 + OVER],
						low,
						Math.min(ACROSS / 2 + 0.02, wide / 2 - WALL - 0.012),
						cords,
						door === "none" || isOpen ? loose : loose * 0.5,
						chance,
					);
				at += tall;
			}
			// (Where something is in it, its ears are over the holes.)
			for (let k = at; k < units; k++)
				for (const s of [-1, 1]) {
					const a = x + s * (ACROSS / 2 + 0.014);
					patch(
						all.of("well"),
						[a - 0.003, low + UNIT * (k + 0.38)],
						[a + 0.003, low + UNIT * (k + 0.62)],
						face - 0.003 + OVER,
					);
				}
			if (isOpen || door === "none") return;
			const [a, b] = [left + 0.004, right - 0.004];
			const rim = 0.034;
			const z = front + 0.002;
			for (const [p, q] of [
				[a, a + rim],
				[b - rim, b],
			] as const)
				block(out, [p, 0.045, z], [q, high - 0.006, z + 0.022], 0.002);
			for (const [p, q] of [
				[0.045, 0.045 + rim],
				[high - 0.006 - rim, high - 0.006],
			] as const)
				block(
					out,
					[a + rim - 0.001, p, z],
					[b - rim + 0.001, q, z + 0.0212],
					0.001,
				);
			patch(
				all.of(door === "glass" ? "tinted-glass" : "mesh-black"),
				[a + rim, 0.045 + rim],
				[b - rim, high - 0.006 - rim],
				z + 0.012,
			);
			block(
				all.of("steel"),
				[b - rim * 0.7, high * 0.5 - 0.07, z + 0.02],
				[b - rim * 0.3, high * 0.5 + 0.07, z + 0.036],
				0.003,
				["-z"],
			);
		}

		/** One of the sixties: two reels over one another or side by side behind glass, the tape down into its wells, and keys. */
		function reels(x: number, nth: number) {
			const [a, b] = [
				x - wide / 2 + (nth ? 0.002 : 0),
				x + wide / 2 - (nth < many - 1 ? 0.002 : 0),
			];
			const back = -deep / 2;
			const face = front - 0.05;
			const own = all.of(stuff);
			block(
				all.of("graphite"),
				[a + 0.02, 0, back + 0.03],
				[b - 0.02, 0.07, face - 0.03],
				0,
			);
			block(own, [a, 0.07, back], [b, high, face], 0.004);
			// A dark panel within a pale frame that stands out.
			const panel = {
				from: high * 0.36,
				to: high - Math.min(0.2, high * 0.13),
			};
			const edge = 0.03;
			for (const [p, q] of [
				[a, a + edge],
				[b - edge, b],
			] as const)
				block(own, [p, 0.07, face - 0.001], [q, high, front], 0.003);
			block(
				own,
				[a + edge - 0.001, panel.to, face - 0.001],
				[b - edge + 0.001, high, front],
				0.003,
			);
			block(
				own,
				[a + edge - 0.001, 0.07, face - 0.001],
				[b - edge + 0.001, panel.from, front],
				0.003,
			);
			const z = face + OVER;
			patch(
				all.of("dark-plastic"),
				[a + edge, panel.from],
				[b - edge, panel.to],
				z,
			);
			const room = b - a - 2 * edge;
			const tall = panel.to - panel.from;
			const r = Math.min(room * 0.235, tall * 0.25, 0.135);
			const y = panel.to - r - 0.025;
			const middles = [x - room * 0.25, x + room * 0.25] as const;
			for (const [i, at] of middles.entries()) {
				/** How much tape is on it: what is not on the one is on the other. */
				const share =
					0.35 + 0.5 * (i ? 1 - ((nth * 0.37) % 1) : (nth * 0.37) % 1);
				const turn = chance() * 2;
				all.moved(
					() => {
						boxed(
							all.of("bark"),
							cornered(
								2 * r * share + r * 0.3,
								2 * r * share + r * 0.3,
								(2 * r * share + r * 0.3) / 2,
								7,
							),
							[
								[0, 0.004, 1, 0],
								[0, 0.016, 1, 0],
							],
						);
						boxed(
							all.of("alu"),
							cornered(r * 0.6, r * 0.6, r * 0.3, 5),
							rounds([
								[0, 0],
								[0, 0.03, 0.004],
								[-0.02, 0.03],
							]),
						);
					},
					toFront([at, y, z]),
				);
				// (The flange is clear, with three holes in it.)
				const holes = [0, 1, 2].map((k) => {
					const at = turn + (k * Math.PI * 2) / 3;
					return ringOf(
						[r * 0.62 * Math.cos(at), r * 0.62 * Math.sin(at)],
						r * 0.2,
						12,
					);
				});
				all.moved(
					() =>
						sheet(all.of("clear"), [ringOf([0, 0], r, 36), ...holes], 0.0185),
					([p, q, s]) => [at + p, y + q, z + s],
				);
				all.moved(
					() =>
						sheet(
							all.of(i ? "sign-clay" : "ink-blue"),
							[ringOf([0, 0], r * 1.005, 36), ringOf([0, 0], r * 0.94, 36)],
							0.0192,
						),
					([p, q, s]) => [at + p, y + q, z + s],
				);
			}
			// The head in the middle, and under it the two wells that the tape hangs in.
			const head = y - r - 0.03;
			const under = head - 0.06 - panel.from;
			block(
				all.of("alu"),
				[x - 0.06, head - 0.05, z],
				[x + 0.06, head + 0.005, z + 0.024],
				0.004,
				["-z"],
			);
			if (under > 0.06)
				for (const s of [-1, 1]) {
					const at = x + s * room * 0.25;
					patch(
						all.of("well"),
						[at - 0.035, panel.from + 0.02],
						[at + 0.035, panel.from + under],
						z + OVER,
					);
					const dip =
						panel.from + 0.03 + (under - 0.04) * (0.2 + 0.6 * chance());
					patch(
						all.of("bark"),
						[at - 0.031, dip],
						[at - 0.028, panel.from + under],
						z + 2 * OVER,
					);
					patch(
						all.of("bark"),
						[at + 0.028, dip],
						[at + 0.031, panel.from + under],
						z + 2 * OVER,
					);
					patch(
						all.of("bark"),
						[at - 0.031, dip - 0.003],
						[at + 0.031, dip],
						z + 2 * OVER,
					);
				}
			block(
				all.of("glass"),
				[a + edge, panel.from + 0.001, front - 0.012],
				[b - edge, panel.to - 0.001, front - 0.008],
				0,
				["-z"],
			);
			// Its number, small lamps and keys above; a grille below.
			const over = (panel.to + high) / 2;
			const lamps = 7;
			for (let k = 0; k < lamps; k++) {
				const at = x + room * 0.06 + k * room * 0.062;
				const isPressed = chance() > 0.35;
				patch(
					all.of(on && isPressed ? "lit-amber" : "graphite"),
					[at - 0.009, over],
					[at + 0.009, over + 0.014],
					front + OVER,
				);
				block(
					all.of(k % 3 ? "white-plastic" : "ink-red"),
					[at - 0.008, over - 0.022, front - 0.001],
					[at + 0.008, over - 0.008, front + 0.005],
					0.001,
					["-z"],
				);
			}
			patch(
				all.of("graphite"),
				[a + edge, over - 0.014],
				[a + edge + room * 0.3, over + 0.012],
				front + OVER,
			);
			if (on)
				patch(
					all.of(lights === "none" ? "lit-white" : shine, "shine"),
					[a + edge + 0.008, over - 0.005],
					[a + edge + room * 0.22, over + 0.003],
					front + 2 * OVER,
				);
			patch(
				all.of(stuff === "paint-blue" ? "white-body" : "paint-blue"),
				[a + 0.004, panel.from - 0.05],
				[b - 0.004, panel.from - 0.02],
				front + OVER,
			);
			vents(
				all,
				[x, 0.07 + (panel.from - 0.12) * 0.42],
				[room * 0.8, (panel.from - 0.12) * 0.4],
				front + OVER,
				{ each: 0.022 },
			);
			vents(all, [x, high * 0.6], [room * 0.7, high * 0.3], back - OVER, {
				each: 0.04,
				look: -1,
			});
		}
	},
});
