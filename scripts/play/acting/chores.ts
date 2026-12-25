/**
 * The work of every day: how a thing is turned, and where it is, while somebody eats it, wipes, stirs, writes or mends with
 * it or washes it; and two hands that wash each other. All places are in their own frame.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { V } from "../../../src/algorithms/vector";
import { BITES, type Chore, type PersonNow } from "../../../src/play";
import type { Around, Grip, Hold, PropDrawn, Used } from "../../../src/player";
import { arm, between, handAt, laid, type Touch } from "./arms";
import type { Built } from "./built";
import { type Lifting, lifting, REACHING } from "./lifting";
import { handOf, turnedBy } from "./single";
import { about, all, both, clamp, eased, mix, span, X, Y, Z } from "./turns";
import type { Tool, Using } from "./using";

type Use = NonNullable<PersonNow["use"]>;
type Bends = Using["bends"];

const [OPENS, SHUT] = BITES.eat;
/** How far somebody is with it, `t` being the part of it that is over, and `down` the part in which they bend to it. */
export function choreNow(
	how: Chore,
	t: number,
	bent: (a: number, b: number) => Bends,
	down = 0,
): Omit<Using, "back"> {
	if (how === "eat") {
		const much = span(t, 0.01, OPENS - 0.03) * (1 - span(t, SHUT + 0.03, 0.74));
		const bites = eased(t, OPENS - 0.06, OPENS) * (1 - eased(t, SHUT, 0.46));
		return {
			much,
			goes: bites,
			looks: 0,
			bends: { when: 0, knees: 0, back: 0 },
		};
	}
	const [on, off] = [down, 1 - down];
	return {
		much: span(t, 0, on) * (1 - span(t, off, 1)),
		goes: clamp((t - on) / (off - on)),
		looks: eased(t, 0, 0.12) * (1 - eased(t, 0.86, 1)),
		bends: bent(on, off),
	};
}

/**
 * Degrees that something is turned as it is bitten: to the side of the hand, for that not to be right before their mouth;
 * down at its far edge; and over, so that a slice lies on the hand.
 */
const BITTEN = { flat: [8, 4, 168], round: [44, 30, 40] } as const;
/** Degrees that a spoon is off upright in a cup, its end away from them; metres that this is beyond the middle, and goes round there. */
const LEANS = 28;
const BEYOND = 0.013;
const ROUND = 0.012;
/** Which way a cup is from them. */
const wayTo = ({ on }: Tool) =>
	new Quaternion().setFromAxisAngle(Y, Math.atan2(on!.x, Math.max(0.1, on!.z)));
/** How often a cloth goes there and back, a spoon round, and what is washed up and down. */
const WIPES = 3;
const STIRS = 3;
const DIPS = 4;
/** Degrees that a pen leans back to whoever writes; how many lines they write, how wide, and how far one is below another. */
const SLANTS = 34;
const LINES = 4;
const [LINE, BELOW] = [0.12, 0.022];
/** How often a tool goes there and back, and degrees that it goes round what it turns. */
const PULLS = 5;
const SWEEP = 24;
/** Where a pen is on its lines, to the right of their middle and nearer to whoever writes, and how far off the sheet. */
function penned(goes: number): Vector3 {
	const at = clamp(goes) * LINES;
	const line = Math.min(LINES - 1, Math.floor(at));
	const t = at - line;
	// (Along the line, and back over it to where the next begins.)
	const along = t < 0.8 ? t / 0.8 : 1 - eased(t, 0.8, 1);
	const back = line < LINES - 1 ? eased(t, 0.8, 1) : 0;
	const writes = t < 0.8 ? ends(t / 0.8) : 0;
	return new Vector3(
		(0.5 - along) * LINE,
		0.012 * (t > 0.8 ? Math.sin((Math.PI * (t - 0.8)) / 0.2) : 0),
		((LINES - 1) / 2 - line - back) * BELOW +
			0.004 * writes * Math.sin(2 * Math.PI * 7 * t),
	);
}
/** How far round a tool is: on slowly, and back a little faster. */
const pulled = (goes: number) => {
	const t = (clamp(goes) * PULLS) % 1;
	return ends(goes) * (2 * (eased(t, 0, 0.6) - eased(t, 0.62, 1)) - 1);
};
/** Metres to either side that a cloth goes on a table, and how much of that its middle is on the side of the hand: it does not get as far across. */
const WIDE = 0.13;
const OWN = 0.5;

/** How a thing is turned that is just now where it is used, `goes` being how far that has gone. */
function turnedTo(tool: Tool, how: Chore, goes: number): Quaternion {
	const { grips, used } = tool;
	const side = handOf(grips);
	const g = side === "left" ? 1 : -1;
	const grip = side && grips[side]!;
	switch (how) {
		case "eat": {
			// (The side that is bitten off comes to their face.)
			const [aside, down, over] =
				BITTEN[grip!.into[1] < -0.7 ? "flat" : "round"];
			return all(
				about(Y, g * aside),
				about(X, down),
				about(Z, -g * over),
				new Quaternion().setFromUnitVectors(
					new Vector3(Math.sign(used.at[0]), 0, 0),
					new Vector3(0, 0, -1),
				),
			);
		}
		case "wipe":
			return turnedBy(
				grip!,
				new Vector3(0, -1, 0),
				new Vector3(-0.4 * g, 0, 1).normalize(),
			);
		case "stir": {
			const way = wayTo(tool);
			const down = new Vector3(0, -1, 0)
				.applyQuaternion(about(X, -LEANS))
				.applyQuaternion(way);
			const looks = new Vector3(-g, 0, 0).applyQuaternion(way);
			return turnedBy(grip!, looks, down);
		}
		case "write": {
			// (The end of the pen comes back over the hand, and to its side.)
			const down = new Vector3(0, -1, 0)
				.applyQuaternion(about(X, -SLANTS))
				.applyQuaternion(about(Z, g * 14));
			return turnedBy(grip!, new Vector3(-g, -0.25, 0.1).normalize(), down);
		}
		case "mend":
			// (It lies flat, across before them, and the hand is at its far end.)
			return turnedBy(
				grip!,
				new Vector3(0, -1, 0),
				new Vector3(0, 0, 1).applyQuaternion(
					about(Y, SWEEP * pulled(goes) + g * 20),
				),
			);
		case "wash":
			return about(
				X,
				14 + 14 * Math.sin(2 * Math.PI * DIPS * goes) * ends(goes),
			);
	}
}
/** 1 for the left hand. */
const sideOf = ({ grips }: Tool) => (handOf(grips) === "left" ? 1 : -1);
/** From nothing to all and back to nothing: what goes to and fro begins and ends at rest. */
const ends = (goes: number) =>
	eased(goes, 0, 0.12) * (1 - eased(goes, 0.88, 1));

/** How far off its place on the other thing, or on the table, it is then. */
function offBy(tool: Tool, how: Chore, goes: number): Vector3 {
	const { wide = WIDE } = tool;
	const part = ends(goes);
	const turn = 2 * Math.PI * goes;
	switch (how) {
		case "wipe":
			return new Vector3(
				wide * (Math.sin(WIPES * turn) + OWN * sideOf(tool)),
				0,
				0.2 * wide * Math.sin(2 * WIPES * turn),
			).multiplyScalar(part);
		case "stir":
			return new Vector3(
				ROUND * Math.sin(STIRS * turn),
				0,
				ROUND * Math.cos(STIRS * turn),
			)
				.multiplyScalar(part)
				.add(new Vector3(0, 0, BEYOND).applyQuaternion(wayTo(tool)));
		case "write":
			return penned(goes);
		case "wash":
			return new Vector3(
				0,
				0.03 * Math.cos(DIPS * turn),
				0.035 * Math.sin(DIPS * turn),
			).multiplyScalar(part);
		default:
			return new Vector3();
	}
}

const ONE = new Vector3(1, 1, 1);
/** Where it is while it is done, on what lies there or at `lips`; `over`: metres above that, as it comes and goes. */
export function choreAt(
	tool: Tool,
	how: Chore,
	{ goes, much }: Pick<Using, "goes" | "much">,
	lips?: Vector3,
): { turn: Quaternion; middle: Vector3 } {
	const turn = turnedTo(tool, how, goes);
	const { used } = tool;
	const bite = used.bites?.[tool.bite ?? 0];
	const at = new Vector3(...(bite ?? used.at)).applyQuaternion(turn);
	const off = 1 - eased(much, 0.6, 1);
	const to = lips
		? lips.clone().add(new Vector3(0, -0.01, 0.06 * off))
		: tool.on!.clone().add(offBy(tool, how, goes));
	if (!lips) to.y += (how === "wipe" ? 0.05 : 0.1) * off;
	return { turn, middle: to.sub(at) };
}
/** The same as a place, where it is the furthest across. */
export function choreFrom(tool: Tool, how: Chore) {
	const { turn, middle } = choreAt(tool, how, { goes: 0, much: 1 });
	if (how === "wipe")
		middle.x -= (1 - OWN) * (tool.wide ?? WIDE) * sideOf(tool);
	return new Matrix4().compose(middle, turn, ONE);
}

/** Where on what lies there something is done, from the middle of that. */
export function choreOn(how: Chore, on: PropDrawn, top: () => number): V {
	if (how === "wash") return on.uses!.wash!.at;
	if (how === "wipe" || how === "write") return [0, top(), 0];
	if (how === "mend") return [0, top() + 0.012, 0];
	// (The end of a spoon is not on the bottom, or it would scrape.)
	const { fills } = on;
	return [0, mix(fills!.top(0), fills!.top(1), 0.2), 0];
}
/** Metres to either side that a cloth goes on something so wide. */
export const wipedBy = ({ left }: Hold) =>
	left ? clamp(Math.abs(left.palm[0]) - 0.05, 0.02, WIDE) : WIDE;

/** How a spoon is in a hand whose fingers go to its other end: it is turned round in them on the way to where it stirs. */
export function turnedIn(grips: Hold, { at }: Used, much: number): Hold {
	const side = handOf(grips)!;
	const { along, ...grip } = grips[side]!;
	if (new Vector3(...along!).dot(new Vector3(...at)) > 0) return grips;
	const way = new Vector3(...along!).applyAxisAngle(
		new Vector3(...grip.into),
		Math.PI * much,
	);
	return { ...grips, [side]: { ...grip, along: way.toArray() } };
}
/** Two hands that rub what they wash: one goes along it as the other comes back. */
export function rubbing(grips: Hold, { goes, much }: Using): Hold {
	const by =
		0.022 * much * ends(goes) * Math.sin(2 * Math.PI * (DIPS + 1) * goes);
	const moved = (grip: Grip, g: number): Grip => {
		const [x, y, z] = grip.palm;
		return { ...grip, palm: [x, y, z + g * by] };
	};
	return {
		...grips,
		left: moved(grips.left!, 1),
		right: moved(grips.right!, -1),
	};
}

/** How often two hands rub each other, and turn over each other; metres that they go, and degrees that they turn. */
const RUBS = 5;
const TURNS = 1.5;
const RUB = 0.028;
const TURNED = 38;
/** Hands that wash each other, `goes` being how far that has gone, from the middle between them. */
function rubbed(goes: number): Record<"left" | "right", Touch> {
	const part = ends(goes);
	const rub = RUB * part * Math.sin(2 * Math.PI * RUBS * goes);
	const along = new Vector3(0, -0.36, 0.93).normalize();
	const turn = new Quaternion().setFromAxisAngle(
		along,
		(TURNED * Math.PI * part * Math.sin(2 * Math.PI * TURNS * goes)) / 180,
	);
	return both((_, g) => ({
		palm: new Vector3(g * 0.008, 0, 0)
			.applyQuaternion(turn)
			.addScaledVector(along, g * rub),
		into: new Vector3(-g, 0, 0).applyQuaternion(turn),
		along,
	}));
}

/** Both hands go to where there is water, wash each other, and come back. `there`: how that stands, in their own frame. */
export function washing(
	built: Built,
	use: Using,
	{ what, lies }: Use,
	there: Matrix4,
	around: Around,
	{
		planned,
		groundAt,
	}: {
		planned(key: string, make: () => Lifting): Lifting;
		groundAt(x: number, z: number): number;
	},
) {
	const { uses, grips } = around.prop(what);
	const at = new Vector3(...uses!.wash!.at).applyMatrix4(there);
	const raised = lies!.high !== undefined;
	const plan = planned("wash", () => {
		const { left, right } = both((side): Grip => {
			const { palm, into, along } = rubbed(0)[side];
			return {
				palm: palm.toArray(),
				into: into.toArray(),
				along: along!.toArray(),
			};
		});
		// (Their feet stay before it.)
		const thick = raised ? 0.05 : (grips.thick ?? 0);
		return lifting(
			built,
			at.z,
			new Quaternion(),
			{ left, right, thick },
			groundAt,
			{
				raised,
				over: true,
				leans: raised,
				aside: at.x,
				closed: !!lies!.closed,
			},
		);
	});
	return {
		use,
		plan,
		high: at.y,
		lay(bones: Parameters<typeof arm>[0]) {
			const goal = rubbed(use.goes);
			const off = 0.1 * (1 - eased(use.much, 0.6, 1));
			const manner = { ...REACHING, aside: 38, firm: 1, curl: 0.3 };
			for (const side of ["left", "right"] as const) {
				const to = goal[side];
				to.palm.add(at);
				to.palm.y += off;
				const way = between(handAt(bones, built, side), to, use.much);
				const { turns } = arm(bones, built, side, way, manner);
				laid(bones, turns, clamp(use.much / 0.55));
			}
		},
	};
}

/** How far a mouth is open to bite something off, and how far it is drawn together as that is chewed. */
export function chewing({ since, long }: Use): readonly [number, number] {
	const t = since / long;
	const opens =
		eased(t, OPENS - 0.12, OPENS - 0.02) * (1 - eased(t, OPENS, SHUT));
	const chews = eased(t, SHUT + 0.01, 0.5) * (1 - eased(t, 0.9, 0.99));
	const beat = 0.5 - 0.5 * Math.cos(2 * Math.PI * 1.7 * (since - SHUT * long));
	return [1.25 * opens + 0.22 * chews * beat, 0.55 * chews * (1 - beat)];
}
