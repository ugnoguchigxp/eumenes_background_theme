/** What one goes through and to in a station's house: the gates, the window where tickets are sold, and the machines beside it. */
import {
	board,
	type Built,
	type Frame,
	type Of,
	quad,
	type Rgb,
	within,
} from "../house/pieces";
import { randomOf } from "../random";
import type { Look } from "./house-walls";
import type { Made } from "./roofs";
import { lineOf } from "./signs";
import type { Era, Land } from "./values";

/** What stands across the gate: desks of wood, booths of steel, or machines. The frame's place is on the floor in the middle of the way; one goes through along z. */
/** How gates stand side by side in so much room: how large each of them is, where they are, and the middle of a way between two that stands open. */
export function gatesOf(room: number, seen: Era) {
	const [wide, long, high] =
		seen === "now"
			? [0.22, 1.7, 1.02]
			: seen === "1980"
				? [0.66, 1.2, 1.02]
				: [0.7, 0.95, 1.06];
	// (The first way is a wide one, for wheels and for luggage.)
	const [least, first] = [0.72, 0.92];
	const many = Math.max(1, Math.floor((room - first) / (wide! + least)));
	const each = (room - first - many * wide!) / Math.max(1, many - 0.001);
	const at = Array.from(
		{ length: many },
		(_, k) => -room / 2 + first + k * (wide! + each),
	);
	const ways = at.slice(0, -1).map((x) => x + wide! + each / 2);
	const open = ways.length
		? ways.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))
		: -room / 2 + first / 2;
	return { wide: wide!, long: long!, high: high!, at, open };
}
export function gates(
	out: Built,
	f: Frame,
	room: number,
	land: Land,
	seen: Era,
	seed: number,
) {
	const steel: Of = { stuff: "iron", tint: [0.57, 0.58, 0.58], seed: 176 };
	const wood: Of = { stuff: "planks", tint: [0.43, 0.35, 0.27], seed: 177 };
	const auto = seen === "now";
	const { wide, long, high, at, open } = gatesOf(room, seen);
	for (const [k, x] of at.entries()) {
		const [a, b] = [x, x + wide];
		if (auto) {
			board(out, f, [a, 0, -long / 2], [b, high, long / 2], steel, {
				but: "d",
			});
			board(
				out,
				f,
				[a - 0.012, high - 0.05, -long / 2 - 0.012],
				[b + 0.012, high + 0.03, long / 2 + 0.012],
				{ stuff: "lettered", tint: lineOf(seed), seed: 224 },
				{ but: "" },
			);
			for (const s of [-1, 1]) {
				const own = within(
					f,
					[(a + b) / 2, 0, (s * long) / 2],
					s > 0 ? 0 : Math.PI,
				);
				quad(
					out,
					own,
					[
						[-0.07, 0.66, 0.006],
						[0.07, 0.66, 0.006],
						[0.07, 0.8, 0.006],
						[-0.07, 0.8, 0.006],
					],
					{
						stuff: "lettered",
						tint:
							(k + (s > 0 ? 1 : 0)) % 2
								? [0.36, 0.55, 0.44]
								: [0.58, 0.34, 0.31],
						seed: 224,
					},
					{ from: [0, 60] },
				);
			}
			if (land === "west")
				for (const s of [-1, 1]) {
					// (One way stands open.)
					const beside = s < 0 ? a - 0.3 : b + 0.3;
					if (Math.abs(beside - open) < 0.4) continue;
					board(
						out,
						f,
						[s < 0 ? a - 0.3 : b, 0.35, -0.012],
						[s < 0 ? a : b + 0.3, high - 0.08, 0.012],
						{ stuff: "paint", tint: [0.55, 0.3, 0.29], seed: 178 },
					);
				}
			continue;
		}
		// A box that whoever looks at the tickets stands in: open above and to one side.
		const of = seen === "1980" ? steel : wood;
		const t = 0.05;
		board(out, f, [a, 0, long / 2 - t], [b, high, long / 2], of, {
			but: "d",
			laid: true,
		});
		board(out, f, [a, 0, -long / 2 + 0.3], [a + t, high, long / 2 - t], of, {
			but: "df",
			laid: true,
		});
		board(out, f, [b - t, 0, -long / 2 + 0.3], [b, high, long / 2 - t], of, {
			but: "df",
			laid: true,
		});
		board(
			out,
			f,
			[a - 0.04, high, long / 2 - 0.26],
			[b + 0.04, high + 0.04, long / 2 + 0.05],
			{ ...of, stuff: seen === "1980" ? "iron" : "timber" },
		);
		for (const e of [a, b])
			board(
				out,
				f,
				[e - 0.045, high, -long / 2 + 0.28],
				[e + 0.045, high + 0.035, long / 2 - 0.262],
				{ ...of, stuff: seen === "1980" ? "iron" : "timber" },
			);
	}
}
/** Where tickets are sold: a window in the office's wall with a desk before it, and later machines beside it. The frame looks out of the wall, x along it. */
export function tickets(
	made: Made,
	f: Frame,
	long: number,
	look: Look,
	seen: Era,
	seed: number,
) {
	const { shape } = made;
	const next = randomOf(83, seed);
	const at = long * 0.27;
	board(shape, f, [at - 0.75, 0.94, 0.002], [at + 0.75, 1, 0.3], {
		stuff: "timber",
		tint: [0.46, 0.37, 0.28],
		seed: 179,
	});
	const lit = seen === "1980" || seen === "now";
	const sign = (
		x: number,
		y: number,
		w: number,
		h: number,
		rows: number,
		tint: Rgb,
		many: number,
	) => {
		const hand =
			seen === "1900" ? 0 : seen === "1950" ? 1 : seen === "1980" ? 2 : 3;
		const of = (k: number, own = tint): Of => ({
			stuff: "lettered",
			tint: own,
			seed: (hand + (lit ? 4 : 0)) * 32 + ((seed + k * 5) % 31),
		});
		board(
			shape,
			f,
			[x - w / 2 - 0.03, y - h / 2 - 0.03, 0.002],
			[x + w / 2 + 0.03, y + h / 2 + 0.03, 0.05],
			look.frame,
			{ but: "b" },
		);
		const flat = (
			x0: number,
			x1: number,
			y0: number,
			y1: number,
			z: number,
			own: Of,
			up?: number,
		) => {
			const first = shape.grain.length;
			quad(
				shape,
				f,
				[
					[x0, y0, z],
					[x1, y0, z],
					[x1, y1, z],
					[x0, y1, z],
				],
				own,
				{ from: [0, up ? 0 : 60] },
			);
			if (up)
				for (let i = first; i < shape.grain.length; i++) shape.grain[i]! /= up;
		};
		flat(x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.055, of(0));
		const high = (h / rows) * 0.52;
		for (let r = 0; r < rows; r++) {
			const mid = y + h / 2 - ((r + 0.5) * h) / rows;
			let from = x - w / 2 + 0.08;
			for (let k = 0; k < many; k++) {
				const marks = Math.min(
					2 + Math.floor(next() * 3),
					Math.floor((w - 0.1) / many / high - 0.3),
				);
				const to = Math.min(x + w / 2 - 0.04, from + marks * high);
				if (to - from > high)
					flat(
						from,
						from + Math.floor((to - from) / high + 1e-6) * high,
						mid - high / 2,
						mid + high / 2,
						0.064,
						of(r * many + k),
						high,
					);
				from += (w - 0.1) / many;
			}
		}
	};
	const pale: Rgb = [0.7, 0.695, 0.66];
	// What it costs to go where, and when the trains go.
	const top = look.window.y + look.window.high > 2.9 ? 2.62 : 2.5;
	sign(
		long * 0.5,
		top,
		Math.min(3.4, long * 0.62),
		0.62,
		3,
		seen === "1980" ? [0.3, 0.4, 0.48] : pale,
		6,
	);
	if (long > 4.6) sign(long * 0.86, 1.5, 0.95, 0.95, 6, pale, 3);
	if (!lit) return;
	const some = Math.max(1, Math.min(3, Math.floor((long * 0.3) / 0.8)));
	for (let k = 0; k < some; k++) {
		const x = long * 0.48 + k * 0.8 + 0.1;
		const body: Of = {
			stuff: "paint",
			tint: seen === "now" ? [0.6, 0.61, 0.61] : [0.52, 0.55, 0.53],
			seed: 180,
		};
		board(shape, f, [x - 0.36, 0, 0.002], [x + 0.36, 1.86, 0.16], body, {
			but: "bd",
		});
		const flat = (x0: number, x1: number, y0: number, y1: number, tint: Rgb) =>
			quad(
				shape,
				f,
				[
					[x + x0, y0, 0.166],
					[x + x1, y0, 0.166],
					[x + x1, y1, 0.166],
					[x + x0, y1, 0.166],
				],
				{ stuff: "lettered", tint, seed: 224 },
				{ from: [0, 60] },
			);
		flat(
			-0.28,
			0.12,
			1.18,
			1.52,
			seen === "now" ? [0.5, 0.58, 0.62] : [0.45, 0.42, 0.33],
		);
		flat(0.17, 0.3, 1.2, 1.5, [0.22, 0.22, 0.22]);
		flat(-0.28, 0.3, 0.84, 0.94, [0.16, 0.16, 0.16]);
		flat(-0.33, 0.33, 1.68, 1.8, lineOf(seed));
	}
}
