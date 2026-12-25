import {
	block,
	boxed,
	cornered,
	meshOf,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

export const clock = thing({
	means: "A clock on a post, as it stands in a square or before a station",
	values: {
		high: { means: "how high all of it is", usual: 3.8, least: 2.6, most: 5.5 },
		face: {
			means: "how wide its face is",
			usual: 0.62,
			least: 0.4,
			most: 0.95,
		},
		hour: {
			means: "what time it shows, in hours from 0 to 12",
			usual: 10.15,
			least: 0,
			most: 12,
		},
	},
	make({ high, face, hour }) {
		const [iron, dial, marks] = [solid(), solid(), solid()];
		const t = 0.05 + 0.012 * high;
		const box = face * 1.16;
		const low = high - box - 0.16;
		spun(
			iron,
			rounds([
				[0, 0],
				[t * 3, 0],
				[t * 3, 0.12, 0.012],
				[t * 2, 0.2],
				[t * 1.7, 0.7, 0.02],
				[t * 1.2, 0.78],
				[t * 0.8, low - 0.14],
				[t * 1.5, low - 0.08, 0.02],
				[t * 1.7, low + 0.01],
				[0, low + 0.011],
			]),
			16,
		);
		boxed(
			iron,
			cornered(box, box, 0.03),
			rounds([
				[0, low],
				[0, low + box],
				[0.04, low + box + 0.01, 0.006],
				[0.04, low + box + 0.04, 0.006],
				[-box * 0.4, high - 0.04],
				[-box * 0.46, high],
			]),
		);
		const middle = low + box / 2;
		const half = face / 2;
		/** Puts what stands before the front there, turned to each of the four sides. */
		const round = (list: ReturnType<typeof solid>, first: number) => {
			const own = {
				position: list.position.slice(first),
				normal: list.normal.slice(first),
				index: list.index.filter((i) => i >= first / 3),
			};
			for (let k = 1; k < 4; k++) {
				const [c, s] = [
					Math.round(Math.cos((k * Math.PI) / 2)),
					Math.round(Math.sin((k * Math.PI) / 2)),
				];
				const at = list.position.length / 3 - first / 3;
				for (const name of ["position", "normal"] as const)
					for (let i = 0; i < own[name].length; i += 3)
						list[name].push(
							c * own[name][i]! + s * own[name][i + 2]!,
							own[name][i + 1]!,
							c * own[name][i + 2]! - s * own[name][i]!,
						);
				list.index.push(...own.index.map((i) => i + at));
			}
		};
		// Its face lies on the box: a disc whose edge is round.
		spun(
			dial,
			rounds([
				[half, 0],
				[half, 0.012, 0.004],
				[half * 0.94, 0.016],
				[0, 0.016],
			]),
			32,
		);
		for (const list of [dial.position, dial.normal])
			for (let i = 0; i < list.length; i += 3) {
				const [x, y, z] = [list[i]!, list[i + 1]!, list[i + 2]!];
				const place = list === dial.position;
				list[i] = x;
				list[i + 1] = (place ? middle : 0) - z;
				list[i + 2] = (place ? box / 2 : 0) + y;
			}
		round(dial, 0);
		/** A stroke from so far out to so far, that way round from the top. */
		const stroke = (
			turn: number,
			from: number,
			to: number,
			wide: number,
			over: number,
		) => {
			const first = marks.position.length;
			block(marks, [-wide / 2, from, 0], [wide / 2, to, 0.004], 0.001);
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			for (const list of [marks.position, marks.normal])
				for (let i = first; i < list.length; i += 3) {
					const place = list === marks.position;
					const [x, y] = [list[i]!, list[i + 1]!];
					list[i] = c * x + s * y;
					list[i + 1] = (place ? middle : 0) + c * y - s * x;
					if (place) list[i + 2] = list[i + 2]! + box / 2 + 0.0145 + over;
				}
		};
		for (let k = 0; k < 12; k++)
			stroke(
				(k / 12) * 2 * Math.PI,
				half * (k % 3 ? 0.78 : 0.7),
				half * 0.88,
				half * (k % 3 ? 0.035 : 0.07),
				0,
			);
		stroke(
			(hour / 12) * 2 * Math.PI,
			-half * 0.1,
			half * 0.5,
			half * 0.075,
			0.004,
		);
		stroke(
			(hour % 1) * 2 * Math.PI,
			-half * 0.12,
			half * 0.74,
			half * 0.045,
			0.008,
		);
		round(marks, 0);
		return {
			parts: [
				{ name: "post", stuff: "iron", shape: meshOf(iron) },
				{ name: "face", stuff: "dial", shape: meshOf(dial) },
				{ name: "marks", stuff: "black-steel", shape: meshOf(marks) },
			],
		};
	},
});
