/**
 * What two do together: they hold hands, shake them, spell into them, hug, dance or wrestle. Each finds by themselves where the two meet, from how both are built,
 * so that their hands are at the same places. All places are from the middle between their own feet, on the ground there;
 * the other stands before them, and faces them.
 */
import { type Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Stature } from "../../../src/player";
import { arm, laid, type How, type Touch } from "./arms";
import type { Built } from "./built";
import { grappling } from "./grappling";
import { stood } from "./legs";
import { leastBent } from "./lifting";
import { type Side, sides } from "./people";
import { sideOf } from "./poses";
import type { FootNow } from "./steps";
import { farAt, onTrunk } from "./trunk";
import { about, Bones, both, clamp, eased, mix, span, X, Y, Z } from "./turns";

type Together = NonNullable<PersonNow["together"]>;
/** The other: how they are built, how far before them, and metres that they stand higher. */
export type Other = Stature & { far: number; up: number };

/** Seconds in which they come to it, and in which they let go. */
const TIMES = {
	"hold-hands": [1.3, 1.1],
	"shake-hands": [1.05, 1],
	"hand-spelling": [1.35, 1.2],
	hug: [1.5, 1.4],
	dance: [1.3, 1.1],
	grapple: [1.1, 1.1],
} as const satisfies Record<Together["how"], unknown>;
/** Seconds from one step to that side to the next, and in which a dance begins and ends. */
const SWAYS = 1.9;
/** And from one push of whoever wrestles to the next. */
const PUSHES = 2.7;
const BEGINS = 1.1;

export type Pair = Together & {
	/** How far they are with it. */
	much: number;
	/** How far they sway to their left just now, -1 to 1; or how far they push the other back. */
	sway: number;
};
export function pairNow(now: Together): Pair {
	const { how, since, long, leads } = now;
	const [comes, goes] = TIMES[how];
	const much =
		span(since, 0, comes, 0.35) * (1 - span(since, long - goes, long, 0.35));
	const [first, last] = [comes, long - goes];
	const part =
		how === "dance" || how === "grapple"
			? eased(since, first, first + BEGINS) *
				(1 - eased(since, last - BEGINS, last))
			: 0;
	const often = how === "grapple" ? PUSHES : SWAYS;
	const turn = (2 * Math.PI * (since - first)) / often;
	return { ...now, much, sway: (leads ? 1 : -1) * part * Math.sin(turn) };
}

/** Degrees that they bend to the other, and metres that their knees let them down for it. */
type Lean = { pitch: number; sinks: number };
/** Who hugs bends from the hips, their back straight: so the other knows where it is. Whoever is taller comes down. */
function hugging(own: Stature, other: Stature & { up: number }): Lean {
	const taller = own.shoulders - other.shoulders - other.up;
	return {
		pitch: 5 + clamp(74 * (taller - 0.08), 0, 38),
		sinks: clamp(0.34 * (taller - 0.12), 0, 0.17),
	};
}
/** Degrees that both lean to each other for it at the most, and metres that are left between their breasts. */
const CLOSER = 16;
const TOUCH = 0.01;
/** Metres that the hips go back for what bends them. */
const backed = (pitch: number) => 0.22 * Math.sin((pitch * Math.PI) / 180);
/** Degrees and metres that whoever hugs is over to their left: so their heads go by each other. */
const PAST = { hips: 7, neck: 15, head: 6, aside: 0.03 };
const past = (much: number, pitch: number) =>
	about(Z, -PAST.hips * much).multiply(about(X, pitch));
function leant(bones: Bones, { pitch, sinks }: Lean, hugs = 0) {
	const hips = hugs ? pitch : 0.62 * pitch;
	bones.add("hips", past(hugs, hips));
	if (hugs) bones.add("neck", about(Z, -PAST.neck * hugs));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, (pitch - hips) / 3));
	bones.hips.x += PAST.aside * hugs;
	bones.hips.z -= backed(pitch);
	bones.hips.y -= sinks;
	return { deep: clamp(3 * sinks), open: 60 * sinks, pitch: hips };
}
/** The breast and the face of somebody who leans, up the middle of them: how high each place is, and how far before their feet. */
function fronts({ trunk, hips, shoulders, eyes, face }: Stature, lean: Lean) {
	const [, y, z] = hips;
	const turn = (lean.pitch * Math.PI) / 180;
	const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
	const back = backed(lean.pitch);
	const goes = (up: number, ahead: number): readonly [number, number] => [
		y + up * cos - ahead * sin - lean.sinks,
		z + ahead * cos + up * sin - back,
	];
	const breast = Array.from({ length: 24 }, (_, i) => {
		const up = (i / 23) * (shoulders + 0.08 - y);
		return goes(up, trunk.middle + farAt(trunk, y + up, 0) - z);
	});
	// (Their head stays upright.)
	const [high, ahead] = goes(eyes - y, face - z);
	const head = [-0.15, -0.12, -0.08, -0.04, 0, 0.04, 0.08].map(
		(up) => [high + up, ahead] as const,
	);
	return { breast, head };
}
/**
 * Two who hug lean to each other, both as far more as it takes for their breasts to touch, or the face of one the breast of
 * the other: says how they do, and the other.
 */
function closing(own: Stature, other: Other): readonly [Lean, Lean] {
	const [mine, theirs] = [
		hugging(own, other),
		hugging(other, { ...own, up: -other.up }),
	];
	const more = (lean: Lean, by: number) => ({
		...lean,
		pitch: lean.pitch + by,
	});
	let by = CLOSER;
	for (; by > 0; by--) {
		const [a, b] = [
			fronts(own, more(mine, by)),
			fronts(other, more(theirs, by)),
		];
		// (Face to face they go by each other.)
		const off = [
			[a.breast, b.breast],
			[a.head, b.breast],
			[a.breast, b.head],
		].flatMap(([own, others]) =>
			own!.flatMap(([high, ahead]) =>
				others!.flatMap(([y, z]) =>
					Math.abs(high - y - other.up) < 0.03 ? [other.far - ahead - z] : [],
				),
			),
		);
		if (Math.min(...off) > TOUCH) break;
	}
	return [more(mine, by), more(theirs, by)];
}
/**
 * Where a place on the back of whoever hugs them is, that is there as they stand upright; and which way is out from it.
 * `lean`: how the other does.
 */
function onOther(
	other: Other,
	lean: Lean,
	high: number,
	degrees: number,
): { at: Vector3; out: Vector3 } {
	const place = onTrunk(other.trunk, high, degrees, 0);
	const [, y, z] = other.hips;
	const turn = past(1, lean.pitch);
	const hips = new Vector3(0, y, z);
	const at = place.at.sub(hips).applyQuaternion(turn).add(hips);
	at.y += other.up - lean.sinks;
	at.x += PAST.aside;
	at.z -= backed(lean.pitch);
	const out = place.out.applyQuaternion(turn);
	// (They look the other way.)
	return {
		at: new Vector3(-at.x, at.y, other.far - at.z),
		out: new Vector3(-out.x, out.y, -out.z),
	};
}

/** Metres to either side that hands meet; how high, for each metre that the eyes of both are; and metres from palm to palm. */
const WIDE = { "hold-hands": 0.15, dance: 0.2 };
const HIGH = 0.62;
/** The same where one hand of each is enough: as high as an arm that is bent has it. */
const HIGHER: Partial<Record<Pair["how"], number>> = {
	"shake-hands": 0.655,
	"hand-spelling": 0.7,
};
const THICK = 0.024;
const HOLDS: How = {
	aside: 34,
	curl: 0.75,
	along: new Vector3(0, 0, 1),
	firm: 1,
	low: 0.9,
};
type Holds = { touch: Touch; how: How };
/** A hand that has the other's, if it has: those of whoever leads are under them. */
function clasped(
	own: Stature,
	other: Other,
	pair: Pair,
	side: Side,
): Holds | undefined {
	const { how, leads, sway } = pair;
	const g = sideOf(side);
	const theirs = other.eyes + other.up;
	const high =
		((HIGHER[how] ?? HIGH) * (2 * own.eyes * theirs)) / (own.eyes + theirs);
	const middle = new Vector3(0, high, other.far / 2);
	if (how === "shake-hands") return shaken(middle, pair, side);
	if (how === "hand-spelling") return spelt(middle, pair, side);
	const under = leads ? -1 : 1;
	const touch = {
		palm: new Vector3(
			g * WIDE[how as keyof typeof WIDE] + 0.09 * sway,
			high + (under * THICK) / 2 + 0.03 * sway * sway,
			other.far / 2 - 0.015,
		),
		into: new Vector3(0, -under, 0),
		about: THICK,
		along: new Vector3(-0.18 * g, 0, 1).normalize(),
	};
	return { touch, how: HOLDS };
}
/** How often a hand is shaken in a second, and metres that it goes up and down. */
const SHAKES = 1.75;
const DEEP = 0.022;
/** Their right hands, palm to palm, that go up and down and come to rest again. */
function shaken(
	middle: Vector3,
	{ since, long }: Pair,
	side: Side,
): Holds | undefined {
	if (side === "left") return undefined;
	const [from, to] = [1, Math.max(2.2, long - 1.1)];
	const goes =
		eased(since, from, from + 0.3) * (1 - eased(since, to - 0.5, to));
	middle.y += DEEP * goes * Math.sin(2 * Math.PI * SHAKES * (since - from));
	middle.x -= THICK / 2;
	const along = new Vector3(0.12, 0.06, 1).normalize();
	return {
		touch: { palm: middle, into: new Vector3(1, 0, 0), about: THICK, along },
		how: { ...HOLDS, along, curl: 0.62 },
	};
}
/** Metres that the hand which spells is over the palm that it spells into, how often it touches that in a second, and how far it goes about on it. */
const OVER_PALM = 0.052;
const TAPS = 2.6;
const ABOUT = 0.014;
/** The open hand of the one, that lies in the left of whoever leads; whose right one spells into it. */
function spelt(
	middle: Vector3,
	{ leads, since, much }: Pair,
	side: Side,
): Holds | undefined {
	// (It is the right one of whoever reads: to the left of whoever spells.)
	const aside = 0.05;
	if (!leads) {
		if (side === "left") return undefined;
		const along = new Vector3(0.25, 0.05, 1).normalize();
		return {
			touch: {
				palm: middle.setX(-aside),
				into: new Vector3(0, 1, 0),
				about: THICK,
				along,
			},
			how: { ...HOLDS, along, curl: 0.22 },
		};
	}
	middle.x = aside;
	if (side === "left") {
		const along = new Vector3(-0.35, 0, 1).normalize();
		middle.y -= THICK;
		return {
			touch: { palm: middle, into: new Vector3(0, 1, 0), about: THICK, along },
			how: { ...HOLDS, along, curl: 0.5 },
		};
	}
	// (No two letters are alike: now more of the fingers are bent, and now fewer.)
	const letter =
		0.5 + 0.5 * Math.sin(2.9 * since + 1.7 * Math.sin(1.3 * since));
	const taps = Math.abs(Math.sin(Math.PI * TAPS * since));
	middle.add(
		new Vector3(
			ABOUT * Math.sin(2.1 * since) - 0.035,
			OVER_PALM + 0.016 * taps + 0.03 * (1 - much),
			ABOUT * Math.sin(3.1 * since + 1) - 0.035,
		),
	);
	const along = new Vector3(0.45, -0.42, 0.8).normalize();
	const into = new Vector3(0.1, -1, 0);
	into.addScaledVector(along, -along.dot(into)).normalize();
	return {
		touch: { palm: middle, into, along },
		how: { ...HOLDS, along, aside: 52, curl: mix(0.3, 1.5, letter) },
	};
}

const OVER: How = {
	aside: 92,
	curl: 0.32,
	along: new Vector3(0, -0.5, 1),
	firm: 1,
	low: -0.75,
};
const UNDER: How = {
	aside: 82,
	curl: 0.32,
	along: new Vector3(0, 0, 1),
	firm: 1,
	low: 0.35,
};
/**
 * How far round to the middle of the other's back a hand gets at most and at least that goes over their shoulder, or under
 * their arms, in degrees; and how high it may be, of the way from their hips to their shoulders.
 */
const ROUND = {
	over: { round: [162, 80], high: [0.86], how: OVER },
	under: { round: [150, 48], high: [0.42, 0.56, 0.7], how: UNDER },
} as const;
/** The same, from where their own frame is. */
const lowered = (to: Touch, { lift }: Built): Touch => ({
	...to,
	palm: to.palm.clone().setY(to.palm.y - lift),
});
/** Where on the other a hand of whoever hugs them is. */
type Lies = { over: boolean; round: number; high: number };
type Feet = Record<Side, FootNow>;
type Plan = { lean: Lean; hugs?: { theirs: Lean; lies: Record<Side, Lies> } };
function embraced(
	other: Other,
	lean: Lean,
	{ over, round, high }: Lies,
	side: Side,
): Touch {
	const g = sideOf(side);
	const { at, out } = onOther(other, lean, high, -g * round);
	const along = over
		? new Vector3(-0.35 * g, -0.8, 0.45)
		: new Vector3(-0.9 * g, 0.12, 0.4);
	along.addScaledVector(out, -along.dot(out)).normalize();
	return {
		palm: at.addScaledVector(out, 0.012),
		into: out.clone().negate(),
		about: 0.02,
		along,
	};
}

/** Two of them: `built` is their own. */
export function pairing(built: Built) {
	const { stature } = built;
	/** By with whom, where and how. */
	const known = new Map<string, Plan>();
	const leans = (much: number): Lean => ({
		pitch: 34 * much,
		sinks: 0.12 * eased(much, 0.5, 1.6),
	});
	const clasps = (other: Other, pair: Pair, side: Side) => {
		const holds = clasped(stature, other, pair, side);
		return holds && { ...holds, touch: lowered(holds.touch, built) };
	};
	const embraces = (other: Other, theirs: Lean, lies: Lies, side: Side) =>
		lowered(embraced(other, theirs, lies, side), built);

	/** The least that they bend for the hands of both to meet. */
	function meeting(pair: Pair, other: Other, feet: Feet): Plan {
		const still = { ...pair, sway: 0 };
		const much = leastBent(
			(much) => {
				const bones = new Bones(built, built.idle.at(0));
				stood(bones, built, feet, leant(bones, leans(much)));
				const far = ({ side }: { side: Side }) => {
					const holds = clasps(other, still, side);
					return holds
						? arm(bones, built, side, holds.touch, holds.how).far
						: 0;
				};
				return Math.max(...sides.map(far));
			},
			0.9,
			1.8,
		);
		return { lean: leans(much) };
	}
	/** As far round the other as each arm reaches. */
	function round({ leads }: Pair, other: Other, feet: Feet): Plan {
		const [lean, theirs] = closing(stature, other);
		const bones = new Bones(built, built.idle.at(0));
		stood(bones, built, feet, leant(bones, lean, 1));
		const higher = stature.shoulders - other.shoulders - other.up;
		const over = Math.abs(higher) > 0.03 ? higher > 0 : !!leads;
		const { round, high, how } = ROUND[over ? "over" : "under"];
		const [low, tall] = [other.hips[1], other.shoulders - other.hips[1]];
		const lies = both((side) => {
			let best: Lies | undefined;
			let least = Infinity;
			for (let to: number = round[0]; to >= round[1]; to -= 6)
				for (const part of high) {
					const it = { over, round: to, high: low + part * tall };
					const place = embraces(other, theirs, it, side);
					const { far } = arm(bones, built, side, place, how);
					if (far < least) [best, least] = [it, far];
					if (far < 0.94) return it;
				}
			return best!;
		});
		return { lean, hugs: { theirs, lies } };
	}
	function planOf(pair: Pair, other: Other, feet: Feet) {
		const at = [other.far, other.up, other.eyes].map((it) => it.toFixed(3));
		const key = `${pair.how} ${pair.with} ${pair.leads} ${at}`;
		let plan = known.get(key);
		if (!plan) {
			plan = (pair.how === "hug" ? round : meeting)(pair, other, feet);
			if (known.size > 32) known.clear();
			known.set(key, plan);
		}
		return plan;
	}

	/**
	 * Bends them to the other, and has them sway, before their legs are set under them; says how, and where their feet are,
	 * and has their hands do it once all else of them is as it will be.
	 */
	return (bones: Bones, pair: Pair, other: Other, feet: Feet) => {
		if (pair.how === "grapple")
			return grappling(bones, built, pair, other, feet);
		const { much, sway } = pair;
		const { lean, hugs } = planOf(pair, other, feet);
		const own = { pitch: much * lean.pitch, sinks: much * lean.sinks };
		const bent = leant(bones, own, hugs ? much : 0);
		const lay = (bones: Bones) => {
			for (const { side } of sides) {
				const lies = hugs?.lies[side];
				const holds = lies
					? {
							touch: embraces(other, hugs!.theirs, lies, side),
							how: ROUND[lies.over ? "over" : "under"].how,
						}
					: clasps(other, pair, side);
				if (!holds) continue;
				const { touch, how } = holds;
				laid(bones, arm(bones, built, side, touch, how).turns, much);
			}
		};
		if (!sway) return { bent, feet, lay };
		bones.hips.x += 0.055 * sway;
		bones.hips.y -= 0.012 * (1 - Math.abs(sway));
		bones.add("hips", about(Z, 2.5 * sway));
		bones.add("spine_1", about(Z, -5 * sway));
		bones.add("spine_3", about(Y, 5 * sway));
		const steps = both((side) => {
			// (The foot without their weight comes off the ground.)
			const up = 0.05 * eased(-sideOf(side) * sway, 0.25, 1);
			const foot = feet[side];
			if (!up) return foot;
			const ankle = foot.ankle.clone();
			ankle.y += up;
			return { ...foot, ankle, down: false };
		});
		return { bent, feet: steps, lay };
	};
}

/** What their head does of it. */
export function nodded({ how, much, sway, leads }: Pair): Quaternion {
	if (how === "shake-hands") return about(X, 5 * much);
	// (Whoever reads with a hand has their face up, as one who listens.)
	if (how === "hand-spelling")
		return about(X, (leads ? 6 : -4) * much).multiply(
			about(Z, leads ? 0 : 6 * much),
		);
	// (Their brow is beside that of the other.)
	if (how === "grapple")
		return about(X, 4 * much).multiply(about(Z, -13 * much));
	if (how === "hug")
		return about(X, 6 * much).multiply(about(Z, -PAST.head * much));
	return about(Z, mix(0, -4, Math.abs(sway)) * Math.sign(sway));
}
