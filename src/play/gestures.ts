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
	/** Only whoever sits on something with their feet down does it; or, if it is not so, only whoever stands. */
	seated?: boolean;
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
	refuse: {
		means: "both hands and the head say no: not me, not that",
		hands: 1,
		long: 2.8,
	},
	"thumbs-up": { means: "well done, or all is well", hands: 1, long: 2.6 },
	"thumbs-down": { means: "no good", hands: 1, long: 2.6 },
	"fist-pump": { means: "a fist drawn in: done it!", hands: 1, long: 2.6 },
	clench: {
		means: "a fist that shakes, with anger or regret held back",
		hands: 1,
		long: 3.2,
		held: true,
	},
	stamp: {
		means: "both feet stamp, in a temper; only of whoever stands",
		hands: 2,
		long: 3.2,
		seated: false,
	},
	despair: {
		means: "the head in both hands: all is lost",
		hands: 2,
		long: 3.6,
		held: true,
	},
	shy: {
		means: "bashful: the mouth behind both hands, turned aside",
		hands: 2,
		long: 3.6,
		held: true,
	},
	pose: {
		means: "to look smart: a hand through the hair, the other at the hip",
		hands: 1,
		long: 4.2,
		held: true,
	},
	cheek: {
		means: "a hand at the cheek: charmed, or at a loss",
		hands: 1,
		long: 3.2,
		held: true,
	},
	whisper: {
		means: "a hand beside the mouth, for a secret",
		hands: 1,
		long: 3.2,
		held: true,
	},
	"call-out": {
		means: "hands round the mouth, to call somebody far off",
		hands: 1,
		long: 3.2,
		held: true,
	},
	brood: {
		means:
			"as Rodin's Thinker: bent over, an elbow on a knee and the chin on that hand; only of whoever sits on a chair or an edge",
		hands: 1,
		long: 4,
		held: true,
		seated: true,
	},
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
