/**
 * Shaping by hand, beyond what people's own differences give: a spot of the body is moved, sized or
 * turned, and what is around it follows less and less. Spots are named on the standing body, in
 * millimetres, for the person's left; the right does the same in the mirror.
 */
import type { Model } from "./model";

type Three = [number, number, number];
/** Whole within the first radii, nothing beyond the second; round, or its own along each axis. */
interface Spot {
	at: Three;
	whole: number | Three;
	none: number | Three;
	/** Not mirrored: a spot in the middle. */
	middle?: boolean;
	/** Only what is over (1) or under (-1) the spot, or outside (2) or inside (-2) it, gives way. */
	side?: 1 | -1 | 2 | -2;
	/** The eyeballs stay as they are. */
	lids?: boolean;
}
type Act =
	| { move: Three }
	/** Times as big along each axis for one step of the dial, about a point of the person's own. */
	| { size: number | Three; about: string | "eye" }
	/** Degrees about an axis through the eye's middle: lids turned so stay on the eyeball. */
	| { turn: "x" | "y" | "z"; by: number }
	/** The two sides go opposite ways. */
	| { skew: Three };
type Shaping = Spot & Act;

const eye: Three = [31, 1604, 113];
const eyes = { at: eye, whole: 17, none: 33 };
const lid = { at: eye, lids: true } as const;
const upper = {
	at: [31, 1608, 126] as Three,
	whole: [9, 2.2, 14] as Three,
	none: [21, 13, 30] as Three,
	lids: true,
};
const lower = {
	at: [31, 1597.5, 124] as Three,
	whole: [9, 2, 14] as Three,
	none: [20, 12, 30] as Three,
	lids: true,
};
const mouth: Three = [0, 1533, 140];

/** What one step of each dial does. Steps run from -1 to 1, and may go beyond. */
export const shapings = {
	// Drawn faces have all of their features lower on the head, and the ears with them.
	faceLow: [
		{
			at: [0, 1560, 130],
			whole: [54, 56, 52],
			none: [88, 104, 116],
			middle: true,
			move: [0, -10, 0],
		},
		{
			at: [86, 1575, 25],
			whole: [20, 40, 34],
			none: [40, 84, 74],
			move: [0, -7, 0],
		},
	],
	eyeUpper: [{ ...upper, turn: "x", by: -9 }],
	eyeLower: [{ ...lower, turn: "x", by: 7 }],
	eyeOuter: [
		{
			at: [44, 1602, 118],
			whole: 3,
			none: 16,
			lids: true,
			turn: "y",
			by: 9,
		},
	],
	eyeInner: [
		{
			at: [20.5, 1602, 122],
			whole: 2.5,
			none: 11,
			lids: true,
			turn: "y",
			by: -8,
		},
	],
	eyeTilt: [{ ...lid, whole: 15, none: 27, turn: "z", by: 9 }],
	eyeOuterLift: [
		{ at: [43, 1603, 119], whole: 4, none: 17, lids: true, turn: "z", by: 11 },
	],
	eyeHood: [
		{
			at: [42, 1609, 121],
			whole: 3,
			none: 13,
			lids: true,
			turn: "x",
			by: 9,
		},
	],
	// After the lids have turned on the ball; it grows little forward, or it would bulge.
	eyeSize: [
		{
			at: eye,
			whole: 16,
			none: [44, 64, 70],
			size: [0.17, 0.29, 0],
			about: "eye",
		},
		// The temple stays where it is.
		{ at: [57, 1612, 101], whole: 6, none: 25, move: [-2.4, 0, -1.4] },
	],
	eyeApart: [{ ...eyes, move: [4, 0, 0] }],
	eyeUp: [{ ...eyes, move: [0, 5, 0] }],
	eyeOut: [{ ...eyes, move: [0, 0, 2.6] }],
	noseSize: [
		{
			at: [0, 1572, 142],
			whole: [22, 16, 24],
			none: [40, 40, 50],
			middle: true,
			size: [0.18, 0.15, 0.13],
			about: "subnasale",
		},
	],
	noseTip: [
		{
			at: [0, 1569, 156],
			whole: 7,
			none: 19,
			middle: true,
			size: 0.28,
			about: "nosetip",
		},
	],
	noseTipHeight: [
		{
			at: [0, 1569, 158],
			whole: 7,
			none: 28,
			middle: true,
			move: [0, 5, 0],
		},
	],
	noseTipOut: [
		{ at: [0, 1569, 158], whole: 6, none: 30, middle: true, move: [0, 0, 6] },
	],
	noseHump: [
		{
			at: [0, 1589, 147],
			whole: [5, 4, 9],
			none: [13, 15, 26],
			middle: true,
			move: [0, 0, 4],
		},
	],
	noseRoot: [
		{
			at: [0, 1602, 138],
			whole: [7, 7, 10],
			none: [15, 21, 26],
			middle: true,
			move: [0, 0, 4.5],
		},
	],
	noseBridgeWidth: [
		{
			at: [0, 1590, 140],
			whole: [9, 12, 14],
			none: [30, 30, 34],
			middle: true,
			size: [0.3, 0, 0],
			about: "bridge",
		},
	],
	nostrils: [
		{
			at: [17, 1562, 137],
			whole: 7,
			none: [25, 22, 26],
			size: [0.24, 0.14, 0.16],
			about: "subnasale",
		},
	],
	nostrilHeight: [{ at: [18, 1562, 135], whole: 6, none: 17, move: [0, 4, 0] }],
	noseBend: [
		{
			at: [0, 1578, 150],
			whole: 9,
			none: 27,
			middle: true,
			move: [4, 0, 0],
		},
	],
	mouthSize: [
		{
			at: mouth,
			whole: [27, 11, 26],
			none: [46, 25, 46],
			middle: true,
			size: [0.22, 0.22, 0.08],
			about: "lip2",
		},
	],
	mouthWide: [
		{
			at: mouth,
			whole: [28, 11, 26],
			none: [47, 26, 46],
			middle: true,
			size: [0.2, 0, 0],
			about: "lip2",
		},
	],
	mouthUp: [
		{
			at: mouth,
			whole: [28, 12, 26],
			none: [46, 25, 46],
			middle: true,
			move: [0, 4.5, 0],
		},
	],
	mouthCorner: [{ at: [25, 1532, 132], whole: 3, none: 17, move: [0, 4.5, 0] }],
	mouthOut: [
		{
			at: mouth,
			whole: [22, 13, 26],
			none: [42, 28, 46],
			middle: true,
			move: [0, 0, 5],
		},
	],
	lipUpperFull: [
		{
			at: [0, 1537.5, 146],
			whole: [15, 3, 12],
			none: [31, 14, 28],
			middle: true,
			size: [0, 0.42, 0.06],
			about: "lip2",
		},
		{
			at: [0, 1538.5, 148],
			whole: [9, 2, 8],
			none: [26, 9, 20],
			middle: true,
			move: [0, 0, 0.9],
		},
	],
	lipLowerFull: [
		{
			at: [0, 1529.5, 146],
			whole: [14, 3.4, 12],
			none: [29, 15, 28],
			middle: true,
			size: [0, 0.42, 0.06],
			about: "lip3",
		},
		{
			at: [0, 1528, 147],
			whole: [9, 2, 8],
			none: [24, 9, 20],
			middle: true,
			move: [0, 0, 0.9],
		},
	],
	lipBow: [
		{ at: [5, 1541, 147], whole: 2, none: 7, move: [0, 1.8, 0.4] },
		{
			at: [0, 1541, 148],
			whole: 1.2,
			none: 4.5,
			middle: true,
			move: [0, -1.6, 0],
		},
	],
	jawWide: [
		{
			at: [64, 1530, 72],
			whole: [16, 14, 20],
			none: [44, 62, 74],
			move: [6.5, 0, 0],
		},
		// The bone between it and the chin goes along.
		{
			at: [42, 1500, 108],
			whole: [10, 10, 20],
			none: [34, 36, 52],
			move: [6, 1.5, 0],
		},
	],
	// From the cheeks down to a small chin, as faces are drawn.
	taper: [
		{
			at: [62, 1512, 80],
			whole: [16, 10, 26],
			none: [54, 48, 74],
			move: [-8, 0, 0],
		},
		{
			at: [32, 1494, 116],
			whole: [10, 8, 16],
			none: [36, 32, 46],
			move: [-5, 1, 0],
		},
	],
	jawCorner: [{ at: [64, 1525, 70], whole: 9, none: 32, move: [2.5, -8, 0] }],
	jawLong: [
		{
			at: [0, 1490, 112],
			whole: [46, 28, 60],
			none: [82, 66, 110],
			middle: true,
			move: [0, -9, 0],
		},
	],
	chinWide: [
		{
			at: [0, 1494, 130],
			whole: [20, 14, 26],
			none: [44, 34, 52],
			middle: true,
			size: [0.4, 0, 0],
			about: "pogonion",
		},
	],
	chinLong: [
		{
			at: [0, 1487, 124],
			whole: [15, 10, 24],
			none: [40, 32, 52],
			middle: true,
			move: [0, -7, 0],
		},
	],
	chinOut: [
		{
			at: [0, 1500, 138],
			whole: [14, 9, 14],
			none: [40, 30, 44],
			middle: true,
			move: [0, 0, 7],
		},
	],
	chinCleft: [
		{
			at: [0, 1500, 142],
			whole: [0.6, 5, 9],
			none: [6, 13, 20],
			middle: true,
			move: [0, 0, -2.6],
		},
	],
	cheekboneOut: [
		{ at: [66, 1585, 92], whole: 12, none: 38, move: [6, 0, 1.5] },
	],
	cheekboneFront: [
		{ at: [47, 1580, 119], whole: 9, none: 28, move: [1.5, 0, 5] },
	],
	cheekFull: [
		{
			at: [52, 1553, 108],
			whole: [10, 12, 12],
			none: [46, 52, 60],
			move: [4.2, -0.5, 4],
		},
	],
	browOut: [
		{
			at: [22, 1621, 135],
			whole: [22, 5, 12],
			none: [40, 17, 32],
			move: [0, 0, 3.5],
		},
	],
	foreheadRound: [
		{
			at: [0, 1645, 130],
			whole: [22, 12, 16],
			none: [70, 40, 60],
			middle: true,
			move: [0, 0, 8],
		},
	],
	headWide: [
		{
			at: [0, 1645, 30],
			whole: [90, 34, 120],
			none: [120, 92, 180],
			middle: true,
			size: [0.09, 0, 0],
			about: "forehead",
		},
	],
	headTall: [
		{
			at: [0, 1715, 30],
			whole: [90, 40, 120],
			none: [120, 112, 180],
			middle: true,
			move: [0, 14, 0],
		},
	],
	headBack: [
		{
			at: [0, 1640, -55],
			whole: [40, 34, 30],
			none: [95, 80, 105],
			middle: true,
			move: [0, 0, -13],
		},
	],
	earSize: [
		{
			at: [90, 1575, 28],
			whole: [16, 26, 24],
			none: [27, 44, 44],
			size: [0.06, 0.2, 0.2],
			about: "earroot",
		},
	],
	earOut: [{ at: [90, 1583, 20], whole: 14, none: 26, move: [10, 0, 2] }],
	earPoint: [{ at: [86, 1606, 22], whole: 2, none: 22, move: [5, 17, -8] }],
	earLobe: [{ at: [73, 1543, 45], whole: 4, none: 19, move: [1.5, -6.5, 0] }],
	uneven: [
		{ ...eyes, skew: [0, 1.6, 0] },
		{ at: [25, 1532, 132], whole: 4, none: 20, skew: [0, 2, 0] },
		{ at: [64, 1528, 70], whole: 14, none: 42, skew: [2.2, 1.5, 0] },
	],
	sag: [
		{ at: [44, 1520, 100], whole: 8, none: 26, move: [2.6, -5, 1] },
		{ at: [31, 1532, 128], whole: 4, none: 15, move: [0.4, -2.2, 0.8] },
		{ at: [42, 1611, 121], whole: 4, none: 15, lids: true, turn: "x", by: 7 },
		{
			at: [31, 1591, 121],
			whole: [9, 2, 9],
			none: [17, 9, 20],
			lids: true,
			move: [0, -0.8, 1.7],
		},
		{ at: [44, 1562, 117], whole: 6, none: 24, move: [-1.5, -1.5, -3.2] },
		{ at: [60, 1605, 98], whole: 6, none: 24, move: [-2, 0, -1.5] },
	],
} satisfies Record<string, Shaping[]>;
export type ShapingName = keyof typeof shapings;

const smooth = (t: number) => {
	const c = Math.min(1, Math.max(0, t));
	return c * c * (3 - 2 * c);
};
const each = (r: number | Three): Three =>
	typeof r === "number" ? [r, r, r] : r;

/** Which corners a spot holds, and how much: worked out once, on the standing body. */
function held(
	model: Model,
	spot: Spot,
	g: 1 | -1,
	/** Of the two eyeballs, on the standing body. */
	middles: [Three, Three],
) {
	const inner = each(spot.whole);
	const outer = each(spot.none);
	const corners: number[] = [];
	const much: number[] = [];
	for (let v = 0; v < model.head; v++) {
		if (spot.lids && model.gaze[v * 3 + 2]) continue;
		// An eyeball goes as a whole, as its middle does.
		const ball = model.gaze[v * 3 + 2]
			? middles[model.at[v * 3]! > 0 ? 0 : 1]!
			: undefined;
		const from = [0, 1, 2].map((k) => {
			const own = ball ? ball[k]! : model.at[v * 3 + k]!;
			return (k ? own : own * g) * 1000 - spot.at[k]!;
		}) as Three;
		if (from.some((d, k) => Math.abs(d) >= outer[k]!)) continue;
		// How far out between the inner and the outer egg.
		const far = Math.hypot(...from.map((d, k) => d / outer[k]!));
		const near = Math.hypot(...from.map((d, k) => d / inner[k]!));
		if (far >= 1) continue;
		const start = near > 0 ? far / near : 0;
		const w = near <= 1 ? 1 : 1 - smooth((far - start) / (1 - start));
		if (w < 1e-3) continue;
		corners.push(v);
		much.push(w);
	}
	return { corners, much };
}

export function sculptor(model: Model) {
	const known = new Map<string, { corners: number[]; much: number[] }>();
	const holds = (name: string, i: number, spot: Spot, g: 1 | -1) => {
		const key = `${name}${i}${g}`;
		let own = known.get(key);
		if (!own) {
			own = held(model, spot, g, middles);
			if (!spot.middle) {
				// A corner between the two sides goes with both by halves, not twice as far.
				const there = held(model, spot, g > 0 ? -1 : 1, middles);
				const other = new Map(there.corners.map((v, n) => [v, there.much[n]!]));
				own.much = own.much.map(
					(w, n) => w ** 2 / (w + (other.get(own!.corners[n]!) ?? 0)),
				);
			}
			known.set(key, own);
		}
		return own;
	};
	const balls = [1, -1].map((g) => {
		const own: number[] = [];
		for (let v = 0; v < model.head; v++)
			if (model.gaze[v * 3 + 2] && model.at[v * 3]! * g > 0) own.push(v);
		return own;
	});
	/** The middle of an eyeball as it now is. */
	const eyeAt = (at: Float32Array, g: 1 | -1): Three => {
		const low: Three = [9, 9, 9];
		const high: Three = [-9, -9, -9];
		for (const v of balls[g > 0 ? 0 : 1]!)
			for (let k = 0; k < 3; k++) {
				low[k] = Math.min(low[k]!, at[v * 3 + k]!);
				high[k] = Math.max(high[k]!, at[v * 3 + k]!);
			}
		return low.map((n, k) => (n + high[k]!) / 2) as Three;
	};
	const middles: [Three, Three] = [eyeAt(model.at, 1), eyeAt(model.at, -1)];
	const act = (
		at: Float32Array,
		name: string,
		i: number,
		it: Shaping,
		u: number,
	) => {
		for (const g of it.middle ? ([1] as const) : ([1, -1] as const)) {
			const { corners, much } = holds(name, i, it, g);
			if ("move" in it || "skew" in it) {
				const [dx, dy, dz] = "move" in it ? it.move : it.skew;
				const s = "skew" in it ? g : 1;
				corners.forEach((v, n) => {
					const w = (much[n]! * u * s) / 1000;
					at[v * 3]! += dx * g * w;
					at[v * 3 + 1]! += dy * w;
					at[v * 3 + 2]! += dz * w;
				});
			} else if ("size" in it) {
				const own =
					model.marks[it.about] ??
					model.marks[`${it.about}_${g > 0 ? "l" : "r"}`]!;
				const c =
					it.about === "eye"
						? eyeAt(at, g)
						: ([0, 1, 2].map((k) => at[own * 3 + k]!) as Three);
				if (it.middle) c[0] = 0;
				const by = each(it.size).map((n) => (n ? Math.exp(n * u) - 1 : 0));
				corners.forEach((v, n) => {
					const [x, y, z] = [0, 1, 2].map(
						(k) => at[v * 3 + k]! - c[k]!,
					) as Three;
					// Beyond the lids the skin gives way as far as they do: further, it would fold.
					const far = it.about === "eye" ? Math.hypot(x, y, z) : 0;
					const w = much[n]! * (far > 0.017 ? 0.017 / far : 1);
					at[v * 3]! += x * by[0]! * w;
					at[v * 3 + 1]! += y * by[1]! * w;
					at[v * 3 + 2]! += z * by[2]! * w;
				});
			} else {
				const c = eyeAt(at, g);
				const [a, b] = { x: [1, 2], y: [2, 0], z: [0, 1] }[it.turn] as [
					number,
					number,
				];
				// Turning about a line that lies across is the same on both sides; the others go in the mirror.
				const sign = it.turn === "x" ? 1 : g;
				corners.forEach((v, n) => {
					const angle = ((it.by * u * Math.PI) / 180) * much[n]! * sign;
					const p = at[v * 3 + a]! - c[a]!;
					const q = at[v * 3 + b]! - c[b]!;
					at[v * 3 + a] = c[a]! + p * Math.cos(angle) - q * Math.sin(angle);
					at[v * 3 + b] = c[b]! + p * Math.sin(angle) + q * Math.cos(angle);
				});
			}
		}
	};
	const sculpt = (
		at: Float32Array,
		dials: Partial<Record<ShapingName, number>>,
	) => {
		for (const [name, list] of Object.entries(shapings)) {
			const u = dials[name as ShapingName];
			if (!u) continue;
			(list as Shaping[]).forEach((it, i) => {
				act(at, name, i, it, u);
			});
		}
	};
	return { sculpt, eyeAt };
}
