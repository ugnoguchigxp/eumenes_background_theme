/** What goes round solid letters: broader ones behind them, a frame before them, a line in them, or a row of beads on them. */
import {
	bent,
	bordered,
	type Drawn,
	type Flat,
	pieced,
	raised,
	type Row,
	type Solid,
	spun,
} from "../../algorithms/solid";

export const trimNames = [
	"none",
	"band",
	"bands",
	"rim",
	"inline",
	"studs",
] as const;
export type TrimName = (typeof trimNames)[number];

/** All of these are parts of how high a capital letter is. How broad a band is, and how far a rim goes out over the sides. */
const BAND = 0.075;
const LIP = 0.012;
/** How broad a rim is and how far it stands out; the same of a line, for how broad the strokes of the letters are. */
const RIM = [0.045, 0.05] as const;
const LINE = [0.14, 0.03] as const;
/** How large a bead is, and how far they are from one another, 1 being its breadth. */
const BEAD = 0.045;
const NEXT = 1.35;
/** There are so many of them at the most. */
const MANY = 500;

const lengthOf = (ring: readonly Flat[]) =>
	ring.reduce((sum, [a, b], i) => {
		const [c, d] = ring[(i + 1) % ring.length]!;
		return sum + Math.hypot(c - a, d - b);
	}, 0);
const areaOf = (ring: readonly Flat[]) =>
	Math.abs(
		ring.reduce((sum, [a, b], i) => {
			const [c, d] = ring[(i + 1) % ring.length]!;
			return sum + a * d - c * b;
		}, 0) / 2,
	);
/** How broad the strokes of letters are, more or less. */
const strokeOf = (drawings: readonly Drawn[]) =>
	(2 *
		drawings
			.flatMap((rings) => rings.map((ring, i) => (i ? -1 : 1) * areaOf(ring)))
			.reduce((a, b) => a + b, 0)) /
	drawings.flat().reduce((sum, ring) => sum + lengthOf(ring), 0);

/** Places in even steps along rings, none of them near one that is there already: two lines side by side have one row. */
function stepsAlong(rings: readonly (readonly Flat[])[], step: number) {
	const out: Flat[] = [];
	for (const ring of rings) {
		const long = lengthOf(ring);
		const own = long / Math.max(1, Math.round(long / step));
		let left = own / 2;
		for (const [i, [a, b]] of ring.entries()) {
			const [c, d] = ring[(i + 1) % ring.length]!;
			const side = Math.hypot(c - a, d - b);
			for (; left < side; left += own) {
				const t = left / side;
				const [x, y] = [a + (c - a) * t, b + (d - b) * t];
				if (out.every(([e, f]) => Math.hypot(e - x, f - y) > 0.75 * step))
					out.push([x, y]);
			}
			left -= side;
		}
	}
	return out;
}

/** Half a bead, or as flat as `high` has it, that looks along z from a place on. */
function bead(out: Solid, [x, y]: Flat, z: number, wide: number, high: number) {
	const first = out.position.length / 3;
	const rows = [0, 0.5, 1].map((t): Row => {
		const [c, s] = [
			t < 1 ? Math.cos((t * Math.PI) / 2) : 0,
			Math.sin((t * Math.PI) / 2),
		];
		const long = Math.hypot(c / wide, s / high);
		return [wide * c, high * s, c / wide / long, s / high / long];
	});
	spun(out, rows, 10);
	bent(out, ([a, b, c]) => [x + a, y - c, z + b], first);
}

type Asked = {
	trim: TrimName;
	/** How broad it is, 1 being usual. */
	much: number;
	/** How deep all of it is. */
	depth: number;
};
export type Trim = {
	/** All that is as far out as it goes, and what holds it all: that has its middle so far back. */
	whole: Drawn[];
	holds: Drawn[];
	back: number;
	/** The letters themselves go from here to there along z, and lie on something; no more than so much is taken off their edges. */
	from: number;
	to: number;
	lies: boolean;
	most: number;
	/** Puts it in a box, or what of it is of the same stuff as the letters: `bevel` is what was taken off their edges. */
	put: (
		out: Solid,
		own: Solid,
		how: { bevel: number; cut: boolean; lies: boolean },
	) => void;
};
/** What goes round letters, all in parts of how high a capital is: from -depth / 2 to depth / 2, as letters without it are. */
export function trimmed(letters: Drawn[], { trim, much, depth }: Asked): Trim {
	const half = depth / 2;
	const plain: Trim = {
		whole: letters,
		holds: letters,
		back: 0,
		from: -half,
		to: half,
		lies: false,
		most: Infinity,
		put: () => {},
	};
	if (trim === "none") return plain;
	if (trim === "band" || trim === "bands") {
		const near = bordered(letters, BAND * much);
		const far = trim === "bands" ? bordered(near, BAND * much) : near;
		const [low, high] = trim === "bands" ? [0.35, 0.65] : [0.5, 0.5];
		const plate = (
			out: Solid,
			drawings: readonly Drawn[],
			[from, to]: readonly [number, number],
			{ bevel, cut, flush }: { bevel: number; cut: boolean; flush: boolean },
		) => {
			for (const drawing of drawings)
				raised(out, drawing, [from * depth - half, to * depth - half], {
					bevel: Math.min(bevel, 0.35 * (to - from) * depth, 0.04),
					edges: { cut },
					flush,
				});
		};
		return {
			...plain,
			whole: far,
			holds: far,
			back: (low / 2) * depth - half,
			from: (high - 0.25) * depth - half,
			lies: true,
			put(out, own, { lies, ...how }) {
				if (trim === "bands") {
					plate(own, far, [0, low], { ...how, flush: lies });
					plate(out, near, [low - 0.2, high], { ...how, flush: true });
				} else plate(out, near, [0, high], { ...how, flush: lies });
			},
		};
	}

	const stroke = strokeOf(letters);
	if (trim === "rim") {
		const wide = Math.min(RIM[0] * much, 0.3 * stroke);
		const up = Math.min(RIM[1], 0.3 * depth);
		const whole = bordered(letters, LIP);
		const ring = pieced([whole, bordered(letters, -wide)].flat(2));
		return {
			...plain,
			whole,
			to: half - up,
			put(out, _, { bevel, cut }) {
				const from = Math.max(half - up - bevel - 0.03, 0.05 * depth - half);
				for (const drawing of ring)
					raised(out, drawing, [from, half], {
						bevel: Math.min(bevel, 0.25 * wide, 0.3 * (half - from)),
						edges: { cut },
					});
			},
		};
	}
	if (trim === "inline") {
		const [far, wide] = [0.24, Math.min(LINE[0] * much, 0.22)].map(
			(v) => v * stroke,
		) as [number, number];
		const up = Math.min(LINE[1], 0.2 * depth);
		const line = pieced(
			[bordered(letters, -far), bordered(letters, -far - wide)].flat(2),
		);
		return {
			...plain,
			to: half - up,
			most: 0.2 * stroke,
			put(out, _, { bevel, cut }) {
				for (const drawing of line)
					raised(out, drawing, [half - 2 * up, half], {
						bevel: Math.min(bevel, 0.25 * wide, 0.5 * up),
						edges: { cut },
						flush: true,
					});
			},
		};
	}
	const wide = Math.min(BEAD * much, 0.34 * stroke);
	const up = Math.min(0.7 * wide, 0.3 * depth);
	const rings = bordered(letters, -0.4 * stroke).flat();
	const long = rings.reduce((sum, ring) => sum + lengthOf(ring), 0);
	const places = stepsAlong(rings, Math.max(2 * NEXT * wide, long / MANY));
	return {
		...plain,
		to: half - up,
		most: 0.25 * stroke,
		put(out) {
			for (const place of places)
				bead(out, place, half - 1.2 * up, wide, 1.2 * up);
		},
	};
}
