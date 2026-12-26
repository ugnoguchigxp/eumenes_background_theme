/** All that can be wrong with a work: each has a kind and the names it is about, so that others can say it in words of their own. */

type Part =
	"body" | "hands" | "eyes" | "face" | "thing" | "picture" | "lighting";
type Missing =
	| "stage"
	| "mark"
	| "place"
	| "prop"
	| "spell"
	| "person"
	| "thing"
	| "person or thing"
	| "mark or thing"
	| "mark, thing or person"
	| "seat"
	| "stream"
	| "shot"
	| "value"
	| "sound"
	| "voice"
	| "part of the work";

/** Told to whoever writes: a program as a rule. */
const sentences = {
	form: (where: string, what: string) => `${where}: ${what}`,
	fixed: (what: string) =>
		`${what} cannot be changed: put in another, or move or remove it`,
	into: (what: string, where: string) =>
		`${what} cannot go into ${where}: a beat goes into a scene, an event into a beat or a scene`,
	twice: (name: string) => `two are called ${name}`,
	likeAMark: (name: string) =>
		`a mark or something else of the stage is called ${name} too`,
	person: (who: string, what: string) => `the person of ${who}: ${what}`,
	word: (what: string, name: string, given: string) =>
		`${name} of ${what} cannot be ${given}`,
	range: (
		what: string,
		name: string,
		given: string,
		least: string,
		most: string,
	) => `${name} of ${what} goes from ${least} to ${most}, not ${given}`,
	tooLong: (what: string, name: string, longest: string) =>
		`${name} of ${what} is a text of no more than ${longest} signs`,
	whole: (what: string, name: string, given: string) =>
		`${name} of ${what} is a whole number, not ${given}`,
	version: (
		what: "stage" | "prop" | "spell" | "people",
		name: string,
		had: string,
		here: string,
	) =>
		`the work was made with version ${had} of ${what === "people" ? "the people" : `the ${what} ${name}`}, and here is version ${here}: it may look and go otherwise`,
	missing: (what: Missing, name: string) => `no such ${what}: ${name}`,
	away: (name: string) => `${name} is not in this scene`,
	nothingBefore: () =>
		'nothing comes before the first scene: it begins with "at"',
	elsewhere: () =>
		'the scene before it is on another stage: it begins with "at"',
	unwritten: () => "the words are not written yet",
	busy: (part: Part, name: string, with_: string) =>
		`${{ picture: "the picture", lighting: "the lighting", thing: name, body: `the body of ${name}`, hands: `the body of ${name}`, eyes: `the eyes of ${name}`, face: `the face of ${name}` }[part]} is busy with ${with_} at once`,
	cannot: (what: string, deed: string) => `${what} cannot be had to ${deed}`,
	notAlive: (what: string) =>
		`${what} is nothing alive: only what lives does something by itself`,
	alive: (what: string) =>
		`${what} is alive: what it does is an "act", and nobody has it in their hands`,
	actSays: (how: string, what: "at" | "to" | "") =>
		what
			? `to ${how}, it has to be said in "${what}" ${what === "to" ? "which mark it goes to" : "whom or what it is done to"}`
			: `"asks" says who has asked for what it strikes the ground for, and "sign" how much is seen of that: only "tap" has these`,
	noFood: (who: string) =>
		`${who} has nothing in their hands that can be eaten, as a carrot, an apple or bread`,
	inItsWay: (who: string, what: string, to: string) =>
		`${who} stands in the way of ${what} to ${to}: have them walk off in a beat before, or in the same`,
	byItself: (what: string) =>
		`nobody opens ${what} with their hands: it comes open without "who"`,
	held: (who: string, what: string) => `${who} is holding ${what}`,
	notHeld: (who: string, what: string) => `${who} is not holding ${what}`,
	worn: (who: string, what: string) => `${who} has ${what} on`,
	notWorn: (who: string, what: string) => `${who} does not have ${what} on`,
	nobodyWears: (what: string) => `nobody has ${what} on`,
	kept: (who: string, what: string) =>
		`${who} has ${what} in a pocket: it has to be used to "take-out" first`,
	notKept: (who: string, what: string) =>
		`${who} does not have ${what} in a pocket: it begins with them, and is "kept", or is "put-away" before`,
	noPocket: (what: string) => `${what} does not go into a pocket`,
	cannotWear: (what: string) =>
		`${what} is nothing that one has on: it begins at a mark`,
	lies: (who: string) =>
		`${who} lies on the ground: for that they have to "stand" up first`,
	sits: (who: string, on: string) =>
		`${who} sits on ${on}: for that they have to "stand" up first`,
	notWalking: (who: string, other: string) =>
		`${who} can only walk beside ${other} if ${other} walks somewhere in the same beat, and not beside anybody`,
	farBeside: (who: string, other: string, own: string, there: string) =>
		`${who} can only walk beside ${other} from a mark next to theirs to a mark next to where they go: ${own} is not next to ${there}`,
	walksOff: (who: string, to: string) =>
		`${who} would strike where ${to} no longer is, who walks away in the same beat`,
	noRoomBeside: (who: string) =>
		`the ways of this stage are too narrow for ${who} to walk beside anybody`,
	stands: (who: string) => `${who} stands already`,
	toppled: (what: string) => `${what} has gone over, and lies there`,
	noLap: (how: string) =>
		`"${how}" is only for whoever sits on a chair or on an edge: they have to "sit" down first`,
	notAtWheel: (who: string, what: string) =>
		`${who} drives only on something with a wheel that they sit on: they have to "sit" down on ${what} first`,
	noSeat: (what: string) => `nobody can sit on ${what} as it is there`,
	noRoom: (who: string, at: string) =>
		`there is no room behind ${who} at ${at} to fall flat or stagger back`,
	noRoomAhead: (who: string, at: string) =>
		`there is no room before ${who} at ${at} to fall on their face`,
	isGiant: (who: string) =>
		`${who} is several times as large as others: they cannot pick up, put down, open or hand over things, sit, or do something with another; what they are to have, they hold from the beginning`,
	fallsOn: (who: string, other: string) =>
		`${who} would fall on ${other}, which is right there`,
	staggersInto: (who: string, other: string) =>
		`${who} would stagger into ${other}, who is right behind them`,
	staggersAcross: (who: string, other: string) =>
		`${who} staggers back across the way that ${other} goes in the same beat`,
	liesAt: (who: string, at: string) =>
		`${who} lies flat on the ground at ${at}, where nobody can stand now`,
	liesAcross: (who: string, other: string) =>
		`${who} lies flat on the ground across the way that ${other} goes`,
	atWhat: (how: string) => `to ${how}, "to" has to say at whom or at what`,
	oneself: (deed: "look" | "give" | "show" | "cast" | "gesture" | "together") =>
		({
			gesture:
				'nobody does it to themselves: without "to" it is done as they stand',
			look: "nobody looks at themselves",
			cast: 'nobody casts a spell at themselves, or at what they have: without "who" it comes down on that by itself',
			give: "nobody gives a thing to themselves",
			together: 'nobody does it with themselves: "with" is another person',
			show: "nobody shows a thing to themselves",
		})[deed],
	castThrough: (who: string, at: string, caster: string) =>
		`${who} at ${at} stands between ${caster} and what the spell is cast at: it would go through them`,
	castAtNothing: () =>
		'a spell that nobody casts comes down on something: "on"',
	changesNobody: (spell: string) =>
		`${spell} makes nothing else of anybody: without "into" it can be cast`,
	changesWhom: (spell: string) =>
		`${spell} makes a thing of a person who is in the scene: "on" has to be one`,
	hereAlready: (what: string) =>
		`${what} is in this scene already: nobody can become it`,
	onWhat: (how: string, what: "person" | "thing" | "") =>
		what
			? `to ${how} with it, "on" has to be a ${what}`
			: `to ${how}, nothing is said in "on"`,
	shotSays: () =>
		'a shot names one of the stage\'s in "shot", or says in "how" how it is taken, and only then of whom in "on"',
	filmSays: () =>
		'in a scene that is seen "as-film" a shot says in "on" of whom or what it is, or names one of the stage\'s in "shot" and nothing else',
	onlyInFilm: () =>
		'"faces", "with", "size", "from", "height" and "pull-out" are only for a scene that is seen "as-film"',
	cameraOn: (how: string) => `for the shot "${how}", "on" says of whom it is`,
	lightOn: (how: string) => `to light "${how}", nothing is said in "on"`,
	shutIn: (what: string, in_: string) =>
		`${what} is shut in ${in_}, which has to be opened first`,
	openAlready: (what: string) =>
		`${what} is open already, and stays where it is`,
	floating: (what: string, at: string) =>
		`${what} floats at ${at}: it can only be opened, cut, struck, filled or wiped where it lies on something`,
	cannotHold: (what: string, inner: string) =>
		`${inner} cannot be in ${what}: one thing can be in one that can be opened, is in the scene and is itself in none`,
	builtIn: (prop: string) =>
		`${prop} is built into stages: no work can bring one of its own`,
	state: (what: string, state: string) => `${what} cannot be ${state}`,
	already: (what: string, state: string) => `${what} is ${state} already`,
	isNot: (what: string, state: string) =>
		`${what} is not ${state}: that has to come first`,
	noWater: (what: string) =>
		`there is no water there for ${what}: "on" has to be a tap that is on or a tub that is full, within reach, and may be left out only at a mark with water before it, as on a river's edge`,
	onWater: (who: string, at: string) =>
		`${who} is at ${at}, where there is water before them and nothing to wipe`,
	handsFull: (who: string, what: string) =>
		`${who} has both hands on ${what}, and none is free`,
	farFrom: (who: string, at: string, place: string) =>
		`${who} is at ${at}, from which nobody gets to ${place}`,
	tooLarge: (inner: string, what: string, size: string, room: string) =>
		`${inner} does not fit into ${what}: it takes ${size} metres, wide, high and deep, and there is room for ${room}`,
	overhangs: (inner: string, what: string, size: string, room: string) =>
		`${inner} is too large to lie on ${what}: it takes ${size} metres, wide and deep, and there is room for ${room}`,
	outOfReach: (who: string, at: string, to: string, there: string) =>
		`${who} at ${at} cannot reach ${to} at ${there}`,
	played: (scene: string, beat: string) =>
		`all up to ${beat ? `the beat ${beat} of ` : "how it begins in "}the scene ${scene} has been played, and stays as it is: only what comes after that can be changed`,
	noWay: (from: string, to: string) => `there is no way from ${from} to ${to}`,
	onGap: (who: string, what: string) =>
		`${who} is on what ${what} opens: there may be nobody and nothing as it goes up`,
	overGap: (who: string, what: string) =>
		`${who} would go over what ${what} has open then: it has to be shut before, in a beat of its own`,
	tooHigh: (what: string, high: string, room: string) =>
		`${what} stands ${high} metres out of the water, and the bridge there leaves room for ${room}`,
	afoul: (one: string, other: string) =>
		`${one} and ${other} are in each other's way on the water: let them drift in two beats, or have one of them in another scene`,
	notThere: (what: string, at: string, not: string) =>
		`${what} is at ${at}, not at ${not}`,
	apart: (who: string, at: string, what: string, there: string) =>
		`${who} is at ${at}, and ${what} at ${there}`,
	noPlace: (who: string, at: string) => `${who} cannot be at ${at}`,
	standsOn: (what: string, at: string) =>
		`${what} is nothing that stands on a table or in water: it cannot be at ${at}`,
	inTheWay: (who: string, at: string, walker: string) =>
		`${who} stands at ${at}, which ${walker} has to walk past`,
	leads: (who: string, what: string, other: string) =>
		`${who} stands where ${what} does, and goes along in it: it is ${other} who can walk beside them`,
	rides: (who: string, what: string) =>
		`${who} goes along in ${what} only standing, in a scene that has this one beat, and in which nobody walks but who comes along beside them`,
	towards: (one: string, other: string) =>
		`${one} and ${other} walk towards each other on one way`,
	round: (...who: string[]) =>
		`${who.join(", ")} change places all round in one beat, and there is no room to go by each other: somebody has to go first, to where nobody is`,
	crowded: (one: string, other: string, at: string) =>
		`${one} and ${other} are both at ${at}, which has room for one`,
};
type Sentences = typeof sentences;
export type Kind = keyof Sentences;

export type Said = {
	kind: Kind;
	names: string[];
	/** The two together, in a sentence. */
	why: string;
	/** What would do instead. */
	may?: string[];
};
export function said<K extends Kind>(
	kind: K,
	names: Parameters<Sentences[K]>,
	may?: readonly string[],
): Said {
	const sentence = sentences[kind] as (...names: string[]) => string;
	return {
		kind,
		names,
		why: sentence(...names),
		...(may && { may: [...may] }),
	};
}
