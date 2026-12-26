/**
 * The form of a work: who and what there is, and scene after scene, who does what to what. No places in numbers, no
 * seconds, no code: those are for whoever plays it to find. A program that writes is given a schema made of the same
 * form (./edit.ts).
 */
import { z } from "zod";
import type { GaitName, HorseHow } from "../algorithms/horse/motion";
import { gestures } from "./gestures";
import { heardWith } from "./heard";
import { pairings } from "./pairs";

/** What people, things, places, scenes and events are called by. */
export const name = z
	.string()
	.regex(/^[a-z][a-zA-Z0-9-]{0,39}$/, "a name: a small letter, then letters");
/** Empty until somebody has written something. */
const text = z.string().max(120);
/** What people read of a work, a scene, a person or a thing. */
const shown = z.string().max(60);

/** Whether no more than so many things lie in each other. */
const shallow = (it: unknown, levels: number): boolean =>
	typeof it !== "object" ||
	it === null ||
	(levels > 0 && Object.values(it).every((one) => shallow(one, levels - 1)));

/** How a picture is taken that is none of the stage's own shots as it stands (./camera.ts). */
export const cameras = [
	"follow",
	"over-shoulder",
	"face",
	"push-in",
	// (From near the ground: a hoof that strikes it, or somebody as a child sees them.)
	"low",
	// (Slowly round them.)
	"round",
	// (Slowly further off.)
	"pull-out",
] as const;
export type CameraHow = (typeof cameras)[number];
/** What a picture is of that is seen from where they are, and not from the stage's shots (./film.ts): how much of whoever it is of, */
export const sizes = ["close", "chest", "knees", "whole", "far"] as const;
/** from which side of them, by where they look or whom they are seen with, */
export const angles = ["front", "side", "back"] as const;
/** and from how high. */
export const heights = ["low", "eye", "high"] as const;
/** What a face says. */
export const moods = [
	"calm",
	"glad",
	"laughing",
	"surprised",
	"angry",
	"troubled",
	"sad",
	// (What they feared is over.)
	"relieved",
	// (One corner of the mouth alone: at others, or at how things are.)
	"smirk",
	// (Angry, and their eyes burn.)
	"blazing",
	// (Caught by love: their face softens while the one they watch shines.)
	"smitten",
] as const;
/** Stage lighting presets: `off` restores natural light, `auto` returns to automatic lighting. */
export const lights = [
	"spotlight",
	"shock",
	"gloom",
	"radiant",
	"off",
	"auto",
] as const;
export type LightHow = (typeof lights)[number];
/** What it is like out of doors. In snow it is winter: nothing is in leaf or in flower. */
export const weathers = ["clear", "cloudy", "rain", "snow", "fog"] as const;
/** What may be done with a thing; what each is good for, it says itself (./registered.ts). */
export const uses = [
	"drink",
	"call",
	"show",
	"cut",
	"swing",
	"pour",
	"turn-on",
	"turn-off",
	"open",
	"close",
	"put-on",
	"take-off",
	"lower",
	"lift",
	"eat",
	"wipe",
	"stir",
	"wash",
	"aim",
	"guard",
	"write",
	"mend",
	"ready",
	"slash",
	"parry",
	"drive",
	"take-out",
	"put-away",
	"bend",
	"string",
	"shoot",
	"toast",
	"dig",
] as const;
/** What there is to be seen of things that changes: each has one pair of these, or none. */
export const states = [
	"empty",
	"full",
	"off",
	"on",
	"closed",
	"open",
	"lowered",
	"raised",
	"strung",
	"unstrung",
	// (Of what is small, and with somebody as a scene begins: in their pocket, and not in their hand.)
	"kept",
] as const;
/** What something alive does that is no person (./creatures.ts): it goes, or does something where it stands. */
export const acts = [
	"walk",
	"trot",
	"canter",
	"tap",
	"paw",
	"nod",
	"shake",
	"look",
	"eat",
	"nuzzle",
	"graze",
	"shy",
	"nip",
	"strain",
	"droop",
	"neigh",
	"snort",
	"rear",
] as const satisfies readonly (GaitName | HorseHow)[];
/** How much is seen of what whoever asks does unawares: hardly anything, if it is not said; plainly; or they bend low, and stay so until it is over. */
export const signs = ["slight", "plain", "stoop"] as const;
const paces = ["slow", "usual", "fast"] as const;
const usual = "usual if it is not said";
const pace = z.enum(paces).optional().describe(usual);
const heard = heardWith(name);
const deed = heard.event;
const line = { ...deed, ...heard.line };
/** What is asked of whoever makes a prop or a spell, where one can be had in more ways than one; the rest is as usual. A text is what one reads on it: how long that may be, each says itself (./check.ts). */
const TEXT = 2000;
const valuesUpTo = (most: number) =>
	z
		.record(name, z.union([z.number(), z.string().max(TEXT)]))
		.refine(
			(it) => Object.keys(it).length <= most,
			"too much is asked of one thing",
		)
		.optional();
const values = valuesUpTo(24);
/** The twenty things that can happen, each under an `id` of the form given. */
const eventWith = <I extends z.ZodType>(id: I) =>
	z.discriminatedUnion("do", [
		z.strictObject({ id, ...line, do: z.literal("narrate"), text }),
		z.strictObject({ id, ...line, do: z.literal("say"), who: name, text }),
		z.strictObject({
			id,
			...deed,
			do: z.literal("walk"),
			who: name,
			to: name,
			pace: z
				.enum([...paces, "run", "crouch"])
				.optional()
				.describe(usual),
			/** At the side of another who walks in the same beat, and as fast. */
			beside: name.optional(),
		}),
		z.strictObject({ id, ...deed, do: z.literal("look"), who: name, at: name }),
		z.strictObject({
			id,
			...deed,
			do: z.literal("pickUp"),
			who: name,
			what: name,
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("putDown"),
			who: name,
			what: name,
			/** Right before them, if it is not said. */
			at: name.optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("give"),
			who: name,
			what: name,
			to: name,
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("open"),
			who: name,
			what: name,
		}),
		z.strictObject({
			id,
			...deed,
			/** It opens by itself; just before the hands of `who` are on it, if anybody was about to open it. */
			do: z.literal("comeOpen"),
			what: name,
			who: name.optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("use"),
			who: name,
			what: name,
			how: z.enum(uses),
			/** Whom it is shown to, or what it is done to. */
			on: name.optional(),
		}),
		z.strictObject({
			id,
			...deed,
			/** A spell. With nobody to cast it, it comes down by itself. */
			do: z.literal("cast"),
			who: name.optional(),
			how: name,
			/** Whom it is cast at, or what; at nothing, it is held up and goes out. */
			on: name.optional(),
			/** The thing that they are from then on: it lies where they stood, and they are gone. */
			into: name.optional(),
			values,
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("feel"),
			who: name,
			mood: z.enum(moods),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("startle"),
			who: name,
			/**
			 * They start back, or no more than flinch; or whoever is hit reels, their face knocked aside; or their legs give way, or they slip: they sit on the ground, and get up again by themselves. Or
			 * they fall flat on their back, or on their face, and lie there until they are to stand, or the scene is over.
			 * Whoever sits slides off that (`down`), or goes over backwards with it (`flat`). As the ground shakes they may
			 * keep their feet: they totter where they stand, or stagger two steps back, hold out there and come back. And they
			 * fall asleep: they lie down for it by themselves, and lie there until they are to stand.
			 */
			how: z.enum([
				"back",
				"flinch",
				"reel",
				"down",
				"flat",
				"slip",
				"prone",
				"asleep",
				"totter",
				"stagger",
			]),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("sit"),
			who: name,
			on: name,
		}),
		z.strictObject({ id, ...deed, do: z.literal("stand"), who: name }),
		z.strictObject({
			id,
			...deed,
			do: z.literal("gesture"),
			who: name,
			how: z.enum(gestures),
			/** Whom it is done to, or at what: they turn there. */
			to: name.optional(),
			/** How often they knock, for `rap` alone: without it they go on for as long as somebody is heard. */
			times: z.int().min(1).max(20).optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("together"),
			who: name,
			with: name,
			how: z.enum(pairings),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("drift"),
			what: name,
			along: name,
			pace,
		}),
		z.strictObject({
			id,
			...deed,
			/** Something alive that is no person does it by itself: a horse. */
			do: z.literal("act"),
			what: name,
			how: z.enum(acts),
			/** Whom or what it looks at, eats out of whose hand, or snaps at. */
			at: name.optional(),
			/** The mark that it goes to. */
			to: name.optional(),
			pace,
			/** How often it strikes the ground, nods or shakes its head. */
			times: z.int().min(1).max(40).optional(),
			/** Who has asked it: they bend to its foot as it begins, and lift their head as it has struck for the last time. */
			asks: name.optional(),
			sign: z.enum(signs).optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("shot"),
			/** One of the stage's. With `how` it says no more than from which side it is taken, and may be left out. */
			shot: name.optional(),
			/** It goes with whoever walks, looks over the shoulder of whom they speak to, sees nothing but their face, or comes slowly nearer. */
			how: z.enum(cameras).optional(),
			/** Whom it is taken of; in a scene that is seen `as-film`, a thing too. */
			on: name.optional(),
			/** Only in such a scene: who or what is to be in it as well, how much of them is seen, from which side and how high. */
			with: name.optional(),
			size: z.enum(sizes).optional(),
			from: z.enum(angles).optional(),
			height: z.enum(heights).optional(),
			/** It trembles for a moment: when a spell lands in its beat, or else as it is cut to, as a giant treads. */
			shakes: z.literal(true).optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("light"),
			how: z.enum(lights),
			/** Whom or what to light; omitted for the whole stage, and never used with `off` or `auto`. */
			on: name.optional(),
		}),
		z.strictObject({
			id,
			...deed,
			do: z.literal("wait"),
			long: z.enum(["short", "usual", "long"]),
		}),
	]);

/** All parts of a work, each called by an `id` of the form given: what is only being put in may leave it out. */
export function partsWith<I extends z.ZodType>(id: I) {
	const event = eventWith(id);
	/** What begins together. The next one waits until all of it is over. */
	const beat = z.strictObject({ id, events: z.array(event).min(1).max(12) });
	return {
		event,
		beat,
		scene: z.strictObject({
			id,
			title: shown,
			stage: name,
			time: z.enum(["morning", "day", "evening", "night"]),
			/** If it is not said it is as in the scene before for one that goes on from that, and else clear. */
			weather: z.enum(weathers).optional(),
			/** All as the scene before it leaves them, or each who is in it at a mark, in a thing that can be opened, or on whoever wears it. */
			begins: z.union([
				z.literal("as-left"),
				z.strictObject({
					at: z.record(name, name),
					/** What is not as it is to begin with: a cup that is full. */
					are: z.record(name, z.enum(states)).optional(),
					/** Only in a scene that is seen `as-film`: to whom or what each is turned; anybody else to who is nearest. */
					faces: z.record(name, name).optional(),
				}),
			]),
			beats: z.array(beat).max(80),
			/**
			 * What its beats leave open is made up (./by-rule.ts): where it is seen from, and whom those look at who listen.
			 * Without it, it is seen in one shot until another is written, and nobody does what is not written. `as-film`: that is made
			 * up too, but all are turned to those they have to do with, and it is seen from beside them (./film.ts).
			 */
			seen: z.enum(["by-rule", "as-film"]).optional(),
			...heard.scene,
		}),
		person: z.strictObject({
			id,
			name: shown,
			/** What is asked of whoever makes the people; they know what may be asked. */
			person: z
				.record(z.string(), z.unknown())
				.refine(
					(it) => shallow(it, 4) && JSON.stringify(it).length <= 4000,
					"too much is asked of one person",
				),
			...heard.person,
		}),
		thing: z.strictObject({
			id,
			name: shown,
			prop: name,
			values,
		}),
	};
}

const parts = partsWith(name);
const version = z.int().min(1);
export const form = z.strictObject({
	format: z.literal(2),
	title: shown,
	/** What the work leaves open is drawn from this: with another, other trees grow on the same stage. */
	seed: z.int().min(0),
	cast: z.array(parts.person).max(12),
	props: z.array(parts.thing).max(40),
	/** Stages of its own, by the names that its scenes have for them: each `like` a registered one that takes values. */
	stages: z
		.record(
			name,
			z.strictObject({
				name: shown.optional(),
				like: name,
				values: valuesUpTo(60),
			}),
		)
		.refine((it) => Object.keys(it).length <= 20, "too many stages")
		.optional(),
	scenes: z.array(parts.scene).max(20),
	...heard.work,
	/** The versions of all registered that it uses (./versions.ts), which nobody writes by hand; without, they are not known. */
	madeWith: z
		.strictObject({
			stages: z.record(name, version),
			props: z.record(name, version),
			spells: z.record(name, version).optional(),
			people: version.optional(),
		})
		.optional(),
});

export type Work = z.infer<typeof form>;
export type SceneScript = Work["scenes"][number];
export type Beat = SceneScript["beats"][number];
export type Event = Beat["events"][number];
/** How somebody lies who has fallen: on their back, or on their face; or who has lain down to sleep. */
export type Lies = "flat" | "prone" | "asleep";
type Falls = Extract<Event, { do: "startle" }>["how"];
export const isDown = (how: Falls): how is Lies =>
	how === "flat" || how === "prone" || how === "asleep";
/** Whether they stay on their feet: then they need no hand for the ground, and what they hold stays with them. */
export const staysUp = (how: Falls) => isStart(how) || isRocked(how);
/** What startles them for a moment where they are, sitting or standing. */
export type Starts = "back" | "flinch" | "reel";
export const isStart = (how: Falls): how is Starts =>
	how === "back" || how === "flinch" || how === "reel";
const isRocked = (how: Falls) => how === "totter" || how === "stagger";
export type Time = SceneScript["time"];
export type Weather = (typeof weathers)[number];
/** What the light on a stage goes by. */
export type Hour = { time: Time; weather: Weather };
export type Mood = (typeof moods)[number];
export type Act = (typeof acts)[number];
export type Sign = (typeof signs)[number];
export type Use = (typeof uses)[number];
export type State = (typeof states)[number];

/** A work in which there is nothing yet. */
export const emptyWork = (title = ""): Work => ({
	format: 2,
	title,
	seed: 1,
	cast: [],
	props: [],
	scenes: [],
});
