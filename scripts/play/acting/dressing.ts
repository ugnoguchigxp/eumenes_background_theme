/**
 * Getting on what is worn round a neck, in hair or before a face, and off again; and lowering a veil or lifting it. Somebody does
 * it to themselves, or to another who bows to them: how far each part of either is with it, and where hands go. Places
 * are in their own frame.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import {
	type Dress,
	dresses,
	type PersonNow,
	type Worn,
} from "../../../src/play";
import type {
	Around,
	Fitted,
	Grip,
	Hold,
	PropDrawn,
} from "../../../src/player";
import { arm, between, handAt, type How, laid, type Touch } from "./arms";
import type { Built } from "./built";
import { looked } from "./gaze";
import { mirrored, ROUND } from "./handing";
import { kept } from "./kept";
import { stood } from "./legs";
import {
	type Bent,
	crouched,
	type Doing,
	gripped,
	leastBent,
	type Lifting,
	lifting,
	REACHING,
	touched,
} from "./lifting";
import type { Side } from "./people";
import type { FootNow } from "./steps";
import { about, Bones, clamp, eased, mix, span, X, Y, Z } from "./turns";
import type { Fit } from "./wearing";

type Use = NonNullable<PersonNow["use"]>;
type Goes = Pick<Doing, "when" | "knees" | "back">;
/** How far whoever does it is with it. */
type Doer = {
	/** How far the thing has come from where they carry it to where it is worn, and it has turned half round for that. */
	way: number;
	rounds: number;
	/** How much their hands go for it, and metres that they are off it. */
	reach: number;
	off: number;
	busy: number;
	looks: number;
	bends: Goes;
};
/** The part of a lift up to which a hand goes with the hem: from over the brow on, it falls back by itself. */
const LETS = 0.4;

const down = (t: number, to: number, from: number): Goes => {
	const [a, b] = [eased(t, 0, to), eased(t, from, 1)];
	return { when: a + b, knees: a * (1 - b), back: a * (1 - b) };
};
function doer({ how, since, long }: Pick<Use, "how" | "since" | "long">): Doer {
	const t = clamp(since / long);
	const none = { way: 0, rounds: 0 };
	switch (how as Dress) {
		case "put-on":
			return {
				way: span(t, 0.05, 0.5),
				rounds: span(t, 0.1, 0.42),
				reach: 1 - span(t, 0.6, 0.95),
				off: 0.09 * span(t, 0.52, 0.68),
				busy: 1 - span(t, 0.7, 1),
				looks: eased(t, 0, 0.16) * (1 - eased(t, 0.8, 1)),
				bends: down(t, 0.4, 0.62),
			};
		case "take-off":
			return {
				...none,
				way: span(t, 0.42, 0.9),
				reach: span(t, 0.03, 0.34),
				off: 0.09 * (1 - span(t, 0.2, 0.38)),
				busy: span(t, 0, 0.25),
				looks: eased(t, 0.45, 0.65) * (1 - eased(t, 0.85, 1)),
				bends: down(t, 0.3, 0.6),
			};
		default: {
			const leaves = how === "lift" ? 0.51 : 0.72;
			return {
				...none,
				reach: span(t, 0.03, 0.31) * (1 - span(t, leaves, 0.96)),
				off:
					0.05 * (1 - span(t, 0.16, 0.31)) +
					0.09 * span(t, leaves - 0.02, leaves + 0.12),
				busy: span(t, 0, 0.2) * (1 - span(t, 0.75, 1)),
				looks: eased(t, 0, 0.16) * (1 - eased(t, 0.8, 1)),
				bends: down(t, 0.31, 0.66),
			};
		}
	}
}
/** How far whoever is dressed by another has bowed to them. */
function bowing({ since, long }: Pick<Use, "since" | "long">) {
	const t = clamp(since / long);
	return eased(t, 0.02, 0.32) * (1 - eased(t, 0.68, 1));
}

/** Metres to either side of the middle at which hands take a hem, and one hand alone does. */
const ASIDE = [0.115, 0.03] as const;
/** A hand on a hem: it pinches it from before and a little below (or from the side and below for one's own veil). */
function pinching(
	{ at, out }: { at: Vector3; out: Vector3 },
	off: number,
	self = false,
	side?: Side,
) {
	if (self && side) {
		const g = side === "left" ? 1 : -1;
		const fwd = new Vector3(out.x, 0, out.z);
		if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
		else fwd.normalize();
		const sideIn = new Vector3()
			.crossVectors(Y, fwd)
			.normalize()
			.multiplyScalar(-g);
		const into = fwd
			.clone()
			.multiplyScalar(-0.58)
			.addScaledVector(sideIn, 0.78)
			.addScaledVector(Y, 0.22)
			.normalize();
		const along = fwd
			.clone()
			.multiplyScalar(-0.18)
			.addScaledVector(sideIn, 0.28)
			.addScaledVector(Y, 0.94)
			.normalize();
		const palm = at.clone().addScaledVector(into, -0.012 - off);
		return { palm, into, about: 0.03, along } satisfies Touch;
	}
	const into = out.clone().multiplyScalar(-1);
	into.y = Math.max(into.y, 0) + 0.45;
	into.normalize();
	const palm = at.clone().addScaledVector(into, -0.012 - off);
	const along = out.clone().multiplyScalar(-0.75);
	along.y += 0.75;
	return { palm, into, about: 0.03, along: along.normalize() } satisfies Touch;
}

/**
 * Of whoever dresses another, as that one takes them to be: how many metres before their mark their shoulders come, and
 * how high up, for each that their eyes are over the ground, having stepped up and having leant over as well; and how
 * much of their arms they stretch for it.
 */
const THEIRS = {
	shoulders: [
		[0.12, 0.79],
		[0.42, 0.7],
	],
	stretch: {
		neck: 0.85,
		face: 0.88,
		hair: 0.88,
		waist: 0.88,
		eyes: 0.88,
		wrist: 0.88,
		finger: 0.88,
	},
	lifts: 0.73,
} as const;
/**
 * How much of what brings them down to another is in their knees, and in their back: were both to bow where hands go
 * round a neck, they would have their faces in each other.
 */
const DIPS = {
	neck: { knees: 1, back: 0.45 },
	face: { knees: 0.7, back: 0.9 },
	hair: { knees: 0.7, back: 0.9 },
	eyes: { knees: 0.7, back: 0.9 },
	wrist: { knees: 0.4, back: 0.4 },
	finger: { knees: 0.4, back: 0.4 },
	// (What is at a side is there from the beginning of a scene, and is not put on.)
	waist: { knees: 0, back: 0 },
};
/** How much whoever gets a thing round their neck bows at the least. */
const BOWS = 0.35;
const ONE = new Vector3(1, 1, 1);
const partsOf = (place: Matrix4) => {
	const [at, turn] = [new Vector3(), new Quaternion()];
	place.decompose(at, turn, new Vector3());
	return { at, turn };
};

/** Degrees that whoever reaches round a neck leans to one side, and that their head tips further. */
const SWAY = { back: 11, head: 14 };
/** How far somebody has bowed to another, how much that is at the most, what they look at, and how they stand then. */
type Bow = {
	much: number;
	part: number;
	at: Vector3;
	on: Worn;
	bones: Bones;
};
/** All that hands of them do for one picture. */
export type Dressing = Doer & {
	how: Dress;
	/** The thing itself is in their hands, or has been: as they hold it, its left grip in their left hand. */
	thing?: {
		grips: Hold;
		/** As they carry it. */
		carries: Hold;
		goal(bones: Bones): Matrix4;
		/** It goes over a head. */
		over: boolean;
		/** What there is to turn yet for how it is drawn. */
		drawn: Matrix4;
	};
	/** How they get near to whom they dress, and how high that is; nobody does for themselves. */
	near?: { plan: Lifting; high: number };
	/** What they look at while they do it. */
	at?: Vector3;
	self: boolean;
	/** Bends them to one side, and says how their head goes with it: with its face beside that of the other, and not in it. */
	sways(bones: Bones): Quaternion;
	/** Lays their hands on a hem. */
	lay(bones: Bones): void;
};

export function dressings(built: Built, fits: (thing: PropDrawn) => Fit) {
	const plans = new WeakMap<PropDrawn, Map<string, Lifting>>();
	const bows = new WeakMap<PropDrawn, Map<string, number>>();

	/** Bent so far to whoever dresses them, as they stand otherwise, and looking there. */
	function bowed(
		much: number,
		feet: Record<Side, FootNow>,
		at: Vector3,
		on: Worn,
	) {
		const bones = new Bones(built, built.idle.at(0));
		const level = bones.turn("head");
		const bent = crouched(bones, built, DIPS[on], much, 0);
		stood(bones, built, feet, bent);
		const gaze = { ahead: { left: 0, down: 1, far: 3 }, how: 0 };
		const work = { at, much: 1 };
		looked(bones, built, { ...gaze, work }, level, new Quaternion());
		return bones;
	}
	/** What somebody has to do for another to get at what they wear, or are to wear. */
	function bow(
		{ dressed }: PersonNow,
		around: Around,
		back: Matrix4,
		feet: Record<Side, FootNow>,
	): Bow {
		const { what, how, by } = dressed!;
		const thing = around.prop(what);
		const fit = fits(thing);
		const other = around.seen(by);
		const eyes = other.y - around.groundAt(other.x, other.z);
		const theirs = other.clone().applyMatrix4(back);
		const putOn = how === "put-on";
		const { on } = thing.wears!;
		const over = on === "face";
		// (Whose head it is that something goes over looks at the ground before their feet.)
		const at = !putOn
			? theirs
			: on !== "neck"
				? new Vector3(0, 0.3 * built.eyes, 0.5)
				: theirs.clone().setY(theirs.y - 0.3);
		/** The places that hands have to get to. */
		const goals = (bones: Bones): Vector3[] => {
			if (!putOn)
				return [0, LETS].map(
					(much) => pinching(fit.hem!(bones, much, 0), 0).palm,
				);
			const place = fit.at(bones).multiply(ROUND);
			return gripped(withHands(thing.grips, 0, over ? 1 : 0)).map(
				({ grip }) => touched(grip, place).palm,
			);
		};
		const shoulders = THEIRS.shoulders.map(
			([before, high]) =>
				new Vector3(theirs.x, theirs.y - (1 - high) * eyes, theirs.z - before),
		);
		const all = kept(bows, thing, () => new Map<string, number>());
		const key = [how, ...theirs].join();
		const much =
			all.get(key) ??
			Math.max(
				putOn && on === "neck" ? BOWS : 0,
				leastBent(
					(much) => {
						const own = goals(bowed(much, feet, at, on));
						const far = shoulders.map((from) =>
							Math.max(
								// (Either hand is as far aside as its shoulder.)
								...own.map((it) => it.setX(from.x).distanceTo(from)),
							),
						);
						return Math.min(...far) / around.reach(by);
					},
					putOn ? THEIRS.stretch[on] : THEIRS.lifts,
					2.4,
				),
			);
		all.set(key, much);
		return {
			much,
			part: bowing(dressed!),
			at,
			on,
			bones: bowed(much, feet, at, on),
		};
	}
	/** Bends them for it. */
	const bends = (bones: Bones, { much, part, on }: Bow): Bent =>
		crouched(
			bones,
			built,
			{ knees: DIPS[on].knees * part, back: DIPS[on].back * part },
			much,
			0,
		);

	/** Of a thing as it is worn, in the frame of whoever puts it there. */
	const brought = ({ at, hem }: Fitted, back: Matrix4): Fitted => ({
		at: back.clone().multiply(at),
		...(hem && {
			hem: (much, aside) => {
				const it = hem(much, aside);
				return {
					at: it.at.applyMatrix4(back),
					out: it.out.transformDirection(back),
				};
			},
		}),
	});

	function does(
		now: PersonNow,
		{
			back,
			around,
			free,
			groundAt,
		}: {
			back: Matrix4;
			around: Around;
			/** The one hand that is free, if the other is not. */
			free: Side | undefined;
			groundAt(x: number, z: number): number;
		},
	): Dressing | undefined {
		const { use, holds, turned } = now;
		if (!use || !dresses(use.how)) return undefined;
		const { how, what, on } = use;
		const goes = doer(use);
		const thing = around.prop(what);
		const self = on === undefined;
		const wears = thing.wears!;
		// (Another looks at them: what is the right way round there is not so here.)
		const goal = (it: Matrix4) => (self ? it : it.multiply(ROUND));
		const worn = (bowed?: boolean) =>
			brought(around.worn(what, on!, bowed), back);
		const own = kept(plans, thing, () => new Map<string, Lifting>());
		/** Near to a place, with hands as far off it as these are. */
		const near = (
			place: Matrix4,
			grips: Hold,
			/** Metres from its middle that their feet and their face keep off it. */
			clear: number,
			further?: Hold,
		) => {
			const { at, turn } = partsOf(place);
			const key = [how, on, now.at, now.yaw, free, ...at.toArray(), ...turn]
				.map((it) => (typeof it === "number" ? it.toFixed(3) : it))
				.join();
			const plan =
				own.get(key) ??
				lifting(built, at.z, turn, { ...grips, thick: clear * 2 }, groundAt, {
					raised: true,
					leans: true,
					aside: at.x,
					...(further && { further }),
				});
			if (own.size > 32) own.clear();
			own.set(key, plan);
			return { plan, high: at.y };
		};

		const aside = !self && wears.on === "neck" ? goes.bends.back : 0;
		const sways = (bones: Bones) => {
			for (const name of ["spine_1", "spine_2", "spine_3"])
				bones.add(name, about(Z, (SWAY.back * aside) / 3));
			return about(Z, SWAY.head * aside);
		};
		if (how === "put-on" || how === "take-off") {
			// (Which way round they had it is known only as long as they do: from then on it is as it is worn.)
			const wrong = holds === what ? !!turned : !self;
			const flips =
				holds === what && !wears.alike && how === "put-on" && wrong === self;
			const base = wrong ? mirrored(thing.grips) : thing.grips;
			const part = how === "put-on" ? goes.way : 1 - goes.way;
			const rounds = flips ? goes.rounds : 0;
			const grips = withHands(base, rounds, wears.on === "face" ? part : 0);
			const fit = self ? fits(thing) : undefined;
			const place = self ? undefined : goal(worn().at);
			return {
				...goes,
				how,
				self,
				sways,
				thing: {
					grips,
					carries: base,
					over: wears.on === "face",
					goal: (bones) => place?.clone() ?? goal(fit!.at(bones)),
					drawn: new Matrix4()
						.makeRotationY(Math.PI * rounds)
						.premultiply(wrong ? ROUND : new Matrix4()),
				},
				...(!self && {
					near: near(
						goal(worn(true).at),
						withHands(base, 0, wears.on === "face" ? 1 : 0),
						0.1,
					),
					at: partsOf(place!).at,
				}),
				lay() {},
			};
		}

		const hands: Side[] = free ? [free] : ["left", "right"];
		const much = Math.min(LETS, use.much ?? 0);
		const asideOf = (side: Side) =>
			(side === "left" ? 1 : -1) *
			(free ? ASIDE[1] : ASIDE[0]) *
			(self ? 1 : -1);
		const touches = (hem: NonNullable<Fitted["hem"]>, much: number, off = 0) =>
			hands.map((side) => ({
				side,
				to: pinching(hem(much, asideOf(side)), off, self, side),
			}));
		if (!self && !worn().hem) throw new RangeError(`${what} has no hem`);
		const reached = () => {
			const { hem } = worn(true);
			const middle = hem!(0, 0).at;
			const hold = (much: number): Hold => {
				const grips: { -readonly [K in Side]?: Grip } = {};
				for (const { side, to } of touches(hem!, much))
					grips[side] = {
						palm: to.palm.sub(middle).toArray(),
						into: to.into.toArray(),
						along: to.along.toArray(),
					};
				return grips;
			};
			return near(new Matrix4().setPosition(middle), hold(0), 0.2, hold(LETS));
		};
		const fit = self ? fits(thing) : undefined;
		return {
			...goes,
			how,
			self,
			sways,
			...(!self && { near: reached(), at: worn().hem!(much, 0).at }),
			lay(bones) {
				const hem = fit
					? (m: number, a: number) => fit.hem!(bones, m, a)
					: worn().hem!;
				const manner = self
					? { ...REACHING, aside: 108, low: 0.75, firm: 0.85, curl: 0.9 }
					: { ...REACHING, aside: 68, low: 0.45, firm: 0.8, curl: 1 };
				for (const { side, to } of touches(hem, much, goes.off)) {
					const way = between(handAt(bones, built, side), to, goes.reach);
					if (self) way.palm.z += 0.06 * Math.sin(Math.PI * goes.reach);
					const { turns } = arm(bones, built, side, way, manner);
					laid(bones, turns, eased(goes.reach, 0, 0.12));
				}
			},
		};
	}

	return { bow, bends, does };
}

/**
 * The hands on a thing that has turned so far between them, of half a turn: they come together while it is on edge. What
 * goes over a head they have by its two ends by the time that it is there (`over`), and not on their palms.
 */
function withHands(grips: Hold, rounds: number, over: number): Hold {
	const { left, right, thick = 0 } = grips;
	const together = Math.sin(Math.PI * rounds) ** 2;
	const at = (grip: Grip, g: 1 | -1): Grip => {
		const [x, y, z] = grip.palm;
		const [a, b, c] = grip.into;
		const into = new Vector3(mix(a, -g, over), mix(b, 0.25, over), c);
		return {
			...grip,
			palm: [
				mix(
					mix(x, g * Math.max(0.02, Math.min(thick, 0.03)), together),
					g * 0.205,
					over,
				),
				mix(y, 0, over),
				z,
			],
			into: into.normalize().toArray(),
		};
	};
	return {
		...grips,
		...(left && { left: at(left, 1) }),
		...(right && { right: at(right, -1) }),
	};
}

/** Where the thing is between hands that carry it and where it is worn: over a head it comes from above, not through a face. */
export function onItsWay(
	carry: Matrix4,
	goal: Matrix4,
	way: number,
	{ over, self }: { over: boolean; self: boolean },
) {
	const [from, to] = [partsOf(carry), partsOf(goal)];
	const by = from.at.clone().lerp(to.at, 0.5);
	if (over)
		by.set(
			mix(from.at.x, to.at.x, 0.5),
			to.at.y + (self ? 0.1 : 0.16),
			self ? from.at.z + 0.16 : mix(from.at.z, to.at.z, 0.15),
		);
	else if (self) by.z = Math.max(from.at.z, to.at.z) + 0.1;
	const at = from.at
		.clone()
		.lerp(by, way)
		.lerp(by.clone().lerp(to.at, way), way);
	return new Matrix4().compose(at, from.turn.slerp(to.turn, way), ONE);
}

/** The thing no further off than their arms are long, on its way to somebody. */
export function inReach(
	bones: Bones,
	built: Built,
	grips: Hold,
	place: Matrix4,
	manner: How,
) {
	const { at, turn } = partsOf(place);
	for (let round = 0; round < 4; round++) {
		const now = new Matrix4().compose(at, turn, ONE);
		const back = new Vector3();
		for (const { side, grip } of gripped(grips)) {
			const to = touched(grip, now);
			const { far } = arm(bones, built, side, to, manner);
			if (far > 0.96)
				back.add(
					bones
						.at(`${side}_arm`)
						.sub(to.palm)
						.setLength((far - 0.96) * built.arm),
				);
		}
		if (!back.lengthSq()) break;
		at.add(back);
	}
	return new Matrix4().compose(at, turn, ONE);
}
/** Degrees that a head goes down as something is laid round its neck by their own hands. */
export const nods = ({ self, way, how }: Dressing, on: string) =>
	about(X, self && on === "neck" && how === "put-on" ? 7 * way : 0);
