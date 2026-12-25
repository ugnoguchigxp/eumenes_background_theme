/** What falls on the face: fringes, and the locks before the ears. */
import type { Hairdo } from "./hair";
import type { Cut } from "./hair-cuts";
import { through, waved } from "./hair-flow";
import { dirOf, type P, type Skull } from "./hair-head";
import type { Solids } from "./hair-mesh";

/**
 * One lock of a fringe: the direction it grows from (down, round), then places on the front of the
 * head in millimetres (across, above the brows, off the skin), and its width.
 */
type Bang = [
	root: [number, number],
	places: [x: number, y: number, off: number][],
	wide: number,
];

/** For a parting on the person's left; mirrored for the right. */
const fringes = {
	none: [] as Bang[],
	bangs: [
		[
			[26, -8],
			[
				[-12, 48, 17],
				[-9, 24, 13],
				[-6, 3, 8],
			],
			30,
		],
		[
			[28, 14],
			[
				[14, 46, 17],
				[16, 24, 13],
				[12, 5, 8],
			],
			30,
		],
		[
			[34, -30],
			[
				[-32, 40, 16],
				[-33, 20, 13],
				[-28, 4, 8],
			],
			28,
		],
		[
			[34, 32],
			[
				[34, 39, 16],
				[36, 20, 13],
				[33, 2, 8],
			],
			28,
		],
		[
			[40, -46],
			[
				[-50, 30, 15],
				[-53, 10, 13],
				[-51, -9, 9],
			],
			24,
		],
		[
			[40, 46],
			[
				[50, 29, 15],
				[54, 8, 13],
				[53, -12, 9],
			],
			24,
		],
		[
			[30, 4],
			[
				[2, 46, 19],
				[1, 27, 14],
				[3, 9, 9],
			],
			22,
		],
	] as Bang[],
	over: [
		[
			[24, 34],
			[
				[12, 50, 20],
				[-18, 34, 14],
				[-42, 14, 9],
				[-50, -2, 8],
			],
			34,
		],
		[
			[26, 38],
			[
				[22, 46, 17],
				[0, 30, 13],
				[-20, 14, 9],
				[-28, 4, 7],
			],
			28,
		],
		[
			[22, 24],
			[
				[-8, 58, 21],
				[-40, 38, 15],
				[-60, 14, 11],
				[-60, -6, 15],
			],
			32,
		],
		[
			[30, 40],
			[
				[44, 38, 15],
				[58, 18, 12],
				[66, -8, 10],
			],
			24,
		],
		[
			[34, 36],
			[
				[30, 36, 15],
				[22, 20, 11],
				[12, 12, 8],
			],
			18,
		],
	] as Bang[],
	neat: [
		[
			[24, 34],
			[
				[10, 52, 24],
				[-22, 44, 18],
				[-48, 30, 10],
				[-60, 14, 6],
			],
			30,
		],
		[
			[28, 36],
			[
				[18, 46, 18],
				[-10, 36, 13],
				[-34, 24, 8],
				[-46, 14, 5],
			],
			24,
		],
		[
			[30, 40],
			[
				[46, 38, 12],
				[58, 24, 8],
				[64, 8, 6],
			],
			20,
		],
	] as Bang[],
	// Cropped and brushed to one side, no two ends level.
	short: [
		[
			[24, 30],
			[
				[10, 52, 18],
				[-12, 40, 13],
				[-30, 24, 7],
			],
			34,
		],
		[
			[28, 34],
			[
				[22, 48, 16],
				[8, 34, 11],
				[-4, 27, 6],
			],
			24,
		],
		[
			[22, -10],
			[
				[-18, 50, 18],
				[-38, 36, 12],
				[-52, 22, 7],
			],
			26,
		],
		[
			[32, 42],
			[
				[40, 40, 13],
				[46, 28, 9],
				[50, 14, 6],
			],
			20,
		],
		[
			[34, -44],
			[
				[-48, 34, 12],
				[-56, 20, 9],
				[-60, 6, 7],
			],
			18,
		],
	] as Bang[],
	curtain: [
		[
			[20, 70],
			[
				[8, 52, 14],
				[30, 40, 19],
				[52, 18, 15],
				[62, -8, 12],
			],
			30,
		],
		[
			[20, -70],
			[
				[-8, 52, 14],
				[-30, 40, 19],
				[-52, 18, 15],
				[-62, -8, 12],
			],
			30,
		],
		[
			[30, 40],
			[
				[14, 44, 11],
				[34, 30, 14],
				[48, 8, 11],
				[52, -6, 9],
			],
			22,
		],
		[
			[30, -40],
			[
				[-14, 44, 11],
				[-34, 30, 14],
				[-48, 8, 11],
				[-52, -6, 9],
			],
			22,
		],
		[
			[28, 60],
			[
				[30, 52, 16],
				[58, 30, 14],
				[68, -4, 12],
				[66, -36, 12],
			],
			24,
		],
		[
			[28, -60],
			[
				[-30, 52, 16],
				[-58, 30, 14],
				[-68, -4, 12],
				[-66, -36, 12],
			],
			24,
		],
	] as Bang[],
	up: [
		[
			[62, -30],
			[
				[-30, 48, 7],
				[-18, 66, 22],
				[8, 78, 22],
			],
			40,
		],
		[
			[60, -6],
			[
				[-4, 50, 10],
				[14, 70, 28],
				[40, 74, 16],
			],
			46,
		],
		[
			[60, 18],
			[
				[22, 48, 10],
				[38, 64, 22],
				[58, 58, 8],
			],
			40,
		],
		[
			[68, -44],
			[
				[-46, 34, 6],
				[-52, 52, 14],
				[-48, 70, 10],
			],
			26,
		],
		[
			[68, 40],
			[
				[46, 34, 5],
				[58, 44, 10],
				[66, 38, 6],
			],
			24,
		],
	] as Bang[],
};
export type Fringe = keyof typeof fringes;

export function fringe(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	kind: Fringe,
	top: number,
	next: () => number,
) {
	const flip = how.part < 0 ? -1 : 1;
	const fuller = 1 + 0.2 * how.full;
	fringes[kind].forEach(([[down, round], places, wide], i) => {
		const root: P = skull.at(
			dirOf(down, round * flip),
			kind === "up" ? 0.001 : top * 0.8,
		);
		const along = places.map(([x, y, off], k) => {
			// The farther along, the more the fringe's length tells.
			const lower = how.fringe * 20 * ((k + 1) / places.length) ** 2;
			const jitter = k === places.length - 1 ? (next() - 0.5) * 5 : 0;
			return skull.front(
				((x + jitter) * flip) / 1000,
				skull.brow + (y - lower + jitter) / 1000,
				// Hair that stands up stands as high as the top of it does.
				(off * fuller + (kind === "up" ? top * 1000 - 10 : 0)) / 1000,
			);
		});
		solids.lock(through(skull, [root, ...along], 13), {
			wide: (wide * fuller) / 1000,
			thick: kind === "up" ? 0.015 : 0.008,
			root: kind === "up" ? 1 : 0.6,
			strip: i,
			line: 0.55,
		});
	});
}

/** Locks before the ears, falling to a height. */
export function sideLocks(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	to: number,
	cut: Cut,
	next: () => number,
) {
	const hem = to - how.long * 0.06;
	const half = skull.ear.x;
	for (const s of [1, -1]) {
		for (let k = 0; k < 2; k++) {
			const root = skull.at(dirOf(34 + 8 * k, s * (38 + 26 * k)), 0.016);
			const upper = skull.front(
				s * (0.072 + 0.006 * k),
				skull.brow + 0.012,
				0.013,
			);
			const cheek = skull.front(
				s * (half - 0.016 + 0.006 * k),
				skull.eye - 0.018,
				0.012,
			);
			const end = hem - k * 0.02 + (next() - 0.5) * 0.02;
			const places = [root, upper, cheek];
			if (end < skull.nose) {
				const low = skull.nose - (skull.nose - end) * 0.55;
				const z = skull.c[2] + 0.045 - 0.022 * k;
				places.push(
					skull.clear([s * (half - 0.004 + 0.006 * k), low, z], true, 0.014),
					skull.clear(
						[s * (half - 0.022 + 0.012 * k), end, z + 0.012],
						true,
						0.014,
					),
				);
			}
			const path = through(skull, places, 18);
			solids.lock(
				cut.wave
					? waved(skull, path, cut.wave[0] / 1400, cut.wave[1] / 1000, k + s)
					: path,
				{
					wide: (0.03 - 0.004 * k) * (1 + 0.2 * how.full),
					thick: 0.009,
					strip: k + 2,
					line: 0.5,
				},
			);
		}
	}
}

/** Big locks from the hairline that rise and go over to one side and back. */
export function quiffed(solids: Solids, skull: Skull, how: Hairdo) {
	const flip = how.part < 0 ? -1 : 1;
	const tall = 1 + 0.35 * how.full + 0.25 * how.long;
	// Down from the top, round, and millimetres off the skin.
	const stops: [number, number, number][] = [
		[60, 0, 4],
		[47, 8, 30],
		[28, 30, 34],
		[30, 80, 20],
		[52, 116, 8],
	];
	for (let k = 0; k < 6; k++) {
		const from = -46 + k * 17;
		const places = stops.map(([down, round, off], i) => {
			// Those nearer the side it goes to start later and reach less far.
			const d = dirOf(
				down + (i ? k * 1.6 : 0),
				(from + round * (1 - k / 11)) * flip,
			);
			return skull.at(d, (off * tall * (1 - 0.06 * k)) / 1000);
		});
		solids.lock(through(skull, places, 16), {
			wide: 0.034,
			thick: 0.014,
			root: 0.8,
			full: 2.4,
			strip: k,
			line: 0.45,
		});
	}
}
