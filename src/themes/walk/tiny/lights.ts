/** What the hour, the season and the weather come to in the rooms: linear light, for the shaders (./rays-glsl.ts). */
import type { Atmosphere } from "../../../parts/climate/atmosphere";
import { smooth } from "../../../parts/vector";
import type { RoomPlan } from "./house";
import { MM } from "./kinds";
import type { Pane, Season } from "./layout";
import { KEYS } from "./rays-glsl";

export type Rgb = readonly [number, number, number];
type Xyz = readonly [number, number, number];
const linear = (c: readonly number[]): Rgb => [
	c[0]! ** 2.2,
	c[1]! ** 2.2,
	c[2]! ** 2.2,
];
const scaled = (c: Rgb, by: number): Rgb => [c[0] * by, c[1] * by, c[2] * by];
const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];
export const brightness = (c: Rgb) =>
	c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/** The sun's light on a face turned to it, next to the sky's own brightness, by day; and the moon's by night. */
const SUN = 5.2;
const MOON = 0.35;
/** A lamp's light a metre off, of brightness 1; and its colour. */
const LAMP = 46;
const LAMP_COLOUR: Rgb = [1, 0.74, 0.46];

export type Daylight = {
	/** The sky seen from below, what comes in by a window, the sun on a face turned to it, what grows, and the lamps. */
	sky: Rgb;
	window: Rgb;
	sun: Rgb;
	green: Rgb;
	lamp: Rgb;
};
export function daylightOf(light: Atmosphere): Daylight {
	const sky = mixed(linear(light.horizon), linear(light.skyTop), 0.4);
	const clear = 1 - 0.85 * light.cloud;
	const sun = scaled(
		linear(light.sunColour),
		light.sunStrength *
			clear *
			(SUN + (MOON - SUN) * light.night) *
			smooth(0.0, 0.08, light.sun[1]),
	);
	const leaves = mixed(
		linear(light.leaf),
		linear([0.44, 0.4, 0.37]),
		0.6 * light.bare,
	);
	const falls = brightness(sky) * 1.9 + brightness(sun) * 0.45;
	const on = smooth(0.12, 0.55, light.night);
	const green = scaled(leaves, 0.75 * falls);
	return {
		sky,
		window: mixed(sky, green, 0.3),
		sun,
		green,
		lamp: scaled(LAMP_COLOUR, on * LAMP),
	};
}
export const seasonOf = (light: Atmosphere): Season => {
	const { bare, autumn, blossom, cover } = light;
	if (bare > 0.5 || cover > 0.6) return "winter";
	if (autumn > 0.4) return "autumn";
	return blossom > 0.2 ? "spring" : "summer";
};

/** A window or an open door as the shaders know it: its middle, half its sides, and which way its light goes in. */
export type Opening = Pick<Pane, "bars" | "clear" | "door"> & {
	at: Xyz;
	u: Xyz;
	v: Xyz;
	into: Xyz;
	/** Square metres of the walk. */
	area: number;
};
export function openingsOf({
	layout,
	mirrored,
	start,
	end,
}: RoomPlan): Opening[] {
	const side = mirrored ? -1 : 1;
	return layout.panes.map((pane) => {
		const { wall, from, to, low, high, bars, clear, door } = pane;
		const along = ((from + to) / 2) * MM;
		const half = ((to - from) / 2) * MM;
		const [up, tall] = [((low + high) / 2) * MM, ((high - low) / 2) * MM];
		const area = 4 * half * tall;
		const v: Xyz = [0, tall, 0];
		if (wall === "right")
			return {
				bars,
				clear,
				door,
				area,
				v,
				at: [side * layout.right * MM, up, -along],
				u: [0, 0, half],
				into: [-side, 0, 0],
			};
		const last = wall === "end";
		return {
			bars,
			clear,
			door,
			area,
			v,
			at: [side * along, up, -(last ? end : start) * MM],
			u: [half, 0, 0],
			into: [0, 0, last ? 1 : -1],
		};
	});
}

/** One of the places that the light of the day comes from: in the garden a way towards the sky. */
export type Key = { at: Xyz; into: Xyz; much: number };
const fraction = (i: number, base: number) => {
	let [f, r] = [1, 0];
	for (let n = i; n > 0; n = Math.floor(n / base)) {
		f /= base;
		r += f * (n % base);
	}
	return r;
};
export function keysOf(plan: RoomPlan, openings: readonly Opening[]): Key[] {
	if (plan.layout.open)
		return Array.from({ length: KEYS }, (_, i) => {
			const up = 0.06 + 0.94 * ((i + 0.5) / KEYS);
			const round = i * 2.399963;
			const flat = Math.sqrt(1 - up * up);
			return {
				at: [Math.cos(round) * flat, up, Math.sin(round) * flat] as const,
				into: [0, -1, 0] as const,
				much: (2 * Math.PI) / KEYS,
			};
		});
	// Each window has as many as its share of the light, but none goes without.
	const all = openings.reduce((sum, { area, clear }) => sum + area * clear, 0);
	const counts = openings.map(({ area, clear }) =>
		Math.max(2, Math.round((KEYS * area * clear) / all)),
	);
	for (let i = 0; counts.reduce((a, b) => a + b, 0) !== KEYS; i++) {
		const most = counts.indexOf(Math.max(...counts));
		counts[most]! += counts.reduce((a, b) => a + b, 0) > KEYS ? -1 : 1;
		if (i > 99) break;
	}
	return openings.flatMap(({ at, u, v, into, area, clear }, k) =>
		Array.from({ length: counts[k]! }, (_, i): Key => {
			const a = ((i + 0.5) / counts[k]!) * 2 - 1;
			const b = fraction(i + 1, 2) * 2 - 1;
			// (A little inside, before what hangs in the window.)
			const place = (n: 0 | 1 | 2) =>
				at[n] + u[n] * a * 0.94 + v[n] * b * 0.94 + into[n] * 0.3;
			return {
				at: [place(0), place(1), place(2)],
				into,
				much: (area * clear) / counts[k]!,
			};
		}),
	);
}

/** Of all light in a room so much comes back from what it falls on. */
const BACK = 0.5;
/**
 * What falls on what lies in the middle of a room, next to nothing in the way: how bright it is to one who comes in,
 * and of what colour. `sunAt` is towards the sun, in the room's own ways.
 */
export function fallsIn(
	{ layout, start, end }: RoomPlan,
	keys: readonly Key[],
	{ sky, window, sun, lamp }: Daylight,
	sunAt: Xyz,
): Rgb {
	const { left, right, high, lamp: hangs } = layout;
	const shines = brightness(lamp) * hangs.bright;
	const add = (day: number, sunny: number, lit: number): Rgb => {
		const of = (k: 0 | 1 | 2) =>
			(layout.open ? sky : window)[k] * day +
			sun[k] * sunny +
			(shines && (lamp[k] / brightness(lamp)) * shines * lit);
		return [of(0), of(1), of(2)];
	};
	if (layout.open) return add(2.6, 0.12 + 0.42 * Math.max(0, sunAt[1]), 0.0012);
	const [wide, tall, long] = [
		(left + right) * MM,
		high * MM,
		(end - start) * MM,
	];
	const walls = 2 * (wide * tall + tall * long + long * wide);
	const back = BACK / (1 - BACK) / walls;
	const along = (start + end) / 2;
	const middle = [0, 2, -along * MM] as const;
	let [day, all, sunny] = [0, 0, 0];
	for (const { at, into, much } of keys) {
		const d = middle.map((m, k) => m - at[k]!) as [number, number, number];
		const q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
		const c = (d[0] * into[0] + d[1] * into[1] + d[2] * into[2]) / Math.sqrt(q);
		day += (much * Math.max(0.15, c)) / (q + 60);
		all += much;
		sunny +=
			0.6 *
			much *
			Math.max(
				0,
				-sunAt[0] * into[0] - sunAt[1] * into[1] - sunAt[2] * into[2],
			);
	}
	const { at } = hangs;
	const away = (at[0] ** 2 + (at[1] - along) ** 2 + at[2] ** 2) * MM * MM;
	return add(
		day + Math.PI * all * back,
		sunny * back,
		0.6 / (away + 120) + 8 * back,
	);
}
