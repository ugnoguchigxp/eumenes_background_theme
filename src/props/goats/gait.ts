/**
 * How a goat stands before a wagon and leaps along: by the metres that the wagon has gone, and has left, alone. A foot
 * that is down stays where it has come down, however the wagon goes on over it; and at both ends all four are down where
 * they stand. Up is y and on is z, as in the file; whatever turns, turns about the line across them, but for a few.
 */
import type { V } from "../../algorithms/vector";

/** Up and on, in metres. */
type P = readonly [up: number, on: number];
/** Where each bone begins as it stands, by its name. */
export type Bones = Readonly<Record<string, V>>;
export type Goes = {
	/** Radians about the lines across it, up and along, of whatever is not as it stands. */
	turns: Record<string, V>;
	/** Metres that all of it is up. */
	up: number;
	/** Where what lies on its withers has come to. */
	yoke: P;
};

/** Metres of a leap as it sets out or comes to stand, and of all others; and in how many it comes to that. */
const STRIDE = { ends: 1.2, full: 1.72, within: 1.4 };
/**
 * At what part of a leap it sets out, and comes to stand: with its hind feet down, and with its fore feet. The one beside
 * it is so much further on in its leap.
 */
const [SETS, STANDS, BESIDE] = [0.2, 0.7, 0.13];
/** At what part of a leap each foot comes down, and how much of one it stays there. */
const FEET = { hind_r: 0, hind_l: 0.12, front_r: 0.47, front_l: 0.59 };
type Foot = keyof typeof FEET;
const STAYS = 0.35;
/** How far on in that it is as it stands: a hind foot comes down further before that. */
const UNDER = { front: 0.5, hind: 0.56 };
/** Metres that it is lifted, and how far its lower joint bends for that, in radians. */
const LIFTS = { front: 0.25, hind: 0.2 };
const BENDS = { front: 1.75, hind: -0.95 };
/** How far a foot is tipped over its toe as it goes off, in radians. */
const OFF = 0.55;
/** Metres from either end within which it leaps less. */
const RISES = 0.9;

const TAU = 2 * Math.PI;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const part = (it: number) => Math.min(1, Math.max(0, it));
const smooth = (it: number) => {
	const t = part(it);
	return t * t * (3 - 2 * t);
};
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const turned = ([y, z]: P, by: number): P => [
	y * Math.cos(by) - z * Math.sin(by),
	y * Math.sin(by) + z * Math.cos(by),
];
const angleOf = ([y, z]: P) => Math.atan2(z, y);
const nearest = (it: number) => it - TAU * Math.round(it / TAU);

/** Which part of which leap it is in after so many metres of a way, and the other way about. `more`: 1 for the one beside the first, that takes a leap more. */
function pacing(all: number, more = 0) {
	const sets = SETS + BESIDE * more;
	const { ends, full, within } = STRIDE;
	const grows = (full - ends) / within;
	const quick = Math.log(full / ends) / grows;
	const leaps = (far: number) =>
		far < within
			? Math.log(1 + (grows * far) / ends) / grows
			: quick + (far - within) / full;
	const metres = (many: number) =>
		many < quick
			? (ends * (Math.exp(grows * many) - 1)) / grows
			: within + (many - quick) * full;
	if (!Number.isFinite(all))
		return {
			sets,
			until: Infinity,
			leapAt: (far: number) => sets + leaps(far),
			metresAt: (leap: number) => metres(Math.max(0, leap - sets)),
		};
	const half = leaps(all / 2);
	const last = STANDS - sets;
	// (It takes as many as end with its fore feet down.)
	const many =
		Math.max(0, Math.round(2 * half - last) + (half > 3 ? more : 0)) + last;
	const each = many / (2 * half);
	return {
		sets,
		until: sets + many,
		leapAt: (far: number) =>
			sets + each * (far <= all / 2 ? leaps(far) : 2 * half - leaps(all - far)),
		metresAt(leap: number) {
			const it = Math.min(2 * half, Math.max(0, (leap - sets) / each));
			return it <= half ? metres(it) : all - metres(2 * half - it);
		},
	};
}
type Pacing = ReturnType<typeof pacing>;

/** Where a foot is, in metres on from where it stood at first; and how far it is on its way there through the air, or how far on it is in its stay. */
function footAt(foot: Foot, leap: number, all: number, by: Pacing) {
	const kind = foot.startsWith("front") ? "front" : "hind";
	const { sets } = by;
	const down = Math.floor(leap - FEET[foot]) + FEET[foot];
	const lands = (at: number) => {
		if (at <= sets) return 0;
		return at + STAYS >= by.until ? all : by.metresAt(at + STAYS * UNDER[kind]);
	};
	if (leap >= by.until) return { on: all, stays: 0 };
	const lifts = Math.max(sets, down + STAYS);
	if (leap <= lifts)
		return {
			on: lands(down),
			stays: lifts > sets ? part((leap - down) / STAYS) : 0,
		};
	const next = Math.min(down + 1, by.until);
	const air = (leap - lifts) / (next - lifts);
	const [from, to] = [lands(down), lands(down + 1)];
	// (It is thrown forward, and drawn back a little as it comes down.)
	const goes = smooth(air) + 0.05 * Math.sin(Math.PI * air) ** 2;
	return {
		on: mix(from, to, goes),
		air,
		far: to - from,
		from: lifts > sets ? OFF : 0,
	};
}

/** Two bones and what hangs on them, from a joint to a place: how far each is turned from how it stands. */
function reached(from: P, to: P, upper: P, lower: P, bends: number) {
	const way = sub(to, from);
	const [a, b] = [Math.hypot(...upper), Math.hypot(...lower)];
	const far = Math.min(
		(a + b) * 0.9995,
		Math.max(Math.abs(a - b) * 1.001, Math.hypot(...way)),
	);
	const inner = Math.acos((a * a + far * far - b * b) / (2 * a * far));
	const first = angleOf(way) + bends * inner;
	const elbow: P = [a * Math.cos(first), a * Math.sin(first)];
	const rest = sub(
		[far * Math.cos(angleOf(way)), far * Math.sin(angleOf(way))],
		elbow,
	);
	return {
		upper: nearest(first - angleOf(upper)),
		lower: nearest(angleOf(rest) - angleOf(lower)),
	};
}

/** What a goat is made of, as its legs are reckoned with. */
export function goatOf(bones: Bones) {
	const at = (name: string): P => {
		const it = bones[name];
		if (!it) throw new Error(`a goat has no ${name}`);
		return [it[1], it[2]];
	};
	const [pelvis, spine1, spine2, spine3, chest] = [
		"pelvis",
		"spine1",
		"spine2",
		"spine3",
		"chest",
	].map(at) as [P, P, P, P, P];
	/** The joints of a leg from above: the lower two are gone with as one, bent at the one between them. */
	const legOf = (foot: Foot) => {
		const [kind, side] = foot.split("_") as ["front" | "hind", string];
		const names = (
			kind === "front"
				? ["upper_arm", "forearm", "metacarpus", "front_foot", "front_toe"]
				: ["thigh", "shin", "metatarsus", "hind_foot", "hind_toe"]
		).map((it) => `${it}_${side}`);
		const joints = names.map(at) as [P, P, P, P, P];
		const [top, knee, hock, , toe] = joints;
		const way = sub(joints[3], top);
		const upper = sub(knee, top);
		// (To which side of the way down it bends as it stands.)
		const bends = Math.sign(way[0] * upper[1] - way[1] * upper[0]);
		return { foot, kind, side, names, joints, bends, hock, toe };
	};
	const legs = (Object.keys(FEET) as Foot[]).map(legOf);
	const scapula = at("scapula_l");
	const withers = at("withers");

	/** `second`: what it does as it stands goes by the clock. `more`: how it differs from the one beside it. */
	return (gone: number, left: number, second = 0, more = 0): Goes => {
		const all = gone + left;
		const by = pacing(all, more);
		const goes = all > 1e-3;
		const leap = goes ? by.leapAt(gone) : by.sets;
		const much = goes ? smooth(Math.min(gone, left) / RISES) : 0;
		const wave = (late: number) => Math.cos(TAU * (leap - late));
		// (The one leaps with its right feet first, the other with its left.)
		const leads = (foot: Foot) =>
			(more
				? foot.replace(/.$/, (it) => (it === "l" ? "r" : "l"))
				: foot) as Foot;
		const clock = second * 1.05 + more * 2.1;
		const breath = (1 - much) * Math.sin(clock * 2.2);

		// Its back is round as it gathers its feet under it, and straight as it stretches.
		const round = much * wave(0.97);
		const pitch = -0.085 * much * wave(0.36);
		const world = {
			pelvis: pitch - 0.17 * round,
			spine1: pitch - 0.05 * round + 0.006 * breath,
			spine2: pitch + 0.03 * round,
			spine3: pitch + 0.02 * round,
			chest: pitch - 0.008 * breath,
		};
		const up =
			much * (0.05 * wave(0.97) - 0.04) + 0.37 * Math.sin(pitch - 0.07 * round);
		const hips = add(pelvis, [up, 0]);
		let to = hips;
		for (const [a, b, turn] of [
			[pelvis, spine1, world.pelvis],
			[spine1, spine2, world.spine1],
			[spine2, spine3, world.spine2],
			[spine3, chest, world.spine3],
		] as const)
			to = add(to, turned(sub(b, a), turn));
		const breast = to;
		const turns: Record<string, V> = {};
		const put = (name: string, x: number, y = 0, z = 0) => {
			turns[name] = [x, y, z];
		};
		put("pelvis", world.pelvis);
		put("spine1", world.spine1 - world.pelvis);
		put("spine2", world.spine2 - world.spine1);
		put("spine3", world.spine3 - world.spine2);
		put("chest", world.chest - world.spine3);

		for (const { foot, kind, side, names, joints, bends, hock, toe } of legs) {
			const [top, knee, , ankle] = joints;
			const own = goes
				? footAt(leads(foot), leap, all, by)
				: { on: 0, stays: 0 };
			const on = own.on - (goes ? gone : 0);
			const air = own.air ?? 0;
			const high = own.air === undefined ? 0 : Math.sin(Math.PI * air ** 0.8);
			const steps = own.far === undefined ? 0 : smooth(own.far / 0.8);
			// (It goes off over its toe, and is folded behind that.)
			const off = goes ? smooth(((own.stays ?? 0) - 0.62) / 0.38) : 0;
			const leaves = own.on < all - 1e-6 ? OFF * off : 0;
			const tips =
				own.air === undefined
					? leaves
					: mix(own.from ?? 0, 0, smooth(air * 1.25)) + 0.9 * steps * high;
			const lands = add(toe, [LIFTS[kind] * steps * high, on]);
			const place = add(lands, turned(sub(ankle, toe), tips));
			const bent = BENDS[kind] * steps * high;
			const [trunk, held, blade] =
				kind === "front"
					? ([breast, chest, world.chest] as const)
					: ([hips, pelvis, world.pelvis] as const);
			let begins = add(trunk, turned(sub(top, held), blade));
			let above = blade;
			if (kind === "front") {
				// The shoulder blade goes with the leg.
				const reach = -0.5 * Math.max(-0.3, Math.min(0.3, on)) * much;
				above = blade + reach;
				begins = add(
					add(trunk, turned(sub(scapula, held), blade)),
					turned(sub(top, scapula), above),
				);
				put(`scapula_${side}`, reach);
			}
			const lower = add(sub(hock, knee), turned(sub(ankle, hock), bent));
			const { upper, lower: shin } = reached(
				begins,
				place,
				sub(knee, top),
				lower,
				bends,
			);
			put(names[0]!, nearest(upper - above));
			put(names[1]!, nearest(shin - upper));
			put(names[2]!, bent);
			put(names[3]!, nearest(tips - shin - bent));
		}

		// Its neck is stretched as it goes, and its head stays level; standing, it looks about.
		const looks = (1 - much) * Math.sin(clock * 0.5) ** 3;
		const nods = 0.16 * much + 0.07 * much * wave(0.62);
		put("neck1", 0.6 * nods - 0.5 * pitch + 0.02 * breath, 0.08 * looks);
		put("neck2", 0.4 * nods - 0.2 * pitch, 0.12 * looks);
		put(
			"head",
			-nods - 0.2 * pitch + 0.04 * much * wave(0.8),
			0.16 * looks,
			0.05 * looks,
		);
		const flicks = (late: number) =>
			(1 - much) * Math.max(0, Math.sin(clock * 0.9 + late)) ** 18;
		const flaps = much * (0.55 + 0.14 * wave(0.1));
		put("ear_l_1", 0, flaps + 0.5 * flicks(0), -0.1 * flaps);
		put("ear_r_1", 0, -flaps - 0.5 * flicks(2.6), 0.1 * flaps);
		put("ear_l_2", 0, 0.5 * flaps);
		put("ear_r_2", 0, -0.5 * flaps);
		const wags = (1 - much) * flicks(4) * Math.sin(clock * 14);
		put("tail1", 0.55 + 0.35 * much, 0.5 * wags + 0.12 * much * wave(0.3));
		put("tail2", 0.25 + 0.2 * much * wave(0.2));
		put("beard1", 0.36 * much + 0.16 * much * wave(0.75) + 0.03 * breath);
		put("beard2", 0.22 * much + 0.24 * much * wave(0.95));
		put("bell", -pitch + 0.45 * much * wave(0.15));
		return {
			turns,
			up,
			yoke: add(breast, turned(sub(withers, chest), world.chest)),
		};
	};
}
