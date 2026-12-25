/**
 * The spells there are, in numbers and words alone: what each is, what may be asked of it, and how long it takes. Whoever
 * offers them, checks what is asked for or reckons when one lands reads this, and needs nothing that draws.
 */
import type { Values } from "../algorithms/values";
import { clamp } from "../algorithms/vector";

export type SpellPlan<T extends Values = Values> = {
	/** What it is, in one sentence: whoever chooses among spells goes by it. */
	means: string;
	/** Seconds that it gathers for before the hand that casts it. */
	gathers: number;
	/** Metres a second from there to what it is cast at. */
	speed: number;
	/** Seconds from when it lands until nothing is left of it. */
	lasts: number;
	/** Whoever it is cast at starts back as it lands. */
	startles: boolean;
	/** Seconds from when it lands until whoever it is cast at is hidden by it: something else may then be in their place. */
	changes?: number;
	values: T;
};

const plan = <const T extends Values>(it: SpellPlan<T>) => it;
const size = {
	means: "how large it is, 1 being as large as one is thrown at a person",
	usual: 1,
	least: 0.6,
	most: 1.5,
};
const much = (means: string, usual: number) => ({
	means: `${means}, from 0 for none to 1`,
	usual,
	least: 0,
	most: 1,
});

export const plans = {
	fire: plan({
		means:
			"A ball of fire that flies with a tail of flames, and bursts into fire, sparks and black smoke",
		gathers: 1,
		speed: 5,
		lasts: 1.8,
		startles: true,
		values: { size, smoke: much("how much smoke is left of it", 0.7) },
	}),
	thunder: plan({
		means: "Lightning that leaps from the hand, forks, and leaves sparks",
		gathers: 1,
		speed: 40,
		lasts: 1.4,
		startles: true,
		values: { size, forks: much("how much it forks on its way", 0.6) },
	}),
	earth: plan({
		means:
			"Rocks that break out of the ground one after the other, and close round what they come to",
		gathers: 0.9,
		speed: 5.5,
		lasts: 2.2,
		startles: true,
		values: {
			size,
			stone: {
				means: "what stone the rocks are of",
				usual: "basalt",
				of: ["basalt", "granite", "sandstone"],
			},
		},
	}),
	wind: plan({
		means:
			"A whirl of wind, seen by the dust and the leaves in it, that rises round whoever it comes to",
		gathers: 0.9,
		speed: 6,
		lasts: 1.9,
		startles: true,
		values: { size, leaves: much("how many leaves go with it", 0.6) },
	}),
	water: plan({
		means:
			"A ball of water that wobbles as it flies, breaks, and lies on the ground as a pool",
		gathers: 1,
		speed: 5,
		lasts: 2.2,
		startles: true,
		values: { size, splash: much("how many drops fly off", 0.6) },
	}),
	ice: plan({
		means:
			"A lance of ice, and where it lands crystals that grow out of the ground, with rime and cold mist",
		gathers: 1,
		speed: 8,
		lasts: 2.2,
		startles: true,
		values: { size, spikes: much("how thickly the crystals stand", 0.6) },
	}),
	change: plan({
		means:
			"Bands and motes of light that wind up round somebody until they are hidden, draw together into something small, and open: to change one into something else",
		gathers: 1.1,
		speed: 3.5,
		lasts: 2.7,
		startles: false,
		changes: 0.95,
		values: {
			size,
			tone: {
				means: "whether its light is that of blossom or that of gold",
				usual: "rose",
				of: ["rose", "gold"],
			},
		},
	}),
	dark: plan({
		means:
			"A ball of darkness that swallows the light round it, and bands of shadow that wind up round whoever it comes to",
		gathers: 1.1,
		speed: 4,
		lasts: 2.1,
		startles: true,
		values: { size, bands: much("how thick the bands of shadow are", 0.6) },
	}),
	light: plan({
		means:
			"Light that is called down on somebody as a shaft from above, with a ring on the ground: to bless, to heal or to reveal",
		gathers: 1,
		speed: 9,
		lasts: 2.2,
		startles: false,
		values: {
			size,
			tone: {
				means: "whether it is as warm as the sun or as cool as the moon",
				usual: "warm",
				of: ["warm", "cool"],
			},
		},
	}),
};
export type SpellName = keyof typeof plans;
export const spellNames = Object.keys(plans) as SpellName[];

/** Seconds on its way, at the least and at the most: neither a step nor a street away is it otherwise. */
const WAY = [0.08, 1.1] as const;
/** Seconds that it is held up for, if it is cast at nothing. */
const HELD = 1.6;
/** Seconds in which it goes out in the hand. */
export const GOES_OUT = 0.6;

/** When it is let go, when it lands, if it does, and when nothing is left of it: seconds from its beginning. */
export type Times = { leaves: number; lands?: number; ends: number };
/** `far`: metres to what it is cast at; none if it is only held up. */
export function timesOf(
	{ gathers, speed, lasts }: SpellPlan,
	far?: number,
): Times {
	if (far === undefined)
		return { leaves: gathers + HELD, ends: gathers + HELD + GOES_OUT };
	const lands = gathers + clamp(far / speed, ...WAY);
	return { leaves: gathers, lands, ends: lands + lasts };
}
