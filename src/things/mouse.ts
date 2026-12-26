import {
	bent,
	boxed,
	cornered,
	curve,
	type Flat,
	post,
	solid,
	spun,
	type V,
} from "../algorithms/solid";
import type { StuffName } from "../parts/household/kinds";
import { heap, type Heap, patch, ringOf, roundOf, sheet } from "./kit/heap";
import { lead, mouse as first } from "./kit/keys";
import { shineOf, shines, shone } from "./kit/shine";
import { cut, mirrored, settled, sharedOut, wayBy } from "./kit/skins";
import { inOrder, moved, type To } from "./kit/soft";
import { thing } from "./kit/thing";

/**
 * A body like a pebble. `size`: how wide, high and long it is. `side`: how far in it goes, in metres, and at which share of its
 * height. `bow`: how high its back is at the end with the buttons and at that under the hand, as shares, and how far on the
 * highest place is. `leans`: metres that its top is further to the left than its foot.
 */
type Form = {
	size: V;
	round: number;
	side: readonly Flat[];
	bow: readonly [front: number, back: number, on: number];
	leans?: number;
};
/** What is usual for each kind. `other`: what its buttons, its sides or its foot are of; `under`: what it goes by, a ball or light. */
const kinds = {
	block: {
		stuff: "beige-plastic",
		other: "beige-deep",
		under: "ball",
		cord: "yes",
		lights: "none",
	},
	ball: {
		stuff: "beige-plastic",
		other: "beige-deep",
		under: "ball",
		cord: "yes",
		lights: "none",
	},
	round: {
		stuff: "white-plastic",
		other: "blue-plastic",
		under: "ball",
		cord: "yes",
		lights: "none",
	},
	wheel: {
		stuff: "dark-plastic",
		other: "graphite",
		under: "light",
		cord: "yes",
		lights: "none",
	},
	slim: {
		stuff: "white-plastic",
		other: "alu",
		under: "light",
		cord: "none",
		lights: "none",
	},
	gaming: {
		stuff: "black-steel",
		other: "graphite",
		under: "light",
		cord: "yes",
		lights: "teal",
	},
	upright: {
		stuff: "dark-plastic",
		other: "grey-body",
		under: "light",
		cord: "none",
		lights: "none",
	},
	trackball: {
		stuff: "dark-plastic",
		other: "graphite",
		under: "nothing",
		cord: "none",
		lights: "none",
	},
} as const satisfies Record<
	string,
	{
		stuff: StuffName;
		other: StuffName;
		under: "ball" | "light" | "nothing";
		cord: "yes" | "none";
		lights: (typeof shines)[number];
	}
>;
type Kind = keyof typeof kinds;
const forms: Record<Exclude<Kind, "block">, Form> = {
	round: {
		size: [0.076, 0.027, 0.08],
		round: 0.037,
		side: [
			[0.005, 0],
			[0, 0.32],
			[0.005, 0.8],
			[0.02, 1],
		],
		bow: [0.86, 0.86, 0.5],
	},
	ball: {
		size: [0.064, 0.036, 0.11],
		round: 0.02,
		side: [
			[0.0015, 0],
			[0, 0.3],
			[0.004, 0.74],
			[0.02, 1],
		],
		bow: [0.62, 0.72, 0.62],
	},
	wheel: {
		size: [0.062, 0.038, 0.114],
		round: 0.026,
		side: [
			[0.003, 0],
			[0, 0.32],
			[0.006, 0.76],
			[0.022, 1],
		],
		bow: [0.5, 0.55, 0.62],
	},
	slim: {
		size: [0.057, 0.0216, 0.1135],
		round: 0.022,
		side: [
			[0.006, 0],
			[0.0005, 0.42],
			[0.003, 0.74],
			[0.02, 1],
		],
		bow: [0.42, 0.42, 0.52],
	},
	gaming: {
		size: [0.068, 0.041, 0.124],
		round: 0.016,
		side: [
			[0.002, 0],
			[0, 0.24],
			[0.005, 0.7],
			[0.021, 1],
		],
		bow: [0.48, 0.5, 0.66],
	},
	upright: {
		size: [0.074, 0.068, 0.122],
		round: 0.024,
		side: [
			[0, 0],
			[0.002, 0.14],
			[0.009, 0.62],
			[0.024, 1],
		],
		bow: [0.76, 0.52, 0.45],
		leans: 0.02,
	},
	trackball: {
		size: [0.09, 0.044, 0.128],
		round: 0.032,
		side: [
			[0.001, 0],
			[0, 0.2],
			[0.009, 0.74],
			[0.03, 1],
		],
		bow: [0.5, 0.42, 0.6],
	},
};
/** Metres: how broad the gap round a button is, and how far something flat lies over what is under it. */
const GAP = 0.0009;
const DRAWN = 0.0005;

export const mouse = thing({
	means:
		"What an arrow on a screen goes along with: the first square ones, one with a ball under it, those with a wheel and a light, a flat one, one for games, one that is held like a hand to shake, or a ball that is turned by itself",
	values: {
		kind: {
			means:
				"what it is like: block (square with one button, 1984), ball (beige with two buttons, of the nineties), round (a coin in a colour, 1998), wheel (as they mostly are), slim (flat, in one piece), gaming (with buttons for the thumb, and light at its foot), upright (the hand is on its side) or trackball (it lies still, and the thumb turns its ball)",
			usual: "wheel",
			of: Object.keys(kinds) as [Kind, ...Kind[]],
		},
		size: {
			means: "how large it is, 1 being usual for its kind",
			usual: 1,
			least: 0.75,
			most: 1.3,
		},
		hand: {
			means:
				"which hand it is made for: this is seen of the kinds gaming, upright and trackball",
			usual: "right",
			of: ["right", "left"],
		},
		lies: {
			means:
				"how it lies: on its feet, or turned over on its back, so that the ball or the light under it is seen",
			usual: "feet",
			of: ["feet", "back"],
		},
		cord: {
			means:
				"whether a cord with a plug goes away from it: as is usual for its kind, if natural",
			usual: "natural",
			of: ["natural", "yes", "none"],
		},
		lights: {
			means:
				"in which colour the one for games shines, and the wheel of any that has one: in none, or as is usual for its kind, if natural",
			usual: "natural",
			of: ["natural", ...shines],
		},
		stuff: {
			means: "what it is of: as is usual for its kind, if natural",
			usual: "natural",
			of: [
				"natural",
				"beige-plastic",
				"white-plastic",
				"grey-body",
				"dark-plastic",
				"black-steel",
				"blue-plastic",
				"green-plastic",
				"terra-plastic",
			],
		},
	},
	make(asked) {
		const { kind } = asked;
		const own = kinds[kind];
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const lights = asked.lights === "natural" ? own.lights : asked.lights;
		const hasCord =
			(asked.cord === "natural" ? own.cord : asked.cord) === "yes";
		const isOver = asked.lies === "back";

		const body = heap();
		let size: V;
		if (kind === "block")
			size = first(body, {
				stuff,
				other: own.other,
				isRound: false,
				to: [0, 0],
			});
		else {
			size = forms[kind].size;
			formed(body, kind, stuff, own.other, lights);
		}
		const [wide, high, long] = size;
		if (isOver) below(body, own.under, [wide, long], stuff === "beige-plastic");
		if (asked.hand === "left") mirrored(body);

		const large: To = ([x, y, z]) => [
			x * asked.size,
			y * asked.size,
			z * asked.size,
		];
		const all = heap();
		all.take(body, large);
		const lies: To = isOver
			? inOrder(([x, y, z]) => [-x, -y, z], settledOf(all))
			: (at) => at;
		const done = heap();
		done.take(all, lies);

		// Where the hand comes down on it.
		const side = asked.hand === "left" ? -1 : 1;
		const on: { at: V; way: V } = isOver
			? { at: [0, 0, long * 0.3], way: [0, 1, 0] }
			: kind === "upright"
				? {
						at: [side * sideAt(forms.upright, 0.5), high * 0.5, 0],
						way: [-side, 0, 0],
					}
				: {
						at: [0, topAt(kind, high, long * 0.1), long * 0.1],
						way: [0, -1, 0],
					};
		const to = inOrder(large, lies);
		const [palm, into] = [to(on.at), wayBy(to, on.at, on.way)];

		if (hasCord)
			lead(
				done,
				stuff === "beige-plastic"
					? "beige-deep"
					: stuff === "white-plastic"
						? "grey-body"
						: "graphite",
				to([0, high * 0.2, 0.004 - long / 2]),
				0.12,
				0.004,
				"grey-body",
			);
		const [[a, b], [c, d]] = [done.reach(0), done.reach(2)];
		const off = moved(-(a + b) / 2, 0, -(c + d) / 2);
		const middle = heap();
		middle.take(done, off);
		return {
			parts: middle.parts(),
			grips: { one: { palm: off(palm), into, about: wide * asked.size } },
		};
	},
});
/** Turned over, as it comes to lie. */
function settledOf(all: Heap): To {
	const over = heap();
	over.take(all, ([x, y, z]) => [-x, -y, z]);
	return settled(over);
}
/** How high its back is there, as a share of its height. */
const bowAt = ({ bow: [front, back, on], size }: Form, z: number) => {
	const t = z / size[2] + 0.5;
	return t < on
		? 1 - (1 - front) * ((on - t) / on) ** 2
		: 1 - (1 - back) * ((t - on) / (1 - on)) ** 2;
};
const topAt = (kind: Kind, high: number, z: number) =>
	kind === "block" ? high : high * bowAt(forms[kind], z);
/** How far its right side is from the middle at half of its length, at a share of its height. */
function sideAt({ side, size, leans = 0 }: Form, up: number) {
	const next = side.findIndex(([, own]) => own >= up);
	const [[a, b], [c, d]] = [side[Math.max(0, next - 1)]!, side[next]!];
	const t = d > b ? (up - b) / (d - b) : 0;
	return size[0] / 2 - (a + (c - a) * t) - leans * up;
}

/** Those that are bowed: their skin is cut into buttons and the rest, and what stands out of it is put in. */
function formed(
	into: Heap,
	kind: keyof typeof forms,
	stuff: StuffName,
	other: StuffName,
	lights: (typeof shines)[number],
) {
	const form = forms[kind];
	const { size, round, side, leans = 0 } = form;
	const [wide, high, long] = size;
	const top = (z: number) => high * bowAt(form, z);
	const skin = solid();
	const rows = curve(
		side.map(([a, b]) => [-a, b]),
		4,
	);
	const [last, up] = rows.at(-1)!;
	boxed(skin, cornered(wide, long, round, 3), [
		...rows.slice(0, -1),
		[last, up, 0, 1],
	]);
	/** Its buttons end there. */
	const ends = -long * 0.06;
	cut(skin, [0, 0, 1], [ends, long * 0.2]);
	// (It is bowed before it is cut any further: what is new lies on flat faces then, and nothing opens between them.)
	bent(skin, ([x, y, z]) => [x - leans * y, y * top(z), z]);
	const nose = -long / 2;
	/** The plane that is at the same share of its height at its nose and where its buttons end. */
	const steep = (top(ends) - top(nose)) / (ends - nose);
	const shareAt = ([, y, z]: V) => y / (top(nose) + steep * (z - nose));
	const cutAt = (share: number, isIn: (at: V) => boolean) =>
		cut(
			skin,
			[0, 1, -steep * share],
			[(top(nose) - steep * nose) * share],
			isIn,
		);

	const spine = kind === "ball" ? GAP / 2 : kind === "round" ? 0.02 : 0.0045;
	const dark: StuffName = stuff === "beige-plastic" ? other : "well";
	const lit = shineOf(lights);
	let stuffAt: Parameters<typeof sharedOut>[2];
	if (kind === "slim") {
		const foot = 0.0046;
		cut(skin, [0, 1, 0], [foot]);
		stuffAt = ([, y]) => (y < foot ? other : stuff);
	} else if (kind === "round") {
		// (Its middle is white from end to end, and the button is a part of that.)
		cut(skin, [1, 0, 0], [-spine, spine]);
		cut(skin, [0, 0, 1], [ends + GAP], ([x]) => Math.abs(x) < spine);
		stuffAt = ([x, y, z]) =>
			Math.abs(x) > spine
				? other
				: y > high * 0.5 && z > ends && z < ends + GAP
					? "graphite"
					: stuff;
	} else if (kind === "upright") {
		// (Both of its buttons are on the side that looks up at the fingers, one over the other.)
		const inner = -leans * 0.6;
		const isAhead = ([, , z]: V) => z < ends;
		cut(skin, [1, 0, 0], [inner], isAhead);
		const isOn = (at: V) => at[0] > inner && isAhead(at);
		for (const share of [0.28, 0.56, 0.66, 0.92]) cutAt(share, isOn);
		stuffAt = (at) => {
			const share = shareAt(at);
			if (!isOn(at) || share < 0.28 || share > 0.92) return stuff;
			return share > 0.56 && share < 0.66 ? "well" : other;
		};
	} else {
		const [from, gap] = [0.46, 0.035];
		cut(skin, [0, 0, 1], [ends + GAP]);
		const isAhead = ([, , z]: V) => z < ends + GAP;
		for (const share of [from, from - gap]) cutAt(share, isAhead);
		cut(
			skin,
			[1, 0, 0],
			[-spine, spine],
			(at) => at[2] < ends && shareAt(at) > from,
		);
		stuffAt = (at) => {
			const [x, , z] = at;
			const share = shareAt(at);
			const isGap =
				isAhead(at) &&
				share > from - gap &&
				(share < from || z > ends || Math.abs(x) < spine);
			return isGap ? dark : stuff;
		};
	}
	if (kind === "gaming") {
		const foot = 0.0042;
		cut(skin, [0, 1, 0], [foot]);
		const isThumb = ([x, , z]: V) =>
			x < -wide * 0.36 && z > ends + GAP && z < long * 0.2;
		const [low, over] = [high * 0.5, high * 0.69];
		cut(skin, [0, 1, 0], [low, over], isThumb);
		const rest = stuffAt;
		stuffAt = (at) => {
			const [, y] = at;
			if (y > 1e-6 && y < foot) return [lit, "shine"];
			return isThumb(at) && y > low && y < over ? "grey-body" : rest(at);
		};
	}
	sharedOut(skin, into, stuffAt);
	if (kind === "gaming")
		shone(into, "shine", lights, [-wide / 2, 0], [wide / 2, 0]);

	if (kind === "trackball") {
		// (Under the thumb.)
		const at: V = [-wide * 0.34, top(-long * 0.1) * 0.62, -long * 0.08];
		const ball = solid();
		spun(
			ball,
			Array.from({ length: 5 }, (_, i) => {
				const by = (-0.35 + (1.35 * i) / 4) * (Math.PI / 2);
				const [c, s] = [Math.max(0, Math.cos(by)), Math.sin(by)];
				return [c * 0.017, s * 0.017, c, s] as const;
			}),
			12,
		);
		into.moved(
			() => sharedOut(ball, into, () => "ink-red"),
			inOrder(
				([x, y, z]) => [x * 0.88 - y * 0.47, y * 0.88 + x * 0.47, z],
				moved(...at),
			),
		);
	}
	if (kind === "slim" || kind === "ball" || kind === "round") return;
	const z = -long * 0.26;
	const wheel: StuffName = lights === "none" ? "rubber-dark" : lit;
	const [far, half] = [0.0105, 0.0032];
	const isUpright = kind === "upright";
	const [x, y] = isUpright
		? [sideAt(form, 0.61) - far + 0.002, 0.61 * top(z)]
		: [0, top(z) - far + 0.0032];
	const along = (by: number): V => (isUpright ? [x, y + by, z] : [by, y, z]);
	post(into.of(wheel, "wheel"), along(-half), along(half), [2 * far, 2 * far], {
		sides: 10,
		bevel: 0,
	});
}

/** What is under it, as is seen when it is turned over. */
function below(
	into: Heap,
	what: "ball" | "light" | "nothing",
	[wide, long]: readonly [number, number],
	isOld: boolean,
) {
	/** So far from the middle its feet are: a round one has no room further out. */
	const apart = long < wide * 1.2 ? 0.28 : 0.38;
	// (What looks along +z looks down.)
	const down: To = ([a, b, c]) => [a, -c, b];
	into.moved(() => {
		for (const s of [-1, 1])
			sheet(
				into.of("grey-body"),
				[roundOf([0, s * long * apart], [wide * 0.5, long * 0.07], 0.003, 1)],
				DRAWN,
			);
		if (what === "ball") {
			const ring = isOld ? "beige-deep" : "grey-body";
			sheet(into.of(ring), [ringOf([0, 0], 0.019, 14)], DRAWN);
			sheet(into.of("well"), [ringOf([0, 0], 0.0125, 12)], 2 * DRAWN);
		}
		if (what === "light") {
			patch(into.of("well"), [-0.009, -0.008], [0.009, 0.008], DRAWN);
			patch(into.of("lit-red"), [-0.0025, -0.003], [0.0025, 0.003], 2 * DRAWN);
		}
	}, down);
	if (what !== "ball") return;
	const ball = solid();
	const [round, sunk] = [0.0115, 0.0085];
	spun(
		ball,
		[0, 0.5, 1].map((t) => {
			const by = Math.asin(sunk / round) * (1 - t) + (Math.PI / 2) * t;
			const [c, s] = [Math.max(0, Math.cos(by)), Math.sin(by)];
			return [c * round, s * round - sunk + 2 * DRAWN, c, s] as const;
		}),
		10,
	);
	into.moved(
		() => sharedOut(ball, into, () => "rubber-dark"),
		([x, y, z]) => [x, -y, -z],
	);
}
