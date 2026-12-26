/**
 * Hair as one sheet: locks lie side by side all round the head, and where two meet they have the same corners.
 * Nothing can be seen between them until they part near their ends, each to its own point.
 */
import {
	add,
	cross,
	dot,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { fallen, outward, type Solids } from "./hair-mesh";
import { alike } from "./piece";

export interface Lock {
	/** The middle of the lock from its root to its point; all of a sheet have as many places. */
	way: P[];
	/** How broad it is where it has left its neighbours, in metres. */
	wide: number;
	/** How far its middle stands out over where it meets the next. */
	thick: number;
	/** The part of its length after which it narrows to its point. */
	ends: number;
	/** How round its end is: 1 draws it in evenly to a fine point, more keeps it broad for longer. */
	blunt?: number;
	/** The part after which it leaves the next one, if neither ends before that. */
	free: number;
}

/** Across a lock, from one side to the other: how far to its middle and how high. */
const across = [0, 0.45, 1] as const;

/** `round` closes the sheet: its last lock lies beside its first. */
export function loft(
	solids: Solids,
	skull: Skull,
	locks: Lock[],
	round = true,
	/** Blend locks into one mass and run the texture along them, even when horizontal. */
	combed = 0,
) {
	const many = locks.length;
	const rows = locks[0]!.way.length;
	const last = rows - 1;
	/** Until which row a lock and the next one touch, and where. */
	const seams = locks.map((a, i) => {
		const b = locks[(i + 1) % many]!;
		let till = -1;
		const at: P[] = [];
		if (!round && i === many - 1) return { till, at };
		const end = Math.floor(last * Math.min(a.ends, b.ends, a.free));
		for (let j = 0; j <= end; j++) {
			const [p, q] = [a.way[j]!, b.way[j]!];
			const middle = add(p, sub(q, p), a.wide / (a.wide + b.wide));
			const deep =
				Math.min(a.thick, b.thick) *
				smooth(0, 0.3, j / last) *
				0.9 *
				(1 - combed);
			at.push(add(middle, outward(skull, middle), -deep));
			till = j;
		}
		return { till, at };
	});
	const points: P[] = [];
	const uvs: number[] = [];
	const lines: number[] = [];
	const faces: number[] = [];
	locks.forEach((own, i) => {
		const before = seams[(i + many - 1) % many]!;
		const after = seams[i]!;
		const aside = (j: number) => {
			const along = unit(
				sub(own.way[Math.min(last, j + 1)]!, own.way[Math.max(0, j - 1)]!),
			);
			return unit(cross(outward(skull, own.way[j]!), along));
		};
		/** The edge toward a neighbour: shared as far as they touch, then drawn in to the point. */
		const edge = (seam: typeof before, j: number, way: 1 | -1): P => {
			if (j <= seam.till) return seam.at[j]!;
			const from = Math.max(0, seam.till);
			const s = (j - from) / (last - from);
			const p = own.way[j]!;
			const start =
				seam.till >= 0
					? Math.min(
							own.wide * 0.62,
							Math.abs(dot(sub(seam.at[from]!, own.way[from]!), aside(from))),
						)
					: own.wide * 0.2;
			// Alone it is as broad as it may be, however narrow it was before.
			const broad = mix(start, own.wide / 2, smooth(0, 0.35, s));
			const t = j / last;
			const narrow =
				t < own.ends
					? 1
					: 1 - ((t - own.ends) / (1 - own.ends)) ** (own.blunt ?? 1.7);
			const out = outward(skull, p);
			return add(
				add(p, aside(j), way * broad * narrow),
				out,
				-own.thick * 0.7 * narrow,
			);
		};
		const base = points.length;
		const width = across.length * 2 - 1;
		for (let j = 0; j < rows; j++) {
			const middle = own.way[j]!;
			const [a, b] = [edge(before, j, -1), edge(after, j, 1)];
			const t = j / last;
			const line = smooth(0.1, 0.5, t);
			for (let k = 0; k < width; k++) {
				const left = k < across.length;
				const s = across[left ? k : width - 1 - k]!;
				const side = left ? a : b;
				// Round like a lens: it rises soon, and is level in the middle.
				const rise = mix(1 - (1 - s) ** 2.6, s, combed);
				const flat = add(side, sub(middle, side), s);
				const up = dot(sub(middle, side), outward(skull, middle));
				points.push(
					add(flat, outward(skull, middle), (rise - s) * Math.max(0, up)),
				);
				const x = (i + (left ? s / 2 : 1 - s / 2)) / many;
				uvs.push(
					0.265 + 0.73 * x,
					mix(fallen(skull, middle), t * 0.82, combed),
				);
				lines.push(line);
			}
			// The side turned to the head.
			const inner = add(middle, outward(skull, middle), -own.thick * 1.5);
			points.push(j === last ? middle : inner);
			uvs.push(0.253, fallen(skull, middle));
			lines.push(line);
		}
		const ring = width + 1;
		// Closed at its root: over the crown one would look into it.
		for (let k = 1; k < ring - 1; k++) faces.push(base, base + k, base + k + 1);
		for (let j = 0; j < last; j++)
			for (let k = 0; k < ring; k++) {
				const row = base + j * ring;
				let p = row + k;
				const q = row + ((k + 1) % ring);
				// Joined locks share one underside. Folding each side back into the
				// seam here would turn its normal inward and draw a dark stripe.
				if (combed && k === width && j < before.till) continue;
				if (combed && k === width - 1 && j < after.till) {
					const next = (i + 1) % many;
					p = (next * rows + j) * ring + width;
					if (!j) faces.push(p, q, row + k);
					if (j + 1 === after.till)
						faces.push(q + ring, p + ring, row + k + ring);
				}
				faces.push(p, p + ring, q, q, p + ring, q + ring);
			}
	});
	// Touching locks of combed hair share the same light at their edges.
	const same = combed ? alike(Float32Array.from(points.flat())) : undefined;
	solids.plain(points, faces, uvs, lines, mix(0.5, 0.98, combed), same);
}
