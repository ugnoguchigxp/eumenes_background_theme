/** The fighters of the films are heavy: they stand on what is under them, are brought off it before they are thrown, and fall as whatever is thrown does. */
import { expect, test } from "bun:test";
import { Line3, Vector3 } from "three";

import type { Posed } from "../film/fighting/body";
import { ANKLE, ankleOf } from "../film/fighting/joints";
import {
	footing,
	G,
	masses,
	middle,
	nearest,
	pushed,
	sped,
} from "../film/fighting/weight";
import { builtOf } from "../scripts/play/acting/built";
import { dresser, readModel, settled } from "../scripts/play/acting/people";
import { thrower, thrown } from "../works/judo/cast";
import { kaeshi } from "../works/judo/kaeshi";
import { kouchi } from "../works/judo/kouchi";
import { osoto } from "../works/judo/osoto";
import { paired, type Throw } from "../works/judo/pair";
import { seoi } from "../works/judo/seoi";
import { tomoe } from "../works/judo/tomoe";
import { ash, bo } from "../works/one-on-one/cast";
import { BLOWS, exchange, LONG } from "../works/one-on-one/exchange";

const RATE = 60;
const file = Bun.file(`${import.meta.dir}/../scripts/people/people.bin`);
const { rig, dress } = dresser(
	readModel(new Uint8Array(await file.arrayBuffer())),
);
const built = (one: Parameters<typeof settled>[0]) =>
	builtOf(rig, dress(settled(one)));
const every = (at: (second: number) => Posed, long: number) =>
	Array.from({ length: Math.floor(long * RATE) }, (_, i) => at(i / RATE));

/** For which part of the time the ground would have to push farther than 5 cm beside all that stands on it, or bears nobody at all. */
function beside(all: readonly (readonly Posed[])[]) {
	const parts = all.map((frames) => sped(frames.map(masses), RATE));
	const off = all[0]!.map((_, i) => {
		const under = all.flatMap((frames) => footing(frames[i]!).all);
		if (!under.length) return true;
		const { load, turns } = pushed(parts.flatMap((one) => one[i]!));
		if (load < 0.3) return false;
		return nearest([turns[0] / load, turns[1] / load], under).far > 0.05;
	});
	return off.filter(Boolean).length / off.length;
}

test("a weight that gets faster is pushed from behind, the more so the higher it is", () => {
	const high = 0.9;
	const faster = 2;
	const frames = Array.from({ length: 61 }, (_, i) => [
		{ much: 1, at: new Vector3(0.5 * faster * (i / RATE) ** 2, high, 0) },
	]);
	const { load, turns } = pushed(sped(frames, RATE)[30]!);
	expect(load).toBeCloseTo(1, 3);
	expect(turns[0]).toBeCloseTo(0.25 - (high * faster) / G, 2);
});

/** Which way the thrown one is brought off his balance: his weight is so many metres past his heels, or his toes, while he still stands. */
const BROKEN = 0.05;
/** For which part of the time an ankle is bent aside, or turned, nearly as far as it goes: a foot that is only kept from breaking does not go by its shin. */
function strained(frames: readonly Posed[], side: "left" | "right") {
	const off = frames.filter(({ bones }) => {
		const shin = bones.rest(`${side}_foot`).sub(bones.rest(`${side}_knee`));
		const { over, out } = ankleOf(shin, bones.own(`${side}_foot`));
		return (
			Math.abs(over) > 0.85 * ANKLE.over.ends ||
			Math.abs(out) > 0.85 * ANKLE.out.ends
		);
	});
	return off.length / frames.length;
}
const broken: [Throw, "ahead" | "behind"][] = [
	[kouchi, "behind"],
	[osoto, "behind"],
	[seoi, "ahead"],
	[tomoe, "ahead"],
	[kaeshi, "ahead"],
];
test.each(broken)("$name: brought off his balance, then thrown", (one, way) => {
	const { at } = paired(built(thrower), built(thrown), one);
	const white = every((second) => at(second).white, one.long);
	const blue = every((second) => at(second).blue, one.long);
	const frame = (second: number) => Math.round(second * RATE);

	const past = blue.slice(frame(0.1), frame(one.lifts)).map((it) => {
		// (He looks the other way along the stage.)
		const under = footing(it).all.map(([x]) => -x);
		const weight = -middle(masses(it)).x;
		if (!under.length) return 0;
		return way === "ahead"
			? weight - Math.max(...under)
			: Math.min(...under) - weight;
	});
	expect(Math.max(...past)).toBeGreaterThan(BROKEN);

	const held = frame(one.flies?.[0] ?? one.lands);
	expect(beside([white.slice(0, held), blue.slice(0, held)])).toBeLessThan(0.2);

	for (const side of ["left", "right"] as const) {
		expect(strained(white, side)).toBeLessThan(0.25);
		expect(strained(blue, side)).toBeLessThan(0.25);
	}

	if (!one.flies) return;
	const [from, to] = one.flies.map(frame) as [number, number];
	const weight = blue.slice(from, to + 1).map((it) => middle(masses(it)));
	for (const [i, it] of weight.entries()) {
		const last = weight.length - 1;
		const falls = weight[0]!.clone().lerp(weight[last]!, i / last);
		falls.y += (0.5 * G * i * (last - i)) / RATE ** 2;
		expect(it.distanceTo(falls)).toBeLessThan(0.03);
	}
});

test("whoever strikes, dodges or staggers does it over his own feet", () => {
	const fight = exchange(built(ash), built(bo));
	const frames = every((second) => fight.at(second).ash, LONG);
	expect(beside([frames])).toBeLessThan(0.15);
	const until = every((second) => fight.at(second).bo, BLOWS.kick);
	expect(beside([until])).toBeLessThan(0.15);

	// The foot does go where the head is, wherever his weight has taken that.
	const { ash: kicks, bo: kicked } = fight.at(BLOWS.kick);
	const of = ({ bones, root }: Posed, name: string) =>
		bones.at(name).applyMatrix4(root);
	const head = kicked.bones
		.carried("head", kicked.bones.rest("head").add(new Vector3(0, 0.09, 0.02)))
		.applyMatrix4(kicked.root);
	const foot = new Line3(of(kicks, "right_foot"), of(kicks, "right_toe_base"));
	expect(
		foot.closestPointToPoint(head, true, new Vector3()).distanceTo(head),
	).toBeLessThan(0.18);
});
