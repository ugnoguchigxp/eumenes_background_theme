import { counted } from "../limits";
import { noise2, random } from "../value-noise";
import { add, across, cross, scale, sub, unit, type V } from "../vector";
import { corner, tube, type Of, type Works } from "./pieces";

/**
 * A big tree's trunk with its roots: `radius` at a man's height, running out into `roots` buttresses at its
 * foot and narrowing up to `high`.
 */
export function trunk(
	out: Works,
	foot: V,
	asked: {
		radius: number;
		high: number;
		roots: number;
		lean?: V;
	},
	of: Of,
) {
	const { radius, high, roots, lean = [0, 0, 0] } = asked;
	const { seed = 0 } = of;
	const rows = 22;
	const sides = 44;
	const first = out.position.length / 3;
	const at = (t: number, a: number): V => {
		const h = high * t ** 1.5 - 0.6;
		const up = Math.max(0, h) / radius;
		const flare = 1.35 * Math.exp(-up * 1.7);
		const ridge =
			(0.5 + 0.5 * Math.cos(a * roots + 1.3 * Math.sin(a * 2 + seed))) ** 1.6;
		const furrow =
			0.1 *
			(noise2(Math.cos(a) * 4 + 7, Math.sin(a) * 4 + h * 0.16 + seed, 3) - 0.5);
		const r =
			radius *
			(1 - 0.42 * t) *
			(1 +
				furrow +
				flare * ridge +
				0.13 * (ridge - 0.5) * Math.exp(-up * 0.35));
		return [
			foot[0] + Math.cos(a) * r + lean[0] * t * t,
			foot[1] + h,
			foot[2] + Math.sin(a) * r + lean[2] * t * t,
		];
	};
	for (let j = 0; j <= rows; j++)
		for (let k = 0; k <= sides; k++) {
			const t = j / rows;
			const a = ((k % sides) / sides) * Math.PI * 2;
			const d = 0.01;
			const n = unit(
				cross(
					sub(at(Math.min(1, t + d), a), at(Math.max(0, t - d), a)),
					sub(at(t, a + 0.05), at(t, a - 0.05)),
				),
			);
			const p = at(t, a);
			corner(
				out,
				p,
				n,
				of,
				[p[1] - foot[1], a * radius],
				0.55 + 0.45 * Math.min(1, t * 5),
			);
			if (!j || k === sides) continue;
			const v = first + j * (sides + 1) + k;
			const u = v - sides - 1;
			out.index.push(u, v, u + 1, u + 1, v, v + 1);
		}
}

/**
 * What is left standing of a dead tree: its trunk and, forking again and again, its bare limbs. `spread`: how
 * far its limbs lean out, 0 to 1; `forks`: how many times they part.
 */
export function deadTree(
	out: Works,
	foot: V,
	asked: {
		high: number;
		radius: number;
		spread: number;
		forks: number;
		lean?: V;
	},
	of: Of,
) {
	const { high, radius, spread, forks, lean = [0, 0, 0] } = asked;
	// (Each time there are some four times as many limbs.)
	counted("forks", forks, 0, 6);
	const r = random((of.seed ?? 0) * 31 + 7);
	const grow = (from: V, d: V, long: number, thick: number, left: number) => {
		const line: (readonly [V, number])[] = [[from, thick]];
		let [p, way] = [from, d];
		const parts = left === forks ? 6 : 4;
		for (let i = 1; i <= parts; i++) {
			const bend: V = [r() - 0.5, (r() - 0.35) * 0.7, r() - 0.5];
			way = unit(add(way, bend, left === forks ? 0.16 : 0.42));
			p = add(p, way, long / parts);
			line.push([p, thick * (1 - (left ? 0.42 : 0.85) * (i / parts))]);
			// A limb now and then from its side.
			if (left && i > parts * 0.4 && r() < 0.55) {
				const [u, w] = across(way);
				const a = r() * Math.PI * 2;
				const out1 = add(scale(u, Math.cos(a)), w, Math.sin(a));
				grow(
					p,
					unit(add(way, out1, 0.7 + spread)),
					long * (0.4 + 0.25 * r()),
					thick * 0.42,
					left - 1,
				);
			}
		}
		tube(out, line, {
			...of,
			sides: Math.max(4, 9 - 2 * (forks - left)),
			lump: 0.16,
		});
		if (!left) return;
		const [u, w] = across(way);
		const a = r() * Math.PI * 2;
		for (const side of [0, Math.PI * (0.8 + 0.4 * r())]) {
			const out1 = add(scale(u, Math.cos(a + side)), w, Math.sin(a + side));
			grow(
				p,
				unit(add(way, out1, 0.35 + 0.6 * spread)),
				long * (0.55 + 0.2 * r()),
				thick * 0.5,
				left - 1,
			);
		}
	};
	grow(
		add(foot, [0, 1, 0], -0.4),
		unit(add([0, 1, 0], lean, 1)),
		high * 0.5,
		radius,
		forks,
	);
}
