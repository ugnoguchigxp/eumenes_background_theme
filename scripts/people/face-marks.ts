/**
 * What the pen puts down for each kind of nose and mouth. On a drawn face the shape alone hardly shows:
 * the kinds are told apart by their lines, in millimetres on the middling face.
 */
import { Vector4 } from "three";
import type { Person } from "./asked";
import { type FaceDials, kinds } from "./choices";

type Place = [across: number, up: number];
interface Line {
	way: [Place, Place, Place];
	half: number;
	/** Seen from near by only: from afar a nose is one or two strokes. */
	near?: boolean;
}
const pen = (way: Line["way"], half = 0.8): Line => ({ way, half });
const near = (way: Line["way"], half = 0.6): Line => ({
	way,
	half,
	near: true,
});
/** Both wings: from their top over how far out they go to where they meet the lip. */
const wings = (top: Place, out: Place, end: Place, half = 0.7): Line[] =>
	[1, -1].map((g) =>
		near(
			[
				[g * top[0], top[1]],
				[g * out[0], out[1]],
				[g * end[0], end[1]],
			],
			half,
		),
	);

/** Across from the middle, plus away from the lamp; up from under the tip. */
interface NoseMarks {
	lines: Line[];
	/** How large the holes are: 0 shows none. */
	holes: number;
}
const noses: Record<string, NoseMarks> = {
	straight: {
		lines: [
			pen(
				[
					[5, 47],
					[4.4, 24],
					[8.5, 5],
				],
				0.85,
			),
			pen(
				[
					[-2, -2],
					[3, -3.4],
					[8, -0.5],
				],
				0.75,
			),
		],
		holes: 0,
	},
	low: {
		lines: [
			near(
				[
					[-10, 0.5],
					[0, -3],
					[10, 0.5],
				],
				0.5,
			),
		],
		holes: 1.35,
	},
	hooked: {
		lines: [
			pen(
				[
					[4, 40],
					[17, 27],
					[8.5, 8],
				],
				0.95,
			),
			pen(
				[
					[8.5, 8],
					[10.5, -4.5],
					[-3, -7],
				],
				0.95,
			),
		],
		holes: 0,
	},
	upturned: {
		lines: [
			pen(
				[
					[-8.5, 2.5],
					[0, 9.5],
					[8.5, 2.5],
				],
				0.75,
			),
			near(
				[
					[4, 24],
					[6.5, 17],
					[7, 11],
				],
				0.5,
			),
		],
		holes: 1.5,
	},
	round: {
		lines: [
			pen(
				[
					[3, 16],
					[16, 11],
					[9, -2.5],
				],
				0.85,
			),
			pen(
				[
					[-8, -1.5],
					[0, -6],
					[9, -2.5],
				],
				0.8,
			),
			...wings([12.5, 7], [19, 2], [12, -2.5]),
		],
		holes: 0.7,
	},
	narrow: {
		lines: [
			pen(
				[
					[3, 38],
					[2.4, 20],
					[4, 3],
				],
				0.7,
			),
			pen(
				[
					[-1.5, -1],
					[1.5, -2.2],
					[4, 0],
				],
				0.7,
			),
		],
		holes: 0,
	},
	broad: {
		lines: [
			...wings([14, 12], [25, 4], [14.5, -2.5], 1),
			pen(
				[
					[-13, -2],
					[0, -4.5],
					[13, -2],
				],
				0.85,
			),
		],
		holes: 1.3,
	},
	long: {
		lines: [
			pen(
				[
					[5.5, 50],
					[6, 18],
					[10, -5],
				],
				0.8,
			),
			pen(
				[
					[-7, -7],
					[1, -11],
					[10, -5],
				],
				0.9,
			),
		],
		holes: 0,
	},
	button: {
		lines: [
			pen(
				[
					[-3, 1.5],
					[1, -0.8],
					[5, 1.5],
				],
				1.05,
			),
		],
		holes: 0,
	},
	big: {
		lines: [
			pen(
				[
					[5, 42],
					[13, 24],
					[14, 6],
				],
				0.95,
			),
			...wings([15, 13], [25, 4], [15, -4], 0.95),
			pen(
				[
					[-14, -3],
					[0, -8],
					[14, -3],
				],
				0.95,
			),
		],
		holes: 1.1,
	},
	flared: {
		lines: [...wings([12, 11], [23, 1], [13, -3.5], 1.05)],
		holes: 1.6,
	},
};

/** Half the width of the line at first, and what the kind adds to it. */
interface MouthMarks {
	half: number;
	/** Millimetres the line rises beside its middle, as an upper lip with two peaks shapes it. */
	bow?: number;
	/** How far the lips' colour goes beyond where they end, and how strong it is. */
	grow?: number;
	colour?: number;
	/** The shade under the lower lip. */
	under?: number;
	/** A stroke at the corners: up, or below 0 down. */
	corner?: number;
	/** How the ends of the line turn up. */
	rise?: number;
}
const mouths: Record<string, MouthMarks> = {
	thin: { half: 27, under: 0, colour: -0.4 },
	full: { half: 23.5, grow: 0.8, colour: 0.55, under: 1.6, bow: 0.4 },
	small: { half: 13.5, under: 0.8 },
	wide: { half: 37, under: 1.2 },
	smiling: { half: 28, corner: 0.7, rise: 0.0034 },
	stern: { half: 24, corner: -0.6, rise: -0.0058, under: 1.4 },
	pouting: { half: 17, grow: 0.8, colour: 0.45, under: 2.4 },
	bow: { half: 20, bow: 1.5, colour: 0.5, grow: 0.4 },
	forward: { half: 21, under: 2.1, rise: -0.002, bow: 0.7, colour: 0.25 },
};

/** The most strokes a nose has. */
export const noseLines = 5;

/** How the numbers of a feature add up: those of its kind, and what was asked for besides. */
const adder = (person: Person, feature: "nose" | "mouth") => {
	const own: FaceDials =
		kinds[feature].find(({ name }) => name === person.kinds[feature])?.dials ??
		{};
	return (name: string) => (own[name] ?? 0) + (person.face[name] ?? 0);
};
const part = (x: number) => Math.min(1, Math.max(0, x));

/** How far its shade goes up the flank and under the tip, how broad it is, how large its holes are. */
export function noseLight(person: Person) {
	const much = adder(person, "nose");
	const man = Math.max(0, person.sex);
	const high =
		much("noseBridge") * 0.3 +
		much("noseRoot") * 0.3 +
		much("noseHump") * 0.45 +
		much("noseLength") * 0.2 -
		much("noseUpturn") * 0.2;
	const broad =
		much("noseWidth") * 0.25 + much("nostrils") * 0.4 + much("noseTip") * 0.3;
	const big = much("noseSize") * 0.4 - much("noseTipHeight") * 0.3;
	return [
		part(0.1 + 0.25 * man + high + 0.5 * big),
		part(0.3 + 0.15 * man + broad + 0.4 * big),
		part(0.3 + 0.25 * man + 0.3 * broad + big + 0.2 * high),
		noses[person.kinds.nose]?.holes ??
			0.9 + 0.25 * broad + 0.2 * much("noseTipHeight"),
	] as [number, number, number, number];
}
/** The strokes of a nose, two rows of four numbers each: where it begins and bends; where it ends, its half, how near. */
export function noseInk(person: Person): Vector4[] {
	const [high, broad, deep] = noseLight(person);
	// Little of a nose is drawn on the young and on women: its two holes, no more.
	const own: Line[] = [
		...(high + broad + deep > 0.95
			? [
					pen(
						[
							[4.2 + 1.5 * broad, 6 + 26 * high],
							[7.5 + 5.5 * broad, 8],
							[5 + 2.5 * broad, -0.5 - 2 * deep],
						],
						0.75,
					),
				]
			: []),
		...(broad > 0.4
			? wings([16.5, 9 + 4 * broad], [20.5, 7], [17, 1.5], 0.3 + 0.4 * broad)
			: []),
	];
	const lines = noses[person.kinds.nose]?.lines ?? own;
	return Array.from({ length: noseLines * 2 }, (_, i) => {
		const line = lines[i >> 1];
		if (!line) return new Vector4();
		const [a, b, c] = line.way;
		return i % 2
			? new Vector4(c[0], c[1], line.half, line.near ? 1 : 0)
			: new Vector4(a[0], a[1], b[0], b[1]);
	});
}

/** Half the width of the mouth's line, how its ends turn up, how much colour the lips have; and the rest of its marks. */
export function mouthInk(person: Person) {
	const { drawn, sex, mood, look } = person;
	const { laugh = 0 } = mood;
	const kind = mouths[person.kinds.mouth];
	const asked = (name: string) => person.face[name] ?? 0;
	const full = asked("lipUpperFull") + asked("lipLowerFull");
	// Open on its teeth it is one plain curve, no broader than the lips part.
	const open = laugh > 0.3;
	// Among the hair of a full beard only the middle of the mouth is seen.
	const hidden = /^(full|longFull|trimmed)$/.test(look.beard);
	return {
		line: [
			Math.min(
				open ? 22 + 5 * laugh : hidden ? 16 : 38,
				Math.max(
					12.5,
					(kind?.half ?? 25) +
						1.5 * sex +
						5.5 * asked("mouthWide") +
						3.6 * asked("mouthSize"),
				),
			),
			// Who laughs has them up already.
			(0.0027 * asked("mouthCorner") + (kind?.rise ?? 0)) *
				drawn *
				(1 - Math.min(1, laugh * 1.6)),
			Math.min(0.9, Math.max(-0.5, full * 0.32 + (kind?.colour ?? 0))),
		] as [number, number, number],
		more: [
			open ? 0 : (kind?.bow ?? 0),
			kind?.grow ?? 0,
			kind?.under ?? 1,
			kind?.corner ?? 0,
		] as [number, number, number, number],
	};
}
