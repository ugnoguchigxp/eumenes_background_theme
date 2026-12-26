/**
 * The light of each time of day in a room that is made from values: the sun and sky outside, what comes back
 * from its own walls and floor by their colours, and its lamps.
 */
import type { Outside } from "../../algorithms/outside";
import type { LampKind, RoomPlan } from "../../algorithms/rooms";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { roomAlbedo, type RoomStuff } from "../../parts/rooms/kinds";
import type { Hour } from "../../play";
import { lightAt as outOfDoors, madeOut, type Own, perHour } from "../hours";
import type { RoomLight } from "../room";

type Rgb = readonly [number, number, number];
const own: Own = { sunset: 0, night: { sky: 1, moon: 1 } };
/** So much light has to fall on people in here for the darkest face to be made out: without the lamps, on a day without sun, and with the lamps. */
const LEAST = { off: 0.72, dull: 1, on: 0.36 };

type Now = {
	/** Where the sun comes from, or the moon, before the stage; from a side it is turned there. */
	sun: Rgb;
	/** How strongly it lies on what it strikes. */
	strikes: number;
	/** The sky's light at the openings, how it leans in colour, and how much of it the room throws back. */
	open: number;
	tint: Rgb;
	back: number;
	outdoors: number;
	/** How used to the light one's eyes are without the lamps, and with them. */
	exposure: readonly [number, number];
	/** How strong the lamps are to such eyes. */
	lamp: number;
	people: { sun: number; ambient: number; lamp: number };
};
const hours: Record<Hour["time"] | "sealed", Now> = {
	morning: {
		sun: [0.52, 0.4, 0.76],
		strikes: 1.5,
		open: 2.5,
		tint: [1.07, 1, 0.94],
		back: 0.76,
		outdoors: 0.95,
		exposure: [1.18, 1.08],
		lamp: 0.8,
		people: { sun: 0.8, ambient: 1.35, lamp: 0.2 },
	},
	day: {
		sun: [-0.3, 0.72, 0.62],
		strikes: 1.5,
		open: 2.7,
		tint: [1.05, 1, 0.94],
		back: 0.88,
		outdoors: 1,
		exposure: [1.14, 1.05],
		lamp: 0.8,
		people: { sun: 0.8, ambient: 1.35, lamp: 0.2 },
	},
	evening: {
		sun: [-0.52, 0.27, 0.81],
		strikes: 1.45,
		open: 1.5,
		tint: [1.22, 0.94, 0.66],
		back: 0.36,
		outdoors: 0.72,
		exposure: [1.1, 0.98],
		lamp: 1.7,
		people: { sun: 0.8, ambient: 1.05, lamp: 0.3 },
	},
	night: {
		sun: [-0.45, 0.55, 0.7],
		strikes: 2.6,
		open: 1.1,
		tint: [0.9, 0.98, 1.15],
		back: 0.3,
		outdoors: 0.28,
		exposure: [1.6, 0.98],
		lamp: 2.4,
		people: { sun: 3.5, ambient: 2.2, lamp: 0.42 },
	},
	/** A room without daylight: the same at any hour. */
	sealed: {
		sun: [-0.3, 0.72, 0.62],
		strikes: 0,
		open: 0.55,
		tint: [1.06, 1, 0.94],
		back: 0.55,
		outdoors: 0.3,
		exposure: [1.3, 1.12],
		lamp: 1.7,
		people: { sun: 0.35, ambient: 0.8, lamp: 0.36 },
	},
};
const warm: Rgb = [1, 0.83, 0.62];
const white: Rgb = [0.96, 0.95, 0.88];
/** The colour of each kind of lamp, and how strong it is: many lamps share what one of them has. */
export const lampLights: Record<LampKind, { colour: Rgb; much: number }> = {
	chandelier: { colour: warm, much: 1 },
	pendant: { colour: warm, much: 0.8 },
	tube: { colour: white, much: 1 },
	flush: { colour: white, much: 0.75 },
	paper: { colour: [1, 0.86, 0.68], much: 1 },
	lantern: { colour: [1, 0.8, 0.58], much: 0.8 },
	pierced: { colour: [1, 0.78, 0.52], much: 0.75 },
	candles: { colour: [1, 0.72, 0.44], much: 1 },
	// (It hangs far over whatever it is to light.)
	highbay: { colour: white, much: 2.6 },
};

const times = (by: number, [r, g, b]: Rgb): Rgb => [r * by, g * by, b * by];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Rgb, b: Rgb, t: number) =>
	a.map((c, i) => mix(c, b[i]!, t)) as [number, number, number];
const mean = ([r, g, b]: Rgb) => (r + g + b) / 3;

export type Light = RoomLight & {
	/** How strong its lamps are, in the room and on people; and what the walls throw back of them. */
	lamp: number;
	shown: number;
	lampBounce: Rgb;
};

/** `lamps`: how much light all of them give together, next to one chandelier; `glow`: in which colour. */
export function lightOf(
	plan: RoomPlan<RoomStuff>,
	lamps: number,
	view?: Outside,
	glow: Rgb = warm,
) {
	const { finish, sun: from } = plan;
	const { wall, floor, ceiling, dado } = finish;
	const share = dado ? dado.high / plan.high : 0;
	/** What is large in the room, and how large. */
	const parts: readonly (readonly [RoomStuff, number])[] = [
		[wall, 4 * (1 - share)],
		[dado?.stuff ?? wall, 4 * share],
		[floor, 1.3],
		[ceiling, 1.2],
	];
	const all = parts.reduce((sum, [, much]) => sum + much, 0);
	const colour = [0, 1, 2].map(
		(k) =>
			parts.reduce(
				(sum, [name, much]) => sum + roomAlbedo(name)[k]! * much,
				0,
			) / all,
	) as unknown as Rgb;
	/** What it throws back, next to a white room with a floor of oak. */
	const backs = colour.map((c) => Math.max(0.35, c / 0.58)) as unknown as Rgb;
	/** Eyes open further in a room of dark colours. */
	const used = Math.min(1.7, Math.max(1, (0.5 / mean(colour)) ** 0.42));
	const walls = colour.map((c) =>
		mix(1, c / mean(colour), 0.45),
	) as unknown as Rgb;
	const turned = ([x, y, z]: Rgb): Rgb =>
		from === "left" || from === "right"
			? [(from === "right" ? 1 : -1) * z, y * 0.8, Math.abs(x) * 0.6 + 0.12]
			: [x, y, z];
	const sealed = from === "none";
	const space = view?.outside === "space";
	const at = perHour((hour) => {
		const { outside } = outOfDoors(
			sealed ? { time: "day", weather: "clear" } : hour,
			own,
			sealed || space ? "auto" : view?.season,
		);
		const now = sealed ? hours.sealed : hours[hour.time];
		const way = turned(now.sun);
		const sun = times(1 / Math.hypot(...way), way) as [number, number, number];
		const [sr, sg, sb] = outside.skyAmbient;
		const shadowing: Atmosphere = {
			...outside,
			sun,
			night: 0,
			cloud: hour.weather === "clear" ? 0 : outside.cloud,
		};
		const { ambient } = now.people;
		const people = {
			sunColour: outside.sunColour,
			sunStrength: outside.sunStrength * now.people.sun,
			// (In a room that light comes from the walls as well, and has their colour.)
			skyAmbient: between(
				times(ambient, outside.skyAmbient),
				times(ambient * mean(outside.skyAmbient), walls),
				0.7,
			),
		};
		const open = times(now.open, [
			sr * 1.06 * now.tint[0],
			sg * 1.02 * now.tint[1],
			sb * 0.97 * now.tint[2],
		]);
		return {
			now,
			outside:
				sealed && view
					? outOfDoors(hour, own, space ? "auto" : view.season).outside
					: outside,
			strength: outside.sunStrength * now.strikes,
			sunColour: outside.sunColour,
			shadowing,
			sun,
			open,
			bounce: open.map((c, i) => c * now.back * backs[i]!) as unknown as Rgb,
			lampBounce: glow.map(
				(c, i) => 0.17 * now.lamp * Math.min(1.5, lamps) * c * backs[i]!,
			) as unknown as Rgb,
			// (Where no sun comes in, all there is to see a face by is this.)
			off: madeOut(
				people,
				hour.weather === "clear" || sealed ? LEAST.off : LEAST.dull,
			),
			on: madeOut(people, LEAST.on),
		};
	});
	/** `much`: how far the lamps have come on, 0 to 1. */
	return (hour: Hour, much: number): Light => {
		const { now, off, on, lampBounce, ...rest } = at(
			space ? { time: hour.time, weather: "clear" } : hour,
		);
		const [dark, lit] = now.exposure;
		return {
			...rest,
			outdoors: now.outdoors,
			exposure: mix(dark, lit, much) * used,
			lamp: now.lamp * much,
			lampBounce: times(much, lampBounce),
			shown: now.people.lamp * now.lamp * much * (sealed ? 1 : 0.72),
			people: {
				...off,
				skyAmbient: between(off.skyAmbient, on.skyAmbient, much),
			},
		};
	};
}
/** Whether whoever comes in at that time finds the lamps lit. */
export const litAt = ({ sun }: Pick<RoomPlan, "sun">, time: Hour["time"]) =>
	sun === "none" || time === "evening" || time === "night";
