/**
 * What a scene is drawn with: the player says what there is to see (../play), and these draw it. Nothing here
 * remembers the picture before: each is told all that it needs for this one. Metres; y is up; people and things stand
 * and lie by the stage's own x and z.
 */
import type { Group, Matrix4, Object3D, Vector3, WebGLRenderer } from "three";
import type { Shine } from "../parts/shine";
import type { StageCue } from "../parts/stage-light";
import type {
	Body,
	BowNow,
	Hour,
	LifeNow,
	Lying,
	PersonNow,
	Use,
	Worn,
} from "../play";

type V = readonly [number, number, number];
/** Where a picture is seen from: `fov` is in degrees from its bottom to its top. */
export type Seen = { eye: V; to: V; fov: number };

/**
 * So much of somebody or something as keeps light from what is near it: all within `round` metres of the line from one
 * place to another. `high`: from so many metres above the ground on nothing is seen of that; it goes by `round` if not
 * said.
 */
export type Bulk = { from: V; to: V; round: number; high?: number };
/**
 * The middle of a head, and how far it goes round it: a shadow of the stage's lies on all of a face or on none of it.
 * `skin`: how bright its skin is as a screen shows it, 0 to 1. What is dark gets more light where there is little.
 */
export type Head = { at: V; round: number; skin: number };
/** Somebody or something on a stage, as its light has to know them; the places are the stage's. */
export type Standing = {
	object: Object3D;
	bulks: readonly Bulk[];
	head?: Head;
};

/**
 * Ground, water, plants, sky, and the light on all of it. Part of it is drawn once and kept on the graphics card: when
 * the renderer loses its context, the stage is lost with it, and another has to be made.
 */
export type StageDrawn = {
	/** The player puts the people and the things in here; how they are lit, and throw their shadows, the stage sees to. */
	actors: Group;
	/** And in here what one sees through, and what gives light itself, as flames: it is drawn as it is, after all of them. */
	air: Group;
	/** How high the ground is that one stands on, under water too. */
	groundAt(x: number, z: number): number;
	/** How high the water stands where something floats. */
	waterAt(x: number, z: number): number;
	/** How high the ground is under the water, if that is not what one stands on there: a bridge is over it. */
	bedAt?(x: number, z: number): number;
	/**
	 * Makes what its shots show. Reports one completed step for the assets, then one for each warmed shot. `hours`: one of
	 * each weather that it is going to be seen in; what only some weather has, as snow that lies, is made by then too.
	 */
	prepare(
		progress?: (done: number) => void,
		hours?: readonly Hour[],
	): Promise<void>;
	/** The picture's size on the page, and how many of its pixels go to one of the page's. */
	resize(width: number, height: number, pixels: number): void;
	/**
	 * Draws the whole picture, actors and all. What moves by itself (water, leaves) hangs on `second` alone, and the
	 * light on the `hour` and its weather: one stage does for all the scenes that are played on it. `standing`: all that is to be seen of
	 * `actors`; what is not said of anybody is not seen of their shade. `turned`: how far each of what is built into it is
	 * in its second state, as a switch of its light is. `shines`: what light there is besides for a moment.
	 */
	draw(
		from: Seen,
		second: number,
		hour: Hour,
		standing?: readonly Standing[],
		turned?: ReadonlyMap<string, number>,
		shines?: readonly Shine[],
		cue?: StageCue,
	): void;
	/** There if its ground keeps the prints of those who go over it, as snow does. */
	treads?: {
		/** Whether it does in an hour's weather. */
		keeps(hour: Hour): boolean;
		/** Told before each picture: all the steps of the scene, the first first, how many of them have come down by then, and the hour. */
		set(steps: readonly Tread[], landed: number, hour: Hour): void;
	};
	dispose(): void;
};
/** A foot that comes down: when, where its middle is, which way its toes point (0: to +z, and on to +x), and whether it is the left one. */
export type Tread = {
	second: number;
	at: readonly [x: number, z: number];
	turn: number;
	left: boolean;
};
export type MakeStage = (
	renderer: WebGLRenderer,
	/** What the stage leaves open is drawn from it: another seed, other trees. */
	asked: {
		seed: number;
		/** What is asked of a stage that takes values, and what the work calls it: nothing, for one that is as it is registered. */
		values?: Readonly<Record<string, number | string>>;
		name?: string;
	},
) => StageDrawn;

/**
 * A hand on a thing: where the palm lies, and which way the thing is from it; both from the thing's middle and as it is
 * turned. `about`: how thick it is there, if the fingers close round it. `along`: which way the fingers point from the
 * wrist, if there is but one.
 */
export type Grip = { palm: V; into: V; about?: number; along?: V };
export type Grips = {
	/** The left hand's is on the side of +x: that is the left of whoever is turned as the thing is. */
	left: Grip;
	right: Grip;
	/** How far the thing stands out from its middle toward whoever holds it, if not as far as its grips are from there. */
	thick?: number;
	/** How far they have the far edge of it up as they carry it, to look at it, in radians. */
	tilt?: number;
};
/**
 * How somebody has a thing in their hands. What takes one hand has a grip for that alone, which says how the fingers point:
 * the thing is turned as the hand is. `hangs`: it is carried at the end of a hanging arm, and not before one, or `low`, its
 * end down to the ground. `over`: the hand has it from above, by a handle over it, and it hangs under that.
 */
export type Hold = Omit<Grips, "left" | "right"> & {
	left?: Grip;
	right?: Grip;
	hangs?: true | "low";
	over?: true;
};
/** The hand that works a thing where it stands; `tips`: it is the tips of its fingers that are there, and not the palm. */
export type Working = Grip & { along: V; tips?: true };
/**
 * The place on a thing that something is done with, from its middle; it may be any so far from there, if that is `round`.
 * `leans`: how many degrees its far end is down as it strikes. `bites`: where one bites it off, one place after the other.
 */
export type Used = {
	at: V;
	round?: number;
	leans?: number;
	bites?: readonly V[];
};
export type PropDrawn = {
	/** Its middle is where the object is; the player sets the object's matrix, `matrixAutoUpdate` being off. */
	object: Object3D;
	/** Over when all of it is there, if it has to be fetched first. */
	ready?: Promise<void>;
	/** It has a foot of its own that has it up as high as a table has what lies there. */
	raised?: true;
	grips: Hold;
	/** What can be done with it. */
	uses?: Readonly<Partial<Record<Use, Used>>>;
	/**
	 * There if it can go over backwards with whoever sits on it: how far behind its middle its hind feet are, on which it
	 * goes, and by how many radians it has when it lies there.
	 */
	topples?: { feet: number; lies: number };
	/** How far its middle is above what it lies on, and above the water that it floats in. */
	lies: number;
	floats: number;
	/** There if it has two states: has it be so much in the second, 0 to 1. */
	turns?(much: number): void;
	/**
	 * There if it is ever charged (./charged.ts): has it be so much so, 0 to 1, as that looks at a second. `round`: what is
	 * in the air about it then, to be where the thing is; `gives`: the light of it, when all of it is there.
	 */
	charged?: {
		set(second: number, much: number): void;
		round: Object3D;
		gives: V;
	};
	/** There if it is alive: has it be as it is `now`; and where the middle of its head is then, from its own. */
	lives?: { set(now: LifeNow): void; head(): V };
	/** There if it runs by itself once it has come open: has it be as it is so many seconds after that, or before it if less than 0. */
	runs?(seconds: number): void;
	/**
	 * There if it throws sparks as it runs: `round` is what is in the air about it then, to be where the thing is, and
	 * `light` what that throws on what is near it after so many seconds, from its own middle.
	 */
	sparks?: { round: Object3D; light(seconds: number): Shine };
	/** There if people go along in it: has what moves of it be as it is when it has gone so many metres. What draws it breathes by the `second`. */
	rolls?(gone: number, left: number, second?: number): void;
	/**
	 * There if it is worked where it stands: where a hand is, the right one, that has it so far in its second state; or that
	 * `shuts` it again.
	 */
	works?(much: number, shuts?: boolean): Working;
	/**
	 * There if one steers by it who sits on it: has the wheel be so near to them, 0 to 1, and turned so many radians to the
	 * left; and says where each hand is that has hold of it then.
	 */
	steers?: {
		set(near: number, turned: number): void;
		grips(near: number, turned: number): { left: Grip; right: Grip };
	};
	/**
	 * There if it is a bow: has it be so far from strung, 0 to 1, and drawn as it is `now`. `string`: where its string is
	 * between the fingers that have drawn it so far; `limb`: where a hand has its upper half, to bend it, that is so far from
	 * strung.
	 */
	draws?: {
		set(slack: number, now?: BowNow): void;
		string(pulled: number): V;
		limb(slack: number): Grip;
	};
	/** There if something can be poured into it: how high its brim is over its middle, how high what is in it, and the colour of that. */
	fills?: { brim: number; top(much: number): number; colour: V };
	/** There if one pours from it: has something of that colour run from its mouth to a place, from its own middle; or nothing. */
	pours?(to?: V, colour?: V): void;
	/**
	 * There if one can have it on. Whoever has draws it themselves, of its own meshes shaped to them: of what goes over a
	 * face, each has an attribute `sheet` that says where a corner is on the flat cloth, in metres to the left from its
	 * middle, and from the fold on top of the head to the front, or behind it if that is less than 0; and `low` says how
	 * many metres below a chin its hem hangs before them. `alike`: it has no wrong side.
	 */
	wears?: { on: Worn; low?: number; alike?: true };
	/** There if something is written on it by hand: has so much of that be there, 0 to 1, as if it were just being written. */
	writes?(much: number): void;
	/** How large it is for the light round it, from its middle, when it stands open so far. */
	bulks(open: number): readonly Bulk[];
	/** There if it can be opened. */
	opens?: {
		/** Has it stand open so far: at 0 it is shut and looks whole, at 1 as open as it gets. `flat`: its lid goes on until it is, once the hands have left it. */
		set(much: number, flat?: boolean): void;
		/** Where the hands are that have opened it so far. */
		grips(much: number): Grips;
		/** Where the middle of what is in it lies, from its own; that is turned as it is itself. */
		inside: V;
		/** That is where its floor is, and what is in it lies on that. */
		floor?: true;
	};
	dispose(): void;
};

/** A thing as somebody has it on. */
export type Fitted = {
	/** Where its middle is and how it is turned as it comes there out of hands, or goes back into them. */
	at: Matrix4;
	/**
	 * There if it can be lifted off a face: where its hem is, so many metres to their left, when it has been lifted so far;
	 * and which way is out from them there.
	 */
	hem?(much: number, aside: number): { at: Vector3; out: Vector3 };
};
/** What another has to know of somebody to put their arms round them, who stands upright: all from the middle between their feet, on the ground. */
export type Stature = {
	/** How high their eyes and their shoulders are. */
	eyes: number;
	shoulders: number;
	/** How far before them their nose is. */
	face: number;
	/** The joint that they bend at. */
	hips: V;
	/** How far they go from the middle of their trunk each way, clothes and all: rings of it from below, each from straight ahead round by the left. */
	trunk: { middle: number; low: number; rings: readonly Float32Array[] };
};
/** What somebody has to know of what is round them. */
export type Around = {
	groundAt(x: number, z: number): number;
	/** The place to look at when they look at somebody, a thing or a mark. */
	seen(name: string): Vector3;
	prop(name: string): PropDrawn;
	/** Where the middle of a thing is that lies so, and how it is turned. */
	lying(name: string, lies: Lying): Matrix4;
	/** A thing on the stage as `who` has it on, who stands already. `bowed`: when they have bent to whoever dresses them. */
	worn(name: string, who: string, bowed?: boolean): Fitted;
	/** How far somebody reaches: metres from their shoulders to the middle of their palms. */
	reach(who: string): number;
	stature(who: string): Stature;
	/** The yaw of somebody who is there. */
	facing(who: string): number;
};
export type PersonDrawn = {
	object: Object3D;
	/** How they move, as built as they are: the timetable is made with it. */
	body: Body;
	/** Metres from the ground to their eyes when they stand. */
	eyes: number;
	/** Metres from their shoulders to the middle of their palms. */
	reach?: number;
	stature?: Stature;
	/**
	 * Has them stand, walk, lift and look as the scene has it at `second`. It may be called more than once for one
	 * picture: whatever they look at, their hands are where they were.
	 */
	stand(now: PersonNow, second: number, around: Around): void;
	/** Has all made that they will have on: what is not said any more is let go of. */
	fits?(things: readonly PropDrawn[]): void;
	/** Once they stand so: something that they have on, or are to get on, where it is on the stage. */
	fitted?(thing: PropDrawn, bowed?: boolean): Fitted;
	/** Once they stand so: where on the stage the middle of what they hold is, and how it is turned. */
	hands(into: Matrix4): Matrix4;
	/** And where on it what of them keeps light from the ground is, and their head. */
	bulks(): readonly Bulk[];
	head(): Head;
	dispose(): void;
};

export type Place = [x: number, y: number, z: number];
/** A spell that is cast. Whoever draws it counts its seconds from when it begins to gather. */
export type SpellDrawn = {
	/** All that is seen of it; what is `solid` of that is lit as other things are, and is among the actors. */
	object: Object3D;
	solid: Object3D;
	/** Has it be as it is at a second: nothing is seen of it before it begins and when it is over. */
	set(second: number): void;
	/** The light that it throws on what is round it. */
	light(second: number): Shine;
	dispose(): void;
};
/** What of `values` may be asked for besides is registered. */
export type MakeSpell = (
	asked: Readonly<Record<string, unknown>> & {
		/** Where it gathers, and where it lands; it is held up, if that is not said. */
		from: Place;
		to?: Place;
		/** Where what it makes of whoever it lands on lies. */
		into?: Place;
		/** Metres by which its times are reckoned, as the timetable has them. */
		far?: number | undefined;
		ground: (x: number, z: number) => number;
		/** The light of the sky there, as a screen shows it. */
		sky: Place;
		seed: number;
	},
) => SpellDrawn;
