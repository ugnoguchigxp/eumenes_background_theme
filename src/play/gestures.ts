/** What people do with their hands, their head and their back alone, to be seen by others: what each says, and what it takes. */

type Plan = {
	/** What it says, in a few words: whoever writes a script chooses by it. */
	means: string;
	/** Hands that have to be free for it. */
	hands: 0 | 1 | 2;
	/** Seconds that it takes; and whether it is held for as long as somebody is heard. */
	long: number;
	held?: true;
	/** It is nothing without somebody or something that it is done to. */
	needs?: true;
};
const all = {
	bow: { means: "to greet, to thank or to beg pardon", hands: 0, long: 3 },
	wave: { means: "to greet from afar or to see off", hands: 1, long: 3 },
	point: {
		means: "at whom or what is meant",
		hands: 1,
		long: 2.6,
		held: true,
		needs: true,
	},
	beckon: { means: "to call somebody nearer", hands: 1, long: 3 },
	clap: { means: "in praise or for joy", hands: 2, long: 3 },
	cheer: { means: "both arms go up, twice", hands: 2, long: 3.6 },
	pray: {
		means: "palms together: to a god or for the dead, before a meal, or to beg",
		hands: 2,
		long: 3.4,
		held: true,
	},
	think: { means: "a hand at the chin", hands: 1, long: 3.2, held: true },
	"shake-head": { means: "for a no", hands: 0, long: 2.2 },
} as const satisfies Record<string, Plan>;
export type Gesture = keyof typeof all;
export const gestures = Object.keys(all) as [Gesture, ...Gesture[]];
export const GESTURES: Readonly<Record<Gesture, Plan>> = all;

/** Seconds after the last word in which a hand comes down that was held up for as long as somebody was heard. */
const LOWERS = 0.9;
/** Seconds that one takes that begins `quiet` seconds before nobody is heard any more. */
export function lasting(how: Gesture, quiet: number) {
	const { long, held } = GESTURES[how];
	return held ? Math.max(long, quiet + LOWERS) : long;
}
