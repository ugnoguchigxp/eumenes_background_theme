import { randomOf } from "../random";
import { type V } from "../vector";
import { flag, works, type Works } from "../works/shape";

/** A place on a path: metres along it and to the right of its middle. */
export type Spot = readonly [along: number, aside: number];
/** Between two stones, in metres. */
export const JOINT = 0.016;

/** What is left of an outline where `inside` is more than 0: that changes evenly over the ground. */
function cut(outline: readonly Spot[], inside: (at: Spot) => number): Spot[] {
	const left: Spot[] = [];
	outline.forEach((a, k) => {
		const b = outline[(k + 1) % outline.length]!;
		const [p, q] = [inside(a), inside(b)];
		if (p > 0) left.push(a);
		if (p > 0 !== q > 0) {
			const t = p / (p - q);
			left.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		}
	});
	return left;
}
const areaOf = (outline: readonly Spot[]) =>
	outline.reduce((sum, a, k) => {
		const b = outline[(k + 1) % outline.length]!;
		return sum + (a[0] * b[1] - a[1] * b[0]) / 2;
	}, 0);
const middleOf = (outline: readonly Spot[]): Spot => {
	const [x, y] = outline.reduce(([x, y], p) => [x + p[0], y + p[1]] as const, [
		0, 0,
	] as const);
	return [x / outline.length, y / outline.length];
};

/** Metres from one stone's middle to the next, about, where they are laid as they were found. */
const FOUND = 0.37;
/**
 * Stones as they were found, from 0 to `long` along a path that is `2 * half` wide, each fitted between its neighbours
 * and flat to the path's edge: what is nearest to each of a lot of places that keep apart.
 */
export function foundStones(
	long: number,
	half: number,
	seed: number,
): Spot[][] {
	const random = randomOf(seed, 71);
	const rows = Math.round((2 * half) / FOUND);
	const step = (2 * half) / rows;
	let places: Spot[] = [];
	const down = Math.max(1, Math.round(long / FOUND));
	for (let j = 0; j < down; j++)
		for (let k = 0; k < rows; k++)
			places.push([
				((j + 0.5 + (random() - 0.5) * 0.9) * long) / down,
				-half + (k + 0.5 + (random() - 0.5) * 0.9) * step,
			]);
	const near = FOUND * 3;
	const cells = (joint: number) => {
		places.sort((a, b) => a[0] - b[0]);
		return places.map((own, k) => {
			const [a, b] = [
				Math.max(0, own[0] - near),
				Math.min(long, own[0] + near),
			];
			let cell: readonly Spot[] = [
				[a, -half],
				[b, -half],
				[b, half],
				[a, half],
			];
			const past = (other: Spot | undefined) => {
				if (!other || Math.abs(other[0] - own[0]) > 2 * near) return false;
				const [dx, dy] = [other[0] - own[0], other[1] - own[1]];
				const apart = Math.hypot(dx, dy);
				if (apart > 1e-6)
					cell = cut(
						cell,
						(at) =>
							(apart - joint) / 2 -
							((at[0] - own[0]) * dx + (at[1] - own[1]) * dy) / apart,
					);
				return true;
			};
			for (let n = k - 1; past(places[n]); n--);
			for (let n = k + 1; past(places[n]); n++);
			return cell;
		});
	};
	// (Moved to the middles of what is theirs they keep apart evenly, but not all alike.)
	places = cells(0).map(middleOf);
	return cells(JOINT)
		.filter((cell) => cell.length > 2 && areaOf(cell) > 0.012)
		.map(worn);
}
/** Its corners knocked off. */
function worn(outline: readonly Spot[]): Spot[] {
	return outline.flatMap((a, k) => {
		const b = outline[(k + 1) % outline.length]!;
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (long < 0.03) return [middleOf([a, b])];
		const off = Math.min(0.3, 0.05 / long);
		return [off, 1 - off].map((t): Spot => [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
		]);
	});
}

/**
 * Stones cut square: every joint ends at another's side, none goes across another. `half` as above; each is an outline
 * of four corners, and covers less than `most` square metres.
 */
export function cutStones(
	long: number,
	half: number,
	seed: number,
	most = 0.42,
): Spot[][] {
	const random = randomOf(seed, 73);
	const all: Spot[][] = [];
	const gap = JOINT / 2;
	/** Where joints end at another's side. */
	const ends: Spot[] = [];
	const split = (a: number, b: number, c: number, d: number) => {
		const [wide, high] = [b - a, d - c];
		if (wide * high < most && Math.max(wide, high) < 2 * Math.sqrt(most)) {
			all.push([
				[a + gap, c + gap],
				[b - gap, c + gap],
				[b - gap, d - gap],
				[a + gap, d - gap],
			]);
			return;
		}
		let t = 0.4;
		for (let k = 0; k < 30; k++) {
			t = random() < 0.5 ? 0.3 + 0.15 * random() : 0.55 + 0.15 * random();
			const own: Spot[] =
				wide > high
					? [c, d].map((w) => [a + wide * t, w])
					: [a, b].map((l) => [l, c + high * t]);
			// (Not just where one ends on the other side of that.)
			if (
				k < 29 &&
				own.some(([l, w]) =>
					ends.some((one) => Math.hypot(one[0] - l, one[1] - w) < 0.09),
				)
			)
				continue;
			ends.push(...own);
			break;
		}
		if (wide > high) {
			split(a, a + wide * t, c, d);
			split(a + wide * t, b, c, d);
		} else {
			split(a, b, c, c + high * t);
			split(a, b, c + high * t, d);
		}
	};
	for (let from = 0; from < long - 1e-6;) {
		const next = from + 1.7 + 0.9 * random();
		const to = next > long - 1.2 ? long : next;
		split(from, to, -half, half);
		from = to;
	}
	return all;
}

/** Stones laid at `at`, which tells where a place of the path is: `along` it, `aside` and up from its face. */
export function paved(
	stones: readonly (readonly Spot[])[],
	at: (along: number, aside: number, up: number) => V,
	{ seed, round }: { seed: number; round: number },
): Works {
	const out = works();
	const random = randomOf(seed, 79);
	for (const outline of stones) {
		// (None lies quite as high as the next.)
		const up = -0.006 * random();
		const shade = 0.8 + 0.34 * random();
		// Their corners go to the right as `aside` does: seen from above that is the other way round.
		const face = outline.map(([l, w]) => at(l, w, up));
		if (areaOf(outline) > 0) face.reverse();
		flag(out, face, round, {
			stuff: "dressed",
			shade,
			seed: Math.floor(random() * 90),
			along: [1, 0, 0],
		});
	}
	return out;
}
