/** How the parts of the small rocket's models go, second by second (./playing.ts): it itself on its island, what a screen shows of it, its stage that the air presses in, and the fuel that swings in it. Numbers alone; the parts are made in scripts/stage-props. */
import type { V } from "../../algorithms/vector";
import type { Key, Played, Plays } from "./playing";

const none: Played = { keys: [{ at: 0, seen: false }] };
const stays: Played = { keys: [{ at: 0 }] };
/** A key each so many seconds. */
const each = (every: number, till: number, key: (t: number) => Omit<Key, "at">) =>
	Array.from({ length: Math.round(till / every) + 1 }, (_, i) => ({
		at: i * every,
		...key(i * every),
	}));

/** Seconds from its fire until it leaves its stand, and metres a second faster each second from then on, as large as it is here. */
const [LEAVES, FASTER] = [1.7, 1.25];
const smoke = (i: number): Played => {
	const a = (2 * Math.PI * i) / 5 + 0.5;
	const [x, z] = [Math.cos(a), -0.8 * Math.sin(a)];
	const way = (far: number, up: number): V => [x * far, up, z * far];
	return {
		about: [0, 0.32, 0],
		keys: [
			{ at: 0.1, size: 0 },
			{ at: 1.2, size: 0.75, to: way(0.3, 0), way: "out" },
			{ at: 4, size: 1.35, to: way(1.5, 0.1) },
			{ at: 14, size: 1.9, to: way(3, 0.9), way: "out" },
		],
	};
};
export const pad: Plays = {
	rocket: {
		about: [0, 1, 0],
		keys: each(0.3, 15, (t) => ({
			to: [0, 0.5 * FASTER * Math.max(0, t - LEAVES) ** 2, 0],
			turn: 0.05 * Math.max(0, t - 5) ** 2,
		})),
	},
	flame: {
		with: "rocket",
		about: [0, 0.53, 0],
		keys: [
			{ at: 0, size: 0 },
			{ at: 0.5, size: [1.15, 3, 1.15], way: "out" },
			{ at: LEAVES, size: [1.1, 4, 1.1] },
			{ at: LEAVES + 1.4, size: [1, 7, 1] },
		],
		breathes: { every: 0.23, by: 0.05 },
	},
	...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`smoke-${i}`, smoke(i)])),
};

const STACK: V = [-0.257, 1.785, 0.1];
/** Its engine stops where the seconds begin; till then it has climbed from its island for half a minute. */
export const falls: Plays = {
	still: stays,
	whole: {
		about: STACK,
		keys: [
			{ at: -32, to: [-0.13, -0.72, 0], size: 0.8, turn: -6 },
			{ at: 0, to: [0, 0, 0], size: 1, turn: 0, way: "out" },
			{ at: 1.1, to: [0.07, 0.07, 0], turn: 12, way: "out" },
			{ at: 2.6, to: [0.4, -0.12, 0], turn: 100, way: "in" },
			{ at: 4, to: [0.87, -1.06, 0], turn: 166 },
			{ at: 4.01, seen: false, way: "jump" },
		],
	},
	flame: {
		with: "whole",
		about: [-0.305, 1.35, 0.1],
		keys: [
			{ at: 0, size: 1 },
			{ at: 0.35, size: 0 },
		],
		breathes: { every: 0.27, by: 0.07 },
	},
	trail: {
		about: [-0.42, 0.56, 0.05],
		keys: [
			{ at: -32, size: [1, 0.04, 1] },
			{ at: 0, size: 1, way: "out" },
			{ at: 12, size: [1.5, 1.04, 1] },
		],
	},
	burst: {
		about: [0.62, 0.6, 0.05],
		keys: [
			{ at: 3.9, size: 0 },
			{ at: 4.6, size: 1, way: "out" },
			{ at: 14, size: 1.25, way: "out" },
		],
	},
};

/** So far along the way that it flies where the sky is black. */
const on = (far: number, x = 0, y = 0): V => [0.669 * far + x, 0.743 * far + y, 0];
const LOW: V = [-0.374, 1.128, 0.1];
const UP: V = [0.022, 1.568, 0.1];
const still = { still: stays, hit: none, off: none };
const lowflame = (...keys: Key[]): Played => ({
	with: "low",
	about: [-0.663, 0.807, 0.1],
	keys,
	breathes: { every: 0.27, by: 0.07 },
});
const upflame = (...keys: Key[]): Played => ({
	with: "up",
	about: [-0.165, 1.36, 0.1],
	keys,
	breathes: { every: 0.27, by: 0.07 },
});
/** It climbs a little until its lower engine stops; for a moment some push is left in that. */
const CLIMBS: Key[] = [
	{ at: -30, to: on(-0.3) },
	{ at: 0, to: on(0) },
];

/** Its upper stage alone: it swings to and fro, more and more, and then goes round and round without its engine. */
export const swings: Plays = {
	...still,
	low: none,
	lowflame: none,
	up: {
		about: UP,
		keys: [
			{ at: 0, to: [-0.05, -0.1, 0] },
			...[4, -7, 11, -16, 22, -30, 40].map(
				(turn, i): Key => ({ at: 0.6 + i * 1.05, turn }),
			),
			{ at: 10, turn: 120, to: [0.05, -0.12, 0] },
			{ at: 26, turn: 560, to: [0.3, -0.3, 0] },
		],
	},
	upflame: upflame({ at: 7, size: 1 }, { at: 7.4, size: 0 }),
};
/** There is no more picture. */
export const goesDark: Plays = {
	still: stays,
	hit: none,
	low: { about: LOW, keys: [...CLIMBS, { at: 0.01, seen: false }] },
	up: { about: UP, keys: [...CLIMBS, { at: 0.01, seen: false }] },
	lowflame: lowflame({ at: 0 }),
	upflame: none,
	off: { keys: [{ at: -0.01, seen: false }, { at: 0, seen: true }] },
};
/** A second and a half after its engine has stopped it is parted, and what push is left has the lower stage run into the upper one. */
export const strikes: Plays = {
	still: stays,
	off: none,
	low: {
		about: LOW,
		keys: [
			...CLIMBS,
			{ at: 1.5 },
			{ at: 3.2, to: on(0.21), way: "in" },
			{ at: 8, to: on(0.12, -0.1, -0.12), turn: -24, way: "out" },
			{ at: 24, to: on(0, -0.2, -0.3), turn: -70 },
		],
	},
	lowflame: lowflame(
		{ at: 0, size: 1 },
		{ at: 0.3, size: 0.26 },
		{ at: 3.2, size: 0.24 },
		{ at: 4, size: 0 },
	),
	up: {
		about: UP,
		keys: [
			...CLIMBS,
			{ at: 1.5 },
			{ at: 3.2, to: on(0.13), way: "out" },
			{ at: 8, to: on(0.24, 0.12, -0.06), turn: 40, way: "out" },
			{ at: 24, to: on(0.24, 0.3, -0.3), turn: 130 },
		],
	},
	upflame: none,
	hit: {
		with: "low",
		about: [-0.129, 1.41, 0.23],
		keys: [
			{ at: 3.19, size: 0 },
			{ at: 3.35, size: 1.05, way: "out" },
			{ at: 3.8, size: 0.9 },
			{ at: 4.3, size: 0 },
		],
	},
};
/** It waits for five seconds; then it is parted, and three seconds later its upper engine burns. */
export const parts: Plays = {
	...still,
	low: {
		about: LOW,
		keys: [
			...CLIMBS,
			{ at: 5 },
			{ at: 8, to: on(-0.08) },
			{ at: 18, to: on(-0.12, -0.1, -0.2), turn: -30, size: 0.85 },
		],
	},
	lowflame: lowflame(
		{ at: 0, size: 1 },
		{ at: 0.3, size: 0.26 },
		{ at: 2.6, size: 0 },
	),
	up: {
		about: UP,
		keys: [
			...CLIMBS,
			{ at: 5 },
			{ at: 8, to: on(0.28) },
			{ at: 18, to: on(0.62), size: 0.75, way: "in" },
			{ at: 40, to: on(0.72), size: 0.6 },
		],
	},
	upflame: upflame({ at: 8, size: 0 }, { at: 8.5, size: 1, way: "out" }),
};
/** Its upper stage goes round the Earth. */
export const circles: Plays = {
	...still,
	low: none,
	lowflame: none,
	upflame: none,
	up: {
		about: UP,
		keys: [0, 1, 2, 3, 4, 5, 6].map((i): Key => {
			const x = -1.05 + 0.35 * i;
			return {
				at: 8 * i,
				to: [x - UP[0], 1.62 - (x / 2.05) ** 2 * 0.62 - UP[1], 0],
				turn: 48 + (Math.atan((2 * 0.62 * x) / 2.05 ** 2) * 180) / Math.PI,
				size: 0.8,
			};
		}),
	},
};

/** Which of its skins one sees, from when on. */
const skins = (...from: (readonly [number, number])[]): Plays =>
	Object.fromEntries(
		[0, 1, 2, 3].map((skin) => [
			`skin-${skin}`,
			{ keys: from.map(([at, now]): Key => ({ at, seen: now === skin })) },
		]),
	);
export const pressedIn: Plays = {
	...skins([-1, 0], [0.05, 1], [2.6, 2], [5.4, 3]),
	legs: none,
};
/** Somebody is in it until five seconds before that. */
export const popsOut: Plays = {
	...skins([-1, 3], [0.05, 2], [1.5, 1], [2.9, 0]),
	legs: {
		about: [2, 0.7, -1.38],
		keys: [{ at: -6 }, { at: -5, seen: false }],
		sways: { every: 0.9, by: 3.5 },
	},
};

/** What is in it stands so much higher at one side, and its middle stays as high as it is; it all goes after that. */
const [LEVEL, ROOM, WEDGE, SWING] = [1.34, 0.36, 0.3, 1.5];
function fluid(high: (t: number) => number, after: number): Plays {
	const tilt = (t: number) => high(t) * Math.sin((2 * Math.PI * t) / SWING);
	const wedge = (side: number): Played => ({
		with: "tank",
		about: [0, LEVEL, 0],
		keys: each(0.1, 24, (t) => {
			const much = side * tilt(t);
			return {
				size: [1, Math.max(0, much) / WEDGE, 1],
				to: [0, -Math.abs(much) / 2, 0],
			};
		}),
	});
	return {
		tank: {
			about: [0, 1.42, 0],
			keys: each(0.1, 24, (t) => ({ turn: after * tilt(t - 0.25) })),
		},
		fluid: {
			with: "tank",
			about: [0, LEVEL - ROOM, 0],
			keys: each(0.1, 24, (t) => ({
				size: [1, 1 - Math.abs(tilt(t)) / 2 / ROOM, 1],
			})),
		},
		left: wedge(-1),
		right: wedge(1),
	};
}
export const swells: Plays = {
	...fluid((t) => Math.min(0.29, 0.03 * Math.max(0, t)), 52),
	plates: none,
};
export const steady: Plays = {
	...fluid((t) => (t > 0 ? 0.05 * Math.exp(-t / 6) : 0), 40),
	plates: { ...stays, with: "tank" },
};
