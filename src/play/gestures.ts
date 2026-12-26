/** What people do with their hands, their head and their back alone, to be seen by others: what each says, and what it takes. */
import { BLOWS } from "./blows";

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
	/** It can be done on the way somewhere. */
	walks?: true;
};
const all = {
	bow: { means: "to greet, to thank or to beg pardon", hands: 0, long: 3 },
	wave: {
		means: "to greet from afar or to see off",
		hands: 1,
		long: 3,
		walks: true,
	},
	point: {
		means: "at whom or what is meant",
		hands: 1,
		long: 2.6,
		held: true,
		needs: true,
	},
	beckon: { means: "to call somebody nearer", hands: 1, long: 3, walks: true },
	clap: { means: "in praise or for joy", hands: 2, long: 3, walks: true },
	cheer: { means: "both arms go up, twice", hands: 2, long: 3.6 },
	pray: {
		means: "palms together: to a god or for the dead, before a meal, or to beg",
		hands: 2,
		long: 3.4,
		held: true,
	},
	think: {
		means: "a hand at the chin",
		hands: 1,
		long: 3.2,
		held: true,
		walks: true,
	},
	"shake-head": { means: "for a no", hands: 0, long: 2.2, walks: true },
	refuse: {
		means: "both hands and the head say no: not me, not that",
		hands: 1,
		long: 2.8,
		walks: true,
	},
	"thumbs-up": {
		means: "well done, or all is well",
		hands: 1,
		long: 2.6,
		walks: true,
	},
	"thumbs-down": { means: "no good", hands: 1, long: 2.6, walks: true },
	"fist-pump": {
		means: "a fist drawn in: done it!",
		hands: 1,
		long: 2.6,
		walks: true,
	},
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
		walks: true,
	},
	"call-out": {
		means: "hands round the mouth, to call somebody far off",
		hands: 1,
		long: 3.2,
		held: true,
		walks: true,
	},
	brood: {
		means:
			"as Rodin's Thinker: bent over, an elbow on a knee and the chin on that hand; only of whoever sits on a chair or an edge",
		hands: 1,
		long: 4,
		held: true,
		seated: true,
	},
	laugh: {
		means: "doubled up with laughter, holding their belly",
		hands: 1,
		long: 4,
		held: true,
	},
	weep: {
		means: "to weep, and wipe their eyes",
		hands: 1,
		long: 4.2,
		held: true,
		walks: true,
	},
	relief: {
		means: "a hand on the breast and a long breath out: thank goodness",
		hands: 1,
		long: 3.8,
	},
	myself: {
		means:
			"a palm on their own breast: I, it is me, leave it to me; or to say it from the heart",
		hands: 1,
		long: 3,
		held: true,
		walks: true,
	},
	"face-palm": {
		means:
			"a hand over the brow and eyes: not that again; when another has blundered, not when all is lost",
		hands: 1,
		long: 3.4,
		held: true,
	},
	listen: {
		means:
			"a hand behind the ear, which goes to the sound: what was that, who is there",
		hands: 1,
		long: 3.8,
		held: true,
	},
	shrug: {
		means: "both shoulders up and the palms open: who knows, not my doing",
		hands: 1,
		long: 2.6,
		walks: true,
	},
	count: {
		means: "to count on their fingers, one after the other",
		hands: 1,
		long: 3.6,
		held: true,
	},
	rap: {
		means:
			"knuckles on the table before them, again and again: to count aloud with, or to be heard; only of whoever sits at one",
		hands: 1,
		long: 3.6,
		held: true,
		seated: true,
	},
	"so-big": {
		means: "both hands go apart before them: as big as this",
		hands: 2,
		long: 3.4,
		held: true,
	},
	peer: {
		means:
			"a hand over the eyes as a peak, to look far off or all about for something",
		hands: 1,
		long: 3.6,
		held: true,
		walks: true,
	},
	hush: {
		means: "a finger at the lips: be quiet, tell nobody",
		hands: 1,
		long: 3,
		held: true,
		walks: true,
	},
	kneel: {
		means:
			"down on one knee, with both hands clasped if they are free: to beg, to swear, or to ask for a hand; they get up again",
		hands: 0,
		long: 5,
		held: true,
		seated: false,
	},
	search: {
		means: "to feel in one pocket after the other for what is not there",
		hands: 1,
		long: 5.4,
		held: true,
	},
	stretch: {
		means: "both arms high over the head, after sleep or long work",
		hands: 2,
		long: 5.4,
	},
	doze: {
		means: "to nod off, and wake with a start",
		hands: 0,
		long: 4.8,
		held: true,
	},
	"one-foot": {
		means: "to stand on one leg, the arms out; only of whoever stands",
		hands: 0,
		long: 4.2,
		held: true,
		seated: false,
	},
	"square-up": {
		means: "ready to fight with bare fists; only of whoever stands",
		hands: 2,
		long: 3.4,
		held: true,
		seated: false,
	},
	punch: {
		means:
			"a blow with the fist, at whoever is named; whoever is hit reels, staggers or falls in the same group",
		hands: 1,
		long: BLOWS.punch.long,
		seated: false,
	},
	kick: {
		means: "a kick straight ahead, as a blow is",
		hands: 0,
		long: BLOWS.kick.long,
		seated: false,
	},
	block: {
		means: "both arms before the face, against a blow in the same group",
		hands: 2,
		long: 1.9,
		seated: false,
	},
	dodge: {
		means: "to duck aside from a blow in the same group",
		hands: 0,
		long: 1.8,
		seated: false,
	},
} as const satisfies Record<string, Plan>;
export type Gesture = keyof typeof all;
export const gestures = Object.keys(all) as [Gesture, ...Gesture[]];
export const GESTURES: Readonly<Record<Gesture, Plan>> = all;

/** Seconds after the last word in which a hand comes down that was held up for as long as somebody was heard. */
const LOWERS = 0.9;
/** Seconds from when knuckles go for a table to the first knock, from one to the next, and after the last. */
export const KNOCKS = { first: 0.95, every: 0.52, after: 0.95 } as const;
/** When knuckles strike a table, of whoever raps on it for so many seconds. */
export const knocksIn = (long: number) =>
	Array.from(
		{
			length: Math.max(
				0,
				Math.floor(
					(long - KNOCKS.first - KNOCKS.after) / KNOCKS.every + 1 + 1e-6,
				),
			),
		},
		(_, k) => KNOCKS.first + k * KNOCKS.every,
	);
/** Seconds that one takes that begins `quiet` seconds before nobody is heard any more; or that is done so many times. */
export function lasting(how: Gesture, quiet: number, times?: number) {
	if (how === "rap" && times !== undefined)
		return KNOCKS.first + (times - 1) * KNOCKS.every + KNOCKS.after;
	const { long, held } = GESTURES[how];
	return held ? Math.max(long, quiet + LOWERS) : long;
}
