/** What light one's eyes are used to on the way through the rooms, and what light a room has from the next one. */
import type { Vector3 } from "three";
import { smooth } from "../../../parts/vector";
import { WALL, type Space } from "./kinds";
import { brightness, fallsIn, type Daylight, type Rgb } from "./lights";
import type { Raised } from "./raised";

/** Over so many metres, before the door and after it, one's eyes grow used to the light of the next room. */
const [NEXT, USED] = [20, 6];
/** How far they grow used to little light, and to its colour; and how bright all looks to them. */
const EYES = 0.9;
const WHITE = 0.72;
const BRIGHT = 5;
/** By night it stays so much darker, even with the lamps on. */
const DUSK = 0.3;
/** How much paler a room is to look at than one full of furniture: walls and tiles close round one dazzle. */
const PALE: Record<Space, number> = {
	bedroom: 1,
	kids: 1.25,
	study: 1.1,
	living: 1,
	kitchen: 1,
	entry: 2.3,
	garden: 1,
	hall: 2.4,
};

/** Towards the sun, in a room's own ways. */
const sunIn = ({ uniforms }: Raised) =>
	(uniforms.uSunAt!.value as Vector3).toArray();
/** What falls on things in a room. */
export const fallsAt = (raised: Raised, daylight: Daylight): Rgb =>
	fallsIn(raised.plan, raised.keys, daylight, sunIn(raised));

/** How bright and of what colour all is drawn for one who walks `at` so many metres along the road: over to the next room's light as soon as that is what one looks at. */
export function exposureAt(
	at: number,
	rooms: readonly Raised[],
	daylight: Daylight,
	night: number,
): Rgb {
	const sum: [number, number, number] = [0, 0, 0];
	let all = 0;
	for (const raised of rooms) {
		const { room, from, to } = raised.plan;
		const near =
			smooth(from - NEXT - WALL, from + USED, at) *
			(1 - smooth(to - NEXT, to + WALL + USED, at));
		if (!near) continue;
		fallsAt(raised, daylight).forEach((falls, k) => {
			sum[k]! += near * Math.log(falls * PALE[room] + 1e-5);
		});
		all += near;
	}
	const used = sum.map((one) => (all ? Math.exp(one / all) : 0.1));
	const much = brightness(used as unknown as Rgb);
	const by = (BRIGHT * (1 - DUSK * night)) / much ** EYES;
	return used.map((c) => by / (c / much) ** WHITE) as unknown as Rgb;
}
/** Tells a room of the light beyond its two doors: `beside` are the rooms before and after it, as long as they stand. */
export function lookBeyond(
	raised: Raised,
	beside: readonly (Raised | undefined)[],
	daylight: Daylight,
) {
	const { uBeyond, uBetween } = raised.uniforms;
	const own = fallsAt(raised, daylight);
	beside.forEach((other, i) => {
		const there = other ? fallsAt(other, daylight) : own;
		(uBeyond!.value as Vector3[])[i]!.set(...there);
		(uBetween!.value as Vector3[])[i]!.set(
			Math.sqrt(own[0] * there[0]),
			Math.sqrt(own[1] * there[1]),
			Math.sqrt(own[2] * there[2]),
		);
	});
}
