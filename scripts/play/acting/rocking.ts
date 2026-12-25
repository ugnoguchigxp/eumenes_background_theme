/**
 * What somebody's body does who keeps their feet as the ground shakes: they sway where they stand, their arms out and
 * now one foot off the ground, now the other; or they are driven two steps back, hold out there, and come back.
 */
import { type Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Around } from "../../../src/player";
import { CATCHES, STAGGERS } from "../../../src/play/falling";
import { fingers, laid } from "./arms";
import type { Built } from "./built";
import { within } from "./going";
import type { Bent } from "./lifting";
import { aimed } from "./lying";
import type { Side } from "./people";
import { falling, footAt, type FootNow, printed } from "./steps";
import { about, Bones, both, clamp, eased, mix, span, X, Y, Z } from "./turns";

/** How far an arm is raised from hanging, which way: 0 is before them, 90 to the side; and how far its elbow is bent. */
type Arm = { up: number; wide: number; bend: number };
/** How they hold themselves. Lengths are parts of the length of a leg, and angles are in degrees. */
type Rocked = {
	/** How far their hips go to their left, and before them, and how far down. */
	aside: number;
	ahead: number;
	down: number;
	/** How far they lean over to their left from the feet up, and how far their breast goes over against that. */
	lean: number;
	against: number;
	/** How far they are turned to their left, bent forward from the hips, and their back over that. */
	round: number;
	pitch: number;
	bend: number;
	/** Where their arms are, how much of the way there, and how far their hands are closed: 1 is as a hand hangs. */
	arms: Record<Side, Arm>;
	much: number;
	curl: number;
};
export type Rocking = {
	/** Where their feet are, in their own frame, which is at `root`. */
	feet(stand: Record<Side, FootNow>, root: Matrix4): Record<Side, FootNow>;
	/** Bends them, before their legs are turned to their feet, and says how, as `crouched` does. */
	bends(bones: Bones): Bent;
	/** Lays the arms that have nothing where they go, once their legs stand. */
	lays(bones: Bones, free?: readonly Side[]): void;
};

const swing = (often: number, t: number, at = 0) =>
	Math.sin(2 * Math.PI * often * t + at);
/** Up from 0 and down again between two times. */
const bump = (t: number, from: number, to: number) =>
	Math.sin(Math.PI * clamp((t - from) / (to - from))) ** 2;

/** Degrees that an arm is turned about itself, so that a raised palm looks down and its elbow bends forward. */
const OVER = 58;
/** Degrees that a hand hangs open by, and is closed by, as `fingers` counts. */
const [OPEN, FIST] = [0.15, 2.6];

/** How far they sway to their left: about 1 at the most. From this much on the other foot comes off the ground. */
const LIFTS = [0.42, 0.95] as const;
/** How far it does, to the side, up and before them, of the length of a leg; and degrees that its toes hang down. */
const OFF = [0.2, 0.19, 0.08] as const;
const HANGS = 20;

/** Seconds in which they begin to sway, and come to stand still again. */
const [ROCKS, STILLS] = [0.3, 0.9];
function tottering({ long }: { long: number }, seed: number) {
	/** Each begins to the one side or the other, and goes a little faster or slower: no two do the same. */
	const way = seed % 2 ? 1 : -1;
	const pace = 0.96 + 0.08 * ((seed * 0.618) % 1);
	const much = (t: number) =>
		eased(t, 0, ROCKS) * (1 - eased(t, long - STILLS, long));
	/** So much at a time, as they did so many seconds before that: it dies away with all the rest. */
	const sway = (t: number, before = 0) =>
		way *
		much(t) *
		(0.88 * swing(0.68 * pace, t - before) +
			0.26 * swing(1.09 * pace, t - before, 0.4));
	return {
		sway,
		at(t: number): Rocked {
			const [now, late] = [sway(t), sway(t, 0.12)];
			const all = much(t);
			const pitch = all * (3 + 8 * swing(0.53, t, 0.7));
			return {
				aside: 0.15 * now,
				// (As far as they bend forward their hips go back, or they would fall.)
				ahead: -0.009 * pitch,
				down: all * (0.05 + 0.05 * Math.abs(now)),
				// (Their head stays nearly where it was: it is the hips that go from side to side under it.)
				lean: 5 * now,
				against: 30 * late,
				round: 9 * late,
				pitch,
				bend: all * (7 - 6 * swing(0.61, t, 1.6)),
				arms: both((_, g) => ({
					// (The arm goes up on the side that they fall away from.)
					up: 74 - 40 * g * late + 8 * swing(0.92 * pace, t, 1.3 * g),
					wide: 76 + 30 * swing(0.92 * pace, t, 1.3 * g + 1.6),
					bend: 26 + 16 * swing(0.8 * pace, t, 2 * g),
				})),
				much: all,
				curl: OPEN,
			};
		},
	};
}

/** Seconds from the beginning at which each of the two feet leaves the ground and comes down again. */
const DRIVEN = [
	[0.15, 0.42],
	[0.46, 0.8],
] as const;
/** The same of the way back, in parts of that: the foot that is further back goes first. */
const RETURNS = [
	[0.48, 0.8],
	[0.08, 0.44],
] as const;
/** So many steps in a second, as a foot rolls: of the two that they are driven, and in the whole of the way back. */
const [QUICK, SLOWLY] = [3.4, 2.7];
/** How far to the side the second foot comes down, of the length of a leg, and degrees that it is turned out more. */
const [WIDE, OUT] = [0.17, 30];
/** How high they lift their feet for it: as whoever runs does, so far. */
const HASTY = 0.42;

/** How they hold themselves who are driven back; `first`: the side of the foot that steps first, 1 for the left one. */
function staggering(
	{ rises, long }: { rises: number; long: number },
	first: 1 | -1,
	/** How far back the first foot stands then, and the other behind that: of the length of a leg. */
	[near, far]: readonly [number, number],
) {
	return (t: number): Rocked => {
		const back = clamp((t - rises) / (long - rises));
		const up = eased(back, 0.05, 0.9);
		const holds = eased(t, 0.75, CATCHES + 0.1) * (1 - eased(back, 0, 0.5));
		// First their weight gets away from them, then they throw it forward against that.
		const thrown = eased(t, 0, 0.3) * (1 - eased(t, 0.42, 0.86));
		const braced = eased(t, 0.5, CATCHES) * (1 - up);
		// It goes on shaking while they hold out.
		const shakes = (often: number, at: number) =>
			holds * (0.7 * swing(often, t, at) + 0.3 * swing(2.3 * often, t, at));
		const goes = span(t, 0.04, 0.98, 0.4) * (1 - span(back, 0.06, 0.94, 0.4));
		/** From one foot to the other as these are off the ground in turn. */
		const over =
			bump(t, 0.05, 0.46) - bump(t, 0.42, 0.82) - 0.6 * bump(back, 0.02, 0.5);
		/** The one arm goes round over their head, and the other behind them. */
		const round = bump(t, 0.3, 0.9);
		const at = (g: number) => g * first;
		return {
			aside:
				-first * (0.07 * over + 0.4 * WIDE * braced) + 0.035 * shakes(1.2, 0.5),
			ahead: -goes * (near + 0.5 * far) - 0.05 * bump(t, 0.66, 1.2),
			down:
				0.05 * thrown +
				0.13 * braced +
				0.09 * bump(t, 0.72, 1.22) +
				0.02 * shakes(1.7, 1),
			lean: 4 * shakes(1.2, 0.3),
			against: 6 * shakes(1.2, -0.4),
			round: -first * (20 * braced + 5 * shakes(0.9, 2)),
			pitch: -27 * thrown + 17 * braced + 4 * shakes(1.4, 0),
			bend: -14 * thrown + 13 * braced + 3 * shakes(1.6, 1),
			arms: both((_, g) => ({
				up:
					86 * thrown +
					(at(g) > 0 ? 142 : 74) * round * (1 - thrown) +
					mix(20, 58, braced) * (1 - round) * (1 - thrown) +
					9 * shakes(1.1, g),
				wide:
					mix(42, 84, eased(t, 0.25, CATCHES)) +
					round * (at(g) > 0 ? 10 : 44) +
					9 * shakes(1.2, 1.5 * g),
				bend: mix(24, 44, braced) + 8 * shakes(1.3, 2 * g),
			})),
			much: eased(t, 0, 0.26) * (1 - eased(back, 0.1, 0.95)),
			curl: mix(OPEN, FIST, braced),
		};
	};
}

export function rocking(built: Built) {
	const { leg, eyes, feet: shoes, seed } = built;
	// (In cloth that is wound round both legs their steps are shorter.)
	const steps = STAGGERS.map((it) => it * eyes * (built.wound ? 0.75 : 1)) as [
		number,
		number,
	];
	const first = seed % 2 ? 1 : -1;
	const walks = new Map<string, ReturnType<typeof driven>>();

	/** Where each foot comes down that is driven back, and comes back again; by when, as `footAt` counts it. */
	function driven(
		{ at, yaw }: PersonNow,
		{ rises, long }: { rises: number; long: number },
		groundAt: Around["groundAt"],
	) {
		const whole = long - rises;
		const count = (t: number) =>
			QUICK * Math.min(t, rises) +
			(SLOWLY * Math.max(0, t - rises)) / (whole || 1);
		const falls = both((side, g) => {
			const foot = shoes[side];
			const { stands } = foot;
			const later = g === first ? 0 : 1;
			const there = later
				? {
						x: stands.x + g * WIDE * leg,
						z: stands.z - steps[0] - steps[1],
						out: stands.out + g * OUT,
					}
				: { ...stands, z: stands.z - steps[0] };
			const [leaves, lands] = DRIVEN[later]!;
			const [goes, comes] = RETURNS[later]!.map((it) => rises + it * whole) as [
				number,
				number,
			];
			const stand = printed(foot, at, yaw, stands, groundAt);
			return falling(
				foot,
				[
					{ print: stand, lands: -0.3, lifts: count(leaves), run: HASTY },
					{
						print: printed(foot, at, yaw, there, groundAt),
						lands: count(lands),
						lifts: count(goes),
						run: HASTY,
					},
					{ print: stand, lands: count(comes), lifts: Infinity },
				],
				built.walk.speed * built.walk.seconds,
				groundAt,
			);
		});
		return { count, falls };
	}

	return (now: PersonNow, { groundAt }: Around): Rocking | undefined => {
		const { startle } = now;
		if (startle?.how !== "totter" && startle?.how !== "stagger")
			return undefined;
		const { since: t } = startle;
		const totters =
			startle.how === "totter" ? tottering(startle, seed) : undefined;
		const how =
			startle.how === "stagger"
				? staggering(startle, first, [steps[0] / leg, steps[1] / leg])(t)
				: totters!.at(t);
		return {
			feet(stand, root) {
				if (startle.how === "stagger") {
					const { rises, long } = startle;
					const key = [...now.at, now.yaw, rises, long, groundAt(...now.at)];
					const plan =
						walks.get(key.join()) ?? driven(now, { rises, long }, groundAt);
					if (walks.size > 32) walks.clear();
					walks.set(key.join(), plan);
					return both((side) =>
						within(footAt(plan.falls[side], shoes[side], plan.count(t)), root),
					);
				}
				return both((side, g) => {
					const foot = stand[side];
					const up = eased(-g * totters!.sway(t), ...LIFTS);
					if (!up) return foot;
					const [x, y, z] = OFF.map((it) => it * leg * up) as [
						number,
						number,
						number,
					];
					return {
						...foot,
						ankle: foot.ankle.clone().add(new Vector3(g * x, y, z)),
						turn: about(Z, g * 10 * up)
							.multiply(about(X, HANGS * up))
							.multiply(foot.turn),
						down: false,
					};
				});
			},
			bends(bones) {
				const { aside, ahead, down, lean, against, round, pitch, bend } = how;
				// (However they are turned, it is straight before them that they bend.)
				bones.add(
					"hips",
					about(Z, -lean).multiply(about(X, pitch)).multiply(about(Y, round)),
				);
				for (const name of ["spine_1", "spine_2", "spine_3"])
					bones.add(name, about(Z, against / 3).multiply(about(X, bend / 3)));
				bones.hips.add(new Vector3(aside, -down, ahead).multiplyScalar(leg));
				return { deep: clamp(2 * down), pitch, open: 40 * down };
			},
			lays(bones, free = ["left", "right"]) {
				for (const side of free) {
					const g = side === "left" ? 1 : -1;
					const own = new Bones(built, bones.stance());
					const { up, wide, bend } = how.arms[side];
					const goes = about(Y, g * wide)
						.multiply(about(X, -up))
						.multiply(about(Y, -g * OVER));
					aimed(own, side, goes, bend);
					const turns = [
						"arm",
						"arm_twist",
						"elbow",
						"forearm_twist",
						"forearm_wrist",
						"hand",
					].map((it) => [`${side}_${it}`, own.own(`${side}_${it}`)] as const);
					const hand = fingers(built, side, how.curl);
					laid(bones, new Map([...turns, ...hand]), how.much);
				}
			},
		};
	};
}
