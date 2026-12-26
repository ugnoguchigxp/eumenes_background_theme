/**
 * Two who are heavy. The keys say what they do; this finds how much their hips have to go another way for the ground to
 * be able to bear it: over a foot before the other one leaves, against a pull, and along a true fall in the air.
 */
import { Vector3 } from "three";
import { eased } from "../../scripts/play/acting/turns";
import type { Posed } from "./body";
import {
	type Flat,
	footing,
	G,
	masses,
	middle,
	nearest,
	pushed,
	sped,
} from "./weight";

/** Metres on the stage that the hips of somebody are moved at a second. */
export type Shift = (second: number) => Vector3;
export type Bears = {
	long: number;
	/** From when until when they have hold of each other: then what the one lacks the other may give. */
	holds?: readonly [from: number, to: number];
	/** From when until when the second of them does not save himself any more, and falls, or is held up by the first. */
	lost?: readonly [from: number, to: number];
	/** From when until when the second of them is in the air by himself. */
	flies?: readonly [from: number, to: number];
	/** When one is hit by the other: that moves both of them, and not only the ground does. */
	hits?: readonly number[];
};
const RATE = 60;
/** So many metres past his feet somebody's push may be: alone; and with hold of another, who pulls with a good third of his weight. */
const ALONE = 0.02;
const HELD = 0.4;
/** And while a blow lands, for so many seconds before and after that moment. */
const HIT = { far: 0.9, span: 0.04 };
/** As high as a weight is over the ground, more or less. */
const HIGH = 0.9;
const ROUNDS = 5;
/** So many seconds it takes until one goes altogether with the other. */
const GIVES = 0.3;

/**
 * The way `x` that makes good what is missing at every moment: a weight that is so far off, or is sped up, turns whoever
 * has it over. That has to be known beforehand, so it is found for the whole time at once.
 */
function made(good: readonly number[], load: readonly number[]) {
	const k = (HIGH / G) * RATE * RATE;
	const last = good.length - 1;
	const [c, d]: [number[], number[]] = [[], []];
	for (let i = 0; i <= last; i++) {
		const [before, after] = [i ? -k : 0, i < last ? -k : 0];
		const here = Math.max(0.25, load[i]!) - before - after;
		const by = here - before * (c[i - 1] ?? 0);
		c[i] = after / by;
		d[i] = (good[i]! - before * (d[i - 1] ?? 0)) / by;
	}
	for (let i = last - 1; i >= 0; i--) d[i]! -= c[i]! * d[i + 1]!;
	return d;
}

export function balanced(
	put: (
		shifts: readonly [Shift, Shift],
	) => (second: number) => readonly Posed[],
	{ long, holds = [0, 0], lost = [0, 0], flies = [0, 0], hits = [] }: Bears,
): readonly [Shift, Shift] {
	const count = Math.ceil(long * RATE) + 1;
	const during = (i: number, [from, to]: readonly [number, number]) =>
		i / RATE >= from && i / RATE < to;
	/** Whoever is in the air neither gives the other anything nor takes it from him. */
	const together = (i: number) => during(i, holds) && !during(i, flies);
	/** How much of the way of the first the second one goes by himself: little by little, and as slowly no more. */
	const follows = (i: number) => {
		const [from, to] = lost;
		if (from >= to || from < holds[0] || from >= holds[1]) return 0;
		return (
			eased(i / RATE, from, from + GIVES) *
			(1 - eased(i / RATE, to, to + GIVES))
		);
	};
	const ways = [0, 1].map(() =>
		Array.from({ length: count }, () => new Vector3()),
	) as [Vector3[], Vector3[]];
	const shifts = ways.map((way): Shift => (second) => {
		const at = Math.min(count - 1, Math.max(0, second * RATE));
		const i = Math.min(count - 2, Math.floor(at));
		return way[i]!.clone().lerp(way[i + 1]!, at - i);
	}) as [Shift, Shift];

	for (let turn = 0; turn < ROUNDS; turn++) {
		const at = put(shifts);
		const frames = Array.from({ length: count }, (_, i) => at(i / RATE));
		const parts = [0, 1].map((who) =>
			sped(
				frames.map((both) => masses(both[who]!)),
				RATE,
			),
		);
		const under = frames.map((both) => both.map((it) => footing(it).all));
		/** What is missing for those who stand on all that, if their push may be so far outside of it. */
		const missing = (i: number, who: readonly number[], may: number) => {
			const places = who.flatMap((it) => under[i]![it]!);
			const { load, turns } = pushed(who.flatMap((it) => parts[it]![i]!));
			if (!places.length) return { load, good: [0, 0] as Flat };
			const { x, z } = middle(who.flatMap((it) => parts[it]![i]!));
			const push: Flat =
				load > 0.3 ? [turns[0] / load, turns[1] / load] : [x, z];
			const { at, far } = nearest(push, places);
			const part = far > may ? 1 - may / far : 0;
			const to = [0, 1].map((k) => push[k]! + part * (at[k]! - push[k]!));
			return {
				load,
				good: [0, 1].map((k) => load * to[k]! - turns[k]!) as unknown as Flat,
			};
		};
		const solved = (of: (i: number) => { load: number; good: Flat }) => {
			const all = Array.from({ length: count }, (_, i) => of(i));
			const load = all.map((it) => it.load);
			const [x, z] = [0, 1].map((k) =>
				made(
					all.map(({ good }) => good[k]!),
					load,
				),
			) as [number[], number[]];
			return x.map((x, i) => new Vector3(x, 0, z[i]!));
		};
		const none = { load: 1, good: [0, 0] as Flat };
		const both = solved((i) =>
			together(i) ? missing(i, [0, 1], ALONE) : none,
		);
		const own = [0, 1].map((who) =>
			solved((i) => {
				if (who === 1 && (during(i, lost) || during(i, flies))) return none;
				const hit = hits.some((at) => Math.abs(i / RATE - at) <= HIT.span);
				return missing(i, [who], hit ? HIT.far : together(i) ? HELD : ALONE);
			}),
		);
		const [first, second] = ways.map((way, who) =>
			way.map((it, i) => it.clone().add(both[i]!).add(own[who]![i]!)),
		) as [Vector3[], Vector3[]];
		// Whoever has lost his balance goes where the one goes who has hold of him: so he lies on that back as it was meant.
		const goes = second.map((it, i) => it.lerp(first[i]!, follows(i)));
		const before = ways[1].map((it) => it.clone());
		for (const [i, it] of ways[0].entries()) it.copy(first[i]!);
		for (const [i, it] of ways[1].entries()) it.copy(goes[i]!);

		// Whoever flies: their weight goes as whatever is thrown does, wherever their hips are for that.
		const [from, to] = flies.map((it) => Math.round(it * RATE)) as [
			number,
			number,
		];
		if (to > from) {
			const weight = (i: number) =>
				middle(masses(frames[i]![1]!)).add(goes[i]!).sub(before[i]!);
			const [a, b] = [weight(from), weight(to)];
			for (let i = from + 1; i < to; i++) {
				const [gone, left] = [(i - from) / RATE, (to - i) / RATE];
				const falls = a.clone().lerp(b, (i - from) / (to - from));
				falls.y += 0.5 * G * gone * left;
				ways[1][i]!.add(falls.sub(weight(i)));
			}
		}
	}
	return shifts;
}
