/**
 * Which skin lies under a garment, told on the middling body: a corner is the same spot on
 * everybody. So much of the skin inside every opening stays, that no edge shows a hole.
 */
import {
	along,
	type Anatomy,
	bareNeck,
	clamp,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { Made } from "./person";
import { type BottomCut, type TopCut, wrapped } from "./wear-kind";
import type { Cloth } from "./wear-mesh";
import { backNeck, half, necks, sideNeck } from "./wear-rings";
import { sleeveEnd } from "./wear-sleeve";

export interface Inside {
	/** How far inside an opening of the cloth, in metres. */
	margin: number;
	/** The same above a wide hem. */
	hem: number;
}
/** A wide hem is looked up into from the side and swings, so more skin stays above it. */
export const unseen: Inside = { margin: 0.036, hem: 0.14 };
/** What cloth lies on, to its very edges and a little past them. */
export const pressedOn: Inside = { margin: -0.008, hem: 0.004 };

/** How far along the middling arm a corner lies, from the shoulder. */
function alongArm(body: Anatomy, v: number, g: number) {
	const side = g > 0 ? "left" : "right";
	const [a, b, c] = ["arm", "elbow", "hand"].map((n) =>
		body.joint(body.restJoints, `${side}_${n}`),
	) as [V3, V3, V3];
	const p: V3 = [
		body.model.at[v * 3]!,
		body.model.at[v * 3 + 1]!,
		body.model.at[v * 3 + 2]!,
	];
	const past = (from: V3, to: V3) => {
		const way = unit(sub(to, from));
		const d = sub(p, from);
		return d[0] * way[0] + d[1] * way[1] + d[2] * way[2];
	};
	const upper = Math.hypot(...sub(b, a));
	const first = past(a, b);
	return first < upper - 0.02 ? first : upper + past(b, c);
}

/** How far aside the edge of an armhole without a sleeve lies at a height. */
function edgeOf(cut: TopCut, y: number) {
	const up = clamp((y - 1.255) / (sideNeck - 1.255));
	return half + (cut.strap! - half) * Math.sin((up * Math.PI) / 2);
}

export function underTop(
	body: Anatomy,
	cut: TopCut,
	out: Uint8Array,
	{ margin, hem: under }: Inside,
) {
	const { at } = body.model;
	const neck = necks[cut.neck];
	// Into a wide sleeve one looks from its end.
	const loose = Math.max(
		0,
		(cut.sleeveEase ?? 0) + (cut.cuff === "roll" ? 0.01 : 0) - 0.018,
	);
	const seen =
		cut.cuff === "hanging"
			? 0.085
			: margin <= 0
				? 0.004
				: /rib|shirt/.test(cut.cuff ?? "plain")
					? 0.008
					: Math.max(0.055, 0.008 + loose * 1.8);
	const end = cut.sleeve ? sleeveEnd(cut.sleeve) - seen : 0;
	const neckward = new Set(body.groups.torso);
	const past = Math.max(0, -margin);
	for (const v of body.skin) {
		const x = Math.abs(at[v * 3]!);
		const y = at[v * 3 + 1]!;
		const z = at[v * 3 + 2]!;
		const g = body.arm(v);
		if (g) {
			if (cut.sleeve && alongArm(body, v, g) < end) out[v] = 1;
			continue;
		}
		// What is wrapped round the legs goes with them, and does not swing.
		const least =
			!cut.flare || cut.hem >= 0.8
				? margin
				: wrapped(cut)
					? Math.min(0.02, margin)
					: under;
		if (y < cut.hem + least || (y > sideNeck + past && cut.collar !== "turtle"))
			continue;
		const t = x / (neck.half - past);
		const open = cut.open ? along(cut.open, y) : -1;
		if (z > 0 && open >= 0 && x < open + margin) continue;
		const line =
			t < 1
				? z > 0.01
					? neck.front + (sideNeck - neck.front) * neck.shape(t)
					: sideNeck
				: sideNeck + 0.012;
		// A high collar goes all round the neck, and nothing under it is seen.
		if (
			cut.collar === "turtle" &&
			x < 0.1 &&
			y > Math.min(line, neck.front) - margin
		) {
			if (
				y <
					bareNeck.behind +
						(bareNeck.ahead - bareNeck.behind) *
							Math.min(1, Math.max(0, (z - 0.03) / 0.03)) &&
				neckward.has(body.model.same[v]!)
			)
				out[v] = 1;
			continue;
		}
		if (y > line - margin) continue;
		// The throat stands within the neckline.
		if (margin > 0 && y > 1.37 && t < 1.15 && y > neck.front - margin && z > 0)
			continue;
		// An arm let down pushes the skin beside the armhole out over the edge, so little of it stays.
		if (!cut.sleeve && y > 1.262 && x > edgeOf(cut, y) - 0.01) continue;
		out[v] = 1;
	}
}

/**
 * How far each corner of a garment on the middling body lies under a top worn over it: 0 where it
 * shows, 1 from a finger's breadth inside the edges of the other on; then how far it is to go
 * towards the middle besides, for the armholes; then 1 where it lies so far inside every edge that
 * it is never seen. A hood hangs out over what is worn over it, and a shirt's collar over what has none.
 */
export function underCloth(
	cloth: Cloth,
	own: TopCut | undefined,
	over: TopCut,
): Float32Array {
	const neck = necks[over.neck];
	const inside = (far: number) => clamp((far - 0.002) / 0.012);
	const lost = 0.05;
	const all = cloth.part.flatMap((part, v) => {
		if (
			part === "neck" &&
			(own?.collar === "hood" ||
				(own?.collar === "shirt" && over.collar === "none"))
		)
			return [0, 0, 0];
		const [side, y, z] = cloth.point(v);
		const x = Math.abs(side);
		if (/^(arm|cap)/.test(part)) {
			const long = Math.hypot(x - 0.176, y - 1.371);
			return [0, 0, long < sleeveEnd(over.sleeve) - 0.09 ? 1 : 0];
		}
		const t = Math.min(1, x / neck.half);
		const ahead = z > 0.01;
		const edge = ahead
			? neck.front + (sideNeck - neck.front) * neck.shape(t)
			: backNeck;
		const open = over.open && ahead ? along(over.open, y) : -1;
		// Where the arm begins the other is creased in the deepest.
		const crease = over.sleeve
			? clamp((x - 0.125) / 0.025) * clamp(2 - Math.abs(y - 1.28) / 0.04)
			: 0;
		const far = Math.min(
			y - over.hem - 0.01,
			edge - y,
			// The two sides lie over each other where they are not open.
			open < 0 ? 1 : x - open,
			over.sleeve ? 1 : over.strap! - x,
		);
		const deep = inside(far);
		return [deep, -Math.sign(side) * crease * deep, far > lost ? 1 : 0];
	});
	return new Float32Array(all);
}

export function underBottom(
	body: Anatomy,
	cut: BottomCut,
	out: Uint8Array,
	{ margin, hem: under }: Inside,
) {
	const { at } = body.model;
	for (const v of body.skin) {
		const y = at[v * 3 + 1]!;
		// Between the thighs cloth and skin press on each other down to the hem.
		const inner = Math.abs(at[v * 3]!) < 0.1 && y > 0.6;
		const least =
			cut.shape === "skirt" ? under : inner ? Math.min(0.012, margin) : margin;
		if (body.arm(v) || y > cut.top - margin || y < cut.hem + least) continue;
		out[v] = 1;
	}
}

/**
 * How deep skin gives way to the cloth over it, in millimetres. Thighs touch under short legs, and as
 * somebody stands or walks the one comes through the cloth of the other: there they are drawn thin.
 */
export function giving(body: Anatomy, on: Uint8Array, cut?: BottomCut) {
	const { at } = body.model;
	const out = new Uint8Array(on.length);
	for (const v of body.skin) {
		const [x, y] = [Math.abs(at[v * 3]!), at[v * 3 + 1]!];
		// Shoulders press on cloth the most.
		if (on[v]) out[v] = y > 1.3 ? 9 : 5;
		if (!cut || cut.shape === "skirt" || cut.hem < 0.3) continue;
		if (body.arm(v) || y > 0.86) continue;
		// Behind they press on it from side to side.
		const wide = at[v * 3 + 2]! < 0 ? 0.24 : 0.135;
		const deep =
			clamp((y - cut.hem + 0.012) / 0.024) * clamp((wide - x) / 0.04);
		out[v] = Math.max(out[v]!, 38 * deep);
	}
	return out;
}

/** Strong thighs reach past the middle, where the cloth of one leg meets that of the other. */
export function pressed(
	body: Anatomy,
	made: Made,
	cut: BottomCut,
	out: Uint8Array,
) {
	const { at } = body.model;
	for (const v of body.skin) {
		const [x, y] = [at[v * 3]!, at[v * 3 + 1]!];
		if (Math.abs(x) > 0.1 || y > 0.9 || y < cut.hem - 0.012) continue;
		if (made.at[v * 3]! * Math.sign(x) < 0.004) out[v] = 1;
	}
}
