/** What a body does for each gesture (../../../src/play/gestures.ts): how the back bends for it, where the hands go, and what the head does. */
import { Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { arm, laid } from "./arms";
import {
	bowedOver,
	brooded,
	cheeked,
	cupped,
	type Goes,
	despaired,
	hidden,
	posed,
	squirms,
} from "./at-head";
import type { Built } from "./built";
import {
	clenched,
	drummed,
	pumped,
	PUMPS,
	stampedBy,
	stamps,
	thumbed,
} from "./fists";
import { balanced, oneFooted, outstretched } from "./balancing";
import {
	ducked,
	type Fighting,
	fightingFeet,
	fought,
	isFight,
	squared,
} from "./fighting";
import { begged, knelt, kneltFeet } from "./kneeling";
import { away, pondered } from "./manners";
import {
	breathed,
	doubled,
	dozed,
	dozing,
	eases,
	held,
	laughing,
	leansOver,
	onBreast,
	searched,
	searches,
	sobbed,
	stretched,
	weeping,
	wiped,
} from "./outbursts";
import { type Side, sides } from "./people";
import { ROUND } from "./gaze";
import { palmAt, type Put, put, sideOf } from "./poses";
import {
	buried,
	counted,
	rapped,
	harked,
	hearkens,
	hushed,
	meant,
	measured,
	scans,
	shaded,
	shrugged,
	shrugs,
} from "./signs";
import type { FootNow } from "./steps";
import { farAt, onTrunk } from "./trunk";
import { about, Bones, clamp, eased, mix, span, X, Y, Z } from "./turns";

type Gesture = NonNullable<PersonNow["gesture"]>;
export type Gesturing = Gesture & {
	/** How far they are in it, 0 to 1. */
	much: number;
	/** Degrees that they bow, and that their breast bends back. */
	bows: number;
	back: number;
	nod: Quaternion;
	/** How much they look at whom or what it is for, and whether they look down before them, or up. */
	looks: number;
	down: number;
	/** Whether a hand of it is at the head, which so has to be as it stays first; and degrees that it leans on that hand. */
	atHead: boolean;
	leans: number;
	/** The hand that does it, or begins it. */
	hand: Side;
	/** The same for whoever fights. */
	fight?: Fighting;
};

/** Seconds in which they come to it, and in which they leave it. */
const TIMES: Readonly<Record<Gesture["how"], readonly [number, number]>> = {
	bow: [1, 1.15],
	wave: [0.95, 1],
	point: [0.8, 0.85],
	beckon: [0.9, 0.95],
	clap: [0.7, 0.8],
	cheer: [1, 1.05],
	pray: [0.95, 1],
	think: [1.05, 1.1],
	"shake-head": [0.3, 0.4],
	refuse: [0.75, 0.8],
	"thumbs-up": [0.8, 0.85],
	"thumbs-down": [0.8, 0.85],
	"fist-pump": [0.7, 0.9],
	clench: [0.8, 0.9],
	stamp: [0.6, 0.7],
	despair: [1.15, 1.2],
	shy: [1.05, 1.1],
	pose: [1.35, 1.35],
	cheek: [1.2, 1.25],
	whisper: [1.15, 1.15],
	"call-out": [1.1, 1.15],
	brood: [1.3, 1.35],
	laugh: [0.85, 1],
	weep: [1.15, 1.2],
	relief: [1, 1.1],
	myself: [0.95, 1],
	"face-palm": [1.15, 1.15],
	listen: [1.6, 1.5],
	shrug: [0.6, 0.75],
	count: [0.95, 1],
	rap: [0.75, 0.85],
	"so-big": [0.9, 1],
	peer: [1.25, 1.25],
	hush: [1.2, 1.2],
	kneel: [1.45, 1.5],
	search: [0.75, 0.85],
	stretch: [1.95, 2.3],
	doze: [0.3, 0.3],
	"one-foot": [1.25, 1.2],
	"square-up": [0.72, 0.8],
	punch: [0.4, 0.75],
	kick: [0.42, 0.7],
	block: [0.4, 0.75],
	dodge: [0.4, 0.75],
};
/** Those whose hands are at the head; and degrees that this leans on the one hand. */
const LEANS: Partial<Record<Gesture["how"], number>> = {
	despair: 0,
	shy: 0,
	pose: 3,
	cheek: 11,
	whisper: 4,
	"call-out": 0,
	brood: 3,
	weep: 0,
	"face-palm": 5,
	listen: 0,
	peer: 0,
	hush: 0,
};
/** Degrees that others bow, or bend back if it is less than 0. */
const BENDS: Partial<Record<Gesture["how"], number>> = {
	clench: 5,
	stamp: 7,
	despair: 18,
	shy: 9,
	pose: -4,
	whisper: 9,
	"call-out": -5,
	laugh: 15,
	weep: 12,
	"face-palm": 7,
	listen: 9,
	peer: 5,
	hush: 4,
	rap: 24,
	stretch: -9,
};
/** Degrees that somebody bows who greets, and with something in their arms; and with their palms together. */
const BOWS = 40;
const LADEN = 20;
const PRAYS = 10;
/** Those in which nobody looks at whom it is for, and how much they look down before them in some. */
const AWAY: ReadonlySet<Gesture["how"]> = new Set([
	"bow",
	"pray",
	"think",
	"clench",
	"despair",
	"shy",
	"brood",
	"laugh",
	"weep",
	"relief",
	"face-palm",
	"listen",
	"count",
	"rap",
	"peer",
	"search",
	"stretch",
	"doze",
	"one-foot",
]);
const DOWN: Partial<Record<Gesture["how"], number>> = {
	bow: 1,
	pray: 0.7,
	clench: 0.35,
	despair: 0.9,
	shy: 0.6,
	brood: 0.7,
	laugh: 0.45,
	weep: 0.75,
	relief: 0.3,
	"face-palm": 0.45,
	count: 0.35,
	rap: 0.4,
	search: 0.7,
	doze: 0.6,
};
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);

/** `load`: how far their arms are taken by what they hold. */
export function gesturing(
	now: Gesture,
	load: number,
	hand: Side,
	other?: Fighting["other"],
): Gesturing {
	const { how, since, long } = now;
	const [up, down] = TIMES[how];
	// (An arm goes a long way for some of them: it is nowhere quicker than it need be.)
	const much =
		span(since, 0, up, 0.35) * (1 - span(since, long - down, long, 0.35));
	const nods: Partial<Record<Gesture["how"], () => Quaternion>> = {
		wave: () => about(Z, 5 * much).multiply(about(X, -4 * much)),
		beckon: () => about(X, 4 * much * wave(since, 1.1)),
		cheer: () => about(X, -8 * much),
		pray: () => about(X, 11 * much),
		think: () => about(X, 7 * much).multiply(about(Z, 5 * much)),
		"shake-head": () => about(Y, 17 * much * wave(since, 1.15)),
		refuse: () => about(Y, 13 * much * wave(since, 1.4)),
		"thumbs-up": () =>
			about(X, 9 * eased(since, 0.8, 1.1) * (1 - eased(since, 1.1, 1.6))),
		"thumbs-down": () =>
			about(Z, 5 * much).multiply(about(Y, 6 * much * wave(since, 0.9))),
		"fist-pump": () => about(X, much * mix(-5, 9, eased(since, ...PUMPS))),
		clench: () => about(X, 9 * much),
		stamp: () => about(Y, 9 * much * wave(since, 0.85)),
		despair: () =>
			about(X, 17 * much).multiply(about(Y, 5 * much * wave(since, 0.5))),
		shy: () => about(X, 9 * much).multiply(about(Y, 15 * much)),
		pose: () => about(X, -5 * much).multiply(about(Y, 6 * much)),
		"call-out": () => about(X, -5 * much),
		brood: () => about(X, 6 * much),
		laugh: () => laughing(much, since),
		weep: () => weeping(much, since),
		relief: () => eases(much, since),
		myself: () => about(X, 5 * much + 100 * much * meant(since)),
		"face-palm": () =>
			about(X, 9 * much).multiply(about(Y, 6 * much * wave(since, 0.55))),
		listen: () => hearkens(much, hand),
		shrug: () => shrugs(much, since, hand),
		count: () => about(X, 6 * much),
		"so-big": () => about(X, -4 * much),
		peer: () => scans(much, since),
		hush: () => about(X, 5 * much),
		kneel: () => about(X, -9 * much),
		search: () => searches(much, since, hand),
		stretch: () => about(X, -13 * much),
		doze: () => dozing(now),
	};
	const fight = isFight(how)
		? { how, much, since, long, side: hand, ...(other && { other }) }
		: undefined;
	const bends = BENDS[how] ?? 0;
	return {
		...now,
		much,
		bows:
			much *
			(how === "bow"
				? mix(BOWS, LADEN, load)
				: how === "pray"
					? PRAYS
					: Math.max(0, bends)),
		back: how === "cheer" ? 7 * much : much * Math.max(0, -bends),
		nod: fight ? ducked(fight) : (nods[how]?.() ?? new Quaternion()),
		looks: AWAY.has(how) ? 0 : much,
		down: (DOWN[how] ?? 0) * much,
		atHead: how in LEANS,
		leans: (LEANS[how] ?? 0) * much,
		hand,
		...(fight && { fight }),
	};
}

/** Bends them for it, before their legs are set under them; says how. */
export function bows(
	bones: Bones,
	built: Built,
	shows: Gesturing,
	sits?: boolean,
) {
	const { how, much, since, bows, back, hand, fight } = shows;
	if (fight) return squared(bones, built, fight);
	if (how === "kneel") return knelt(bones, built, hand, much);
	if (how === "one-foot") balanced(bones, built, hand, much, since);
	if (how === "laugh") doubled(bones, much, since);
	if (how === "weep") sobbed(bones, much, since);
	if (how === "relief") breathed(bones, much, since);
	if (how === "doze") dozed(bones, shows);
	if (how === "stretch") bones.add("spine_1", about(Z, leansOver(much, since)));
	if (how === "stamp" && !sits) stamps(bones, { much, since });
	if (how === "shy") squirms(bones, much, since);
	if (how === "brood" && sits)
		return { deep: 0, open: 0, pitch: bowedOver(bones, built, much) };
	const pitch = 0.62 * bows;
	bones.add("hips", about(X, pitch));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, (0.38 * bows - back) / 3));
	if (!sits) bones.hips.z -= 0.2 * Math.sin((bows * Math.PI) / 180);
	return { deep: 0, open: 0, pitch };
}

/** Their feet as they stand, but for whoever does it with these. */
export function footed(
	feet: Record<Side, FootNow>,
	built: Built,
	shows: Gesturing,
	groundAt: (x: number, z: number) => number,
) {
	const { how, hand, much, fight } = shows;
	if (fight) return fightingFeet(feet, built, fight, groundAt);
	if (how === "kneel") return kneltFeet(feet, built, hand, much, groundAt);
	if (how === "one-foot") return oneFooted(feet, built, hand, much);
	return how === "stamp" ? stampedBy(feet, built, shows) : feet;
}
/** Degrees that a head with a hand at it goes round to others: further, and the hand would be before the other shoulder. */
const TURNS: Partial<Record<Gesture["how"], number>> = {
	pose: 28,
	peer: 28,
	listen: 18,
	"face-palm": 18,
};
/** (It is back there before the hand is, or that would go for a place behind them.) */
export const turnsBy = ({ how, much }: Gesturing) =>
	mix(ROUND, TURNS[how] ?? 48, eased(much, 0, 0.45));
/** How the head leans on the hand that is at it. */
export const leaned = ({ leans }: Gesturing, hand: Side) =>
	about(Z, -sideOf(hand) * leans);

type At = {
	/** The hand that does it, or begins it: also on which side it is for `point`; and whether the other is free as well. */
	hand: Side;
	both: boolean;
	/** Where whom or what it is for is, in their own frame. */
	to: Vector3 | undefined;
	/** Where their hands lie, if they sit. */
	lap: Goes["lap"];
};

/** Has their hands do it. */
export function gestured(
	bones: Bones,
	built: Built,
	{ how, much, since, long, fight }: Gesturing,
	{ hand, both, to, lap }: At,
) {
	const free = sides.flatMap(({ side }) =>
		both || side === hand ? [side] : [],
	);
	if (fight) return fought(bones, built, fight, free);
	if (much <= 0) return;
	const goes = { much, lap };
	const lay = (side: Side, pose: Put) =>
		laid(bones, put(bones, built, side, pose), much);
	switch (how) {
		case "bow":
			for (const { side } of sides)
				if (both || side === hand) onThigh(bones, built, side, much);
			return;
		case "wave": {
			const to = wave(since, 1.5);
			return lay(hand, {
				at: [0.36 + 0.13 * to, 0.42 - 0.02 * to * to, 0.4],
				into: [0.05, 0, 1],
				along: [0.1 + 0.4 * to, 1, 0.05],
				aside: 70,
				curl: 0.12,
				low: 1,
			});
		}
		case "beckon": {
			// (The palm down, and the fingers go down and up, as one calls in Japan.)
			const flap = 0.5 - 0.5 * Math.cos(2 * Math.PI * 1.3 * since);
			const pitch = mix(0.28, -0.34, flap);
			return lay(hand, {
				at: [0.14, 0.02 - 0.03 * flap, 0.62],
				into: [0, -Math.cos(pitch), Math.sin(pitch)],
				along: [-0.08, Math.sin(pitch), Math.cos(pitch)],
				aside: 36,
				curl: mix(0.18, 0.95, flap),
				low: 0.9,
			});
		}
		case "point":
			return pointed(bones, built, hand, much, to);
		case "clap": {
			const x = Math.abs(bones.at("left_arm").x) / built.arm;
			const gap =
				0.02 + 0.075 * (0.5 - 0.5 * Math.cos(2 * Math.PI * 2.3 * since));
			for (const { side, g } of sides)
				lay(side, {
					at: [
						-x + gap,
						-0.28 + 0.02 * g,
						Math.max(0.6, clearOf(built, -0.28) + 0.1),
					],
					into: [-1, 0.12 * g, 0.05],
					along: [-0.08, 0.42, 0.96],
					aside: 96,
					curl: 0.15,
					low: 0.85,
				});
			return;
		}
		case "cheer": {
			const dip = 0.5 - 0.5 * Math.cos(2 * Math.PI * 0.85 * (since - 0.5));
			const low = since > 0.5 && since < 0.5 + 2 / 0.85 ? dip : 0;
			for (const { side } of sides)
				lay(side, {
					at: [0.32, 0.92 - 0.22 * low, 0.16 + 0.12 * low],
					into: [-0.35, 0, 1],
					along: [0.12, 1, 0],
					aside: 80,
					curl: 0.15,
					low: 0.6,
				});
			return;
		}
		case "pray": {
			const x = Math.abs(bones.at("left_arm").x) / built.arm;
			for (const { side } of sides)
				lay(side, {
					at: [-x + 0.018, -0.3, Math.max(0.46, clearOf(built, -0.3))],
					into: [-1, 0, 0],
					along: [0, 0.72, 0.68],
					aside: 85,
					curl: 0.06,
					low: 0.9,
				});
			return;
		}
		case "think":
			return pondered(bones, built, hand, much, !both);
		case "refuse":
			for (const { side } of sides)
				if (both || side === hand)
					lay(side, {
						at: [-0.02 + 0.14 * wave(since, 1.4), -0.1, 0.62],
						into: [-0.3, -0.2, 0.93],
						along: [-0.05 + 0.22 * wave(since, 1.4), 0.95, 0.28],
						aside: 24,
						curl: 0.2,
						low: 0.95,
					});
			return;
		case "thumbs-up":
		case "thumbs-down":
			return thumbed(bones, built, hand, much, since, how === "thumbs-up");
		case "fist-pump":
			return pumped(bones, built, hand, much, since);
		case "clench":
			return clenched(bones, built, hand, much, since);
		case "stamp":
			for (const { side } of sides) drummed(bones, built, side, much, since);
			return;
		case "despair":
			return despaired(bones, built, goes, since);
		case "shy":
			return hidden(bones, built, goes);
		case "pose":
			return posed(bones, built, hand, goes, since, both);
		case "cheek":
			return cheeked(bones, built, hand, goes);
		case "whisper":
			return cupped(bones, built, hand, goes, false);
		case "call-out":
			for (const { side } of sides)
				if (both || side === hand) cupped(bones, built, side, goes, true);
			return;
		case "brood":
			return brooded(bones, built, hand, goes, both);
		case "laugh":
			return held(bones, built, free, goes);
		case "weep":
			return wiped(bones, built, free, goes, since);
		case "relief":
			return onBreast(bones, built, hand, goes);
		case "myself":
			return onBreast(bones, built, hand, goes, meant(since));
		case "face-palm":
			return buried(bones, built, hand, goes, since);
		case "listen":
			return harked(bones, built, hand, goes);
		case "shrug":
			return shrugged(bones, built, free, much, since);
		case "count":
			return counted(bones, built, hand, much, since);
		case "rap":
			return rapped(bones, built, hand, much, since, long);
		case "so-big":
			return measured(bones, built, free, much, since);
		case "peer":
			return shaded(bones, built, hand, goes);
		case "hush":
			return hushed(bones, built, hand, goes);
		case "kneel":
			return begged(bones, built, free, goes, since);
		case "search":
			return searched(bones, built, hand, free, goes, since);
		case "stretch":
			return stretched(bones, built, much, since);
		case "one-foot":
			for (const side of free) outstretched(bones, built, side, much, since);
			return;
	}
}
/** Of an arm's length: how far before a shoulder two palms are clear of the breast, so high over that. */
function clearOf({ arm, trunk, ...built }: Built, up: number) {
	const from = new Bones(built, built.idle.at(0)).at("left_arm");
	const far = [-0.08, -0.04, 0, 0.04].map((more) =>
		farAt(trunk, from.y + up * arm + more, 0),
	);
	return (Math.max(...far) + trunk.middle + 0.045 - from.z) / arm;
}
/** Metres by which a thigh is less far ahead than it is so little higher where there is a hole in what they wear. */
const HOLE = 0.05;
/** A palm on the thigh of its own side, further down it the further they bow. */
function onThigh(bones: Bones, built: Built, side: Side, much: number) {
	const stands = new Bones(built, built.idle.at(0));
	const leg = `${side}_leg`;
	const high = stands.at("hips").y - 0.25;
	const round = 24 * sideOf(side);
	const [far, above] = [0, 0.055].map((up) =>
		farAt(built.trunk, high + up, (round * Math.PI) / 180),
	);
	// (Where a mesh is coarse there may be no corner but of the leg in a coat.)
	const hole = above! - far!;
	const off = 0.036 + (hole > HOLE ? hole : 0);
	const { at } = onTrunk(built.trunk, high, round, off);
	const palm = at
		.sub(stands.at(leg))
		.applyQuaternion(bones.turn(leg).multiply(stands.turn(leg).invert()))
		.add(bones.at(leg));
	const how = {
		into: [0, 0.1, -1],
		along: [-0.2, -1, -0.16],
		aside: 40,
		curl: 0.25,
	} as const;
	laid(bones, palmAt(bones, built, side, palm, how).turns, much);
	// (Before their hips on the way there, and not through them.)
	away(bones, side, 0, -24 * much * (1 - much));
}
/** An arm relaxed towards it, and one finger. */
function pointed(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	to = new Vector3(0, 1.2, 4),
) {
	const g = sideOf(side);
	const shoulder = bones.at(`${side}_arm`);
	const way = to.clone().sub(shoulder);
	const dist = way.length();
	const round = clamp(g * Math.atan2(way.x, way.z), -0.3, 1.4);
	const up = clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.9, 0.7);
	const dir = new Vector3(
		g * Math.sin(round) * Math.cos(up),
		Math.sin(up),
		Math.cos(round) * Math.cos(up),
	).normalize();
	const reach = clamp((dist - 0.34) / built.arm, 0.76, 0.94);
	const palm = shoulder.clone().addScaledVector(dir, reach * built.arm);
	palm.y -= 0.04 * built.arm;
	const raw = to.clone().sub(palm);
	const aim =
		raw.length() > 0.2 && raw.clone().normalize().dot(dir) > 0.75
			? raw.normalize()
			: dir.clone();
	const sideAxis = new Vector3().crossVectors(Y, aim).normalize();
	const downPerp = new Vector3().crossVectors(aim, sideAxis).normalize();
	const into = downPerp
		.clone()
		.multiplyScalar(0.55)
		.addScaledVector(sideAxis, -g * 0.83)
		.normalize();
	const shown = (curl: number) =>
		arm(
			bones,
			built,
			side,
			{ palm, into, along: aim },
			{ aside: 40, curl, firm: 1, along: aim, low: 0.45 },
		).turns;
	const [fist, open] = [shown(3.4), shown(0.04)];
	const turns = new Map(
		[...fist].map(([name, turn]) => [
			name,
			name.includes("_index_") ? open.get(name)! : turn,
		]),
	);
	laid(bones, turns, much);
}
/** The hand that they do it with: the free one, or that on the side where it is. */
export const handFor = (
	{ how }: Pick<Gesture, "how">,
	free: Side | undefined,
	seed: number,
	to?: Vector3,
): Side =>
	free ??
	(how === "point" && to && Math.abs(to.x) > 0.3
		? to.x > 0
			? "left"
			: "right"
		: seed % 5
			? "right"
			: "left");
