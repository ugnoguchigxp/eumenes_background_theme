import { bent, block, meshOf, solid } from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { alike, thing, type Part } from "./kit/thing";

/** How thick paper is drawn, and how far what is on it stands out: enough to be seen from across a room. */
const SHEET = 0.0016;
const INK = 0.0007;

export const letter = thing({
	means:
		"A sheet of paper with writing on it, once folded: a letter, a note, a cheque, a map or a page",
	values: {
		wide: {
			means: "how wide it is: 0.2 for a letter, 0.18 for a cheque",
			usual: 0.21,
			least: 0.12,
			most: 0.5,
		},
		deep: {
			means: "how long it is from its head to its foot",
			usual: 0.29,
			least: 0.07,
			most: 0.5,
		},
		says: {
			means:
				"what is to be seen on it, not to be read: lines of writing, a few large words, a map, or nothing",
			usual: "lines",
			of: ["lines", "words", "map", "nothing"],
		},
		stuff: {
			means: "what paper it is of: white, old or brown",
			usual: "paper",
			of: ["paper", "pages", "kraft"],
		},
	},
	make({ wide, deep, says, stuff }, chance) {
		const [x, z] = [wide / 2, deep / 2];
		const rim = Math.min(wide, deep) * 0.1;
		const page = solid();
		// (In strips across it, so that it can bend.)
		const strips = Math.max(6, Math.round(deep / 0.02));
		const at = (i: number) => -z + (deep * i) / strips;
		for (let i = 0; i < strips; i++)
			block(page, [-x, 0, at(i)], [x, SHEET, at(i + 1)], 0, [
				...(i ? (["-z"] as const) : []),
				...(i < strips - 1 ? (["+z"] as const) : []),
			]);
		const ink = solid();
		const mark = (x0: number, z0: number, x1: number, z1: number) => {
			// (Cut where the page is: or it would go under it where that bends.)
			for (let i = 0; i < strips; i++) {
				const [from, to] = [Math.max(z0, at(i)), Math.min(z1, at(i + 1))];
				if (to - from > 1e-5)
					block(ink, [x0, SHEET, from], [x1, SHEET + INK, to], 0, ["-y"]);
			}
		};
		const inner = wide - rim * 2;
		if (says === "lines" || says === "words") {
			const step = says === "lines" ? 0.021 : Math.min(0.06, deep * 0.36);
			const many = Math.max(1, Math.floor((deep - rim * 2) / step));
			const thick = step * (says === "lines" ? 0.24 : 0.3);
			for (let k = 0; k < many; k++) {
				const row = -z + rim + step * (k + 0.5);
				// (Of words, some with room between; the last line ends early.)
				const end = -x + rim + inner * (k === many - 1 ? 0.55 : 0.97);
				let from = -x + rim;
				while (from < end - thick) {
					const long = Math.min(
						end - from,
						inner * (0.12 + 0.2 * chance()) + thick,
					);
					mark(from, row - thick / 2, from + long, row + thick / 2);
					from += long + thick * 1.6;
				}
			}
		} else if (says === "map") {
			// A way in a few turns to a cross.
			const line = Math.min(wide, deep) * 0.022;
			const way = [
				[-0.36, 0.38],
				[-0.36, 0.1],
				[0.02, 0.1],
				[0.02, -0.2],
				[0.28, -0.2],
			].map(([a, b]) => [a! * wide, b! * deep] as const);
			for (const [i, [a, b]] of way.entries()) {
				const next = way[i + 1];
				if (!next) break;
				mark(
					Math.min(a, next[0]) - line / 2,
					Math.min(b, next[1]) - line / 2,
					Math.max(a, next[0]) + line / 2,
					Math.max(b, next[1]) + line / 2,
				);
			}
			const [cx, cz] = way.at(-1)!;
			const arm = line * 3;
			mark(cx - arm, cz - line / 2, cx + arm, cz + line / 2);
			mark(cx - line / 2, cz - arm, cx + line / 2, cz + arm);
		}
		/** It was folded in three, and does not lie quite flat any more: both ends stand up a little. */
		const rise = Math.min(0.035, deep * 0.16);
		const up = (along: number) =>
			rise * gently((Math.abs(along) - z / 3) / ((z * 2) / 3));
		/** The same on the page, which is straight from strip to strip. */
		const upon = (along: number) => {
			const t = ((along + z) / deep) * strips;
			const i = Math.min(strips - 1, Math.max(0, Math.floor(t)));
			return mix(up(at(i)), up(at(i + 1)), t - i);
		};
		const parts: Part[] = [];
		for (const [name, of, box, high] of [
			["page", stuff, page, up],
			["writing", "print-dark", ink, upon],
		] as const) {
			if (!box.index.length) continue;
			bent(box, ([a, b, c]) => [a, b + high(c), c]);
			parts.push({ name, stuff: of, shape: meshOf(box) });
		}
		return {
			parts,
			grips: {
				both: {
					...alike({ palm: [x - 0.012, 0, 0], into: [0, 1, 0] }),
					tilt: 1,
				},
			},
			uses: { show: { at: [0, SHEET, 0] } },
		};
	},
});
