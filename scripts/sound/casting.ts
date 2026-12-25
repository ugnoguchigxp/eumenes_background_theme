/**
 * Gives a voice to whoever speaks in a work and has none, so that a script alone is enough to have it said. Who has one
 * keeps it. The rules are those of docs/voices.md: one tells all tales and is nobody else, a person has one voice
 * through all of the work, and those who meet are told apart by it. How somebody is by nature is not in a script: whoever
 * wants a gruff king writes `voice` into it.
 */
import { form, type Work } from "../../src/play";
import { settled } from "../people/asked";
import { understood } from "../people/understood";
import theater from "./theater-voices.json" with { type: "json" };

/** Who tells, in every work. */
export const TELLS = "young-woman-calm";
/** How high each voice is, in Hz (measured, docs/voices.md). */
export const heights: Readonly<Record<string, number>> = {
	"young-man-bright": 140,
	"young-man-serious": 140,
	"man-calm": 110,
	"man-commanding": 200,
	"older-man-kind": 160,
	"older-man-sharp": 160,
	"man-rough": 210,
	"man-soft": 110,
	"young-woman-bright": 230,
	"young-woman-calm": 220,
	"woman-firm": 240,
	"older-woman-warm": 220,
	"woman-low": 180,
	"young-woman-dry": 280,
	"woman-lively": 290,
	"older-woman-sharp": 290,
	"boy-adventurous": 190,
	"boy-thoughtful": 140,
	"girl-bright": 410,
	"girl-gentle": 410,
};
/** Hz between two voices that nobody takes for one another. */
const APART = 20;
/** What is as bad as so many years too old or too young: to sound much like whoever is there, or just like somebody who is not, or who is. */
const [ALIKE, AGAIN, SAME] = [6, 25, 100];
/** From here on one is old, and sounds so. */
const OLD = 60;

/** For whom a voice is: "20〜30代" are those from 20 to 39. (Nobody on a stage is a child: those voices have to be asked for.) */
const speakers = theater.voices
	.filter(({ group }) => group !== "children")
	.map(({ id, group, age }) => {
		const [, from, to = from] = /(\d+)(?:〜(\d+))?代/.exec(age) ?? [];
		if (!from) throw new Error(`nobody knows how old ${id} is`);
		const old = Number(from) >= OLD;
		return {
			id,
			man: group === "men",
			from: old ? OLD : Number(from),
			to: old ? Infinity : Number(to) + 9,
		};
	});
type Speaker = (typeof speakers)[number];

const yearsOff = ({ from, to }: Speaker, age: number) =>
	Math.max(0, from - age, age - to);

type Person = Work["cast"][number];
export type Cast = {
	/** The work, with a voice for whoever speaks. */
	work: Work;
	/** Whose voices were chosen here; "" tells. */
	chosen: { id: string; name: string; voice: string }[];
};
export function cast(raw: Work): Cast {
	const work = form.parse(raw);
	const meets = new Map<string, Set<string>>();
	let told = false;
	for (const { id: scene, beats } of work.scenes)
		for (const event of beats.flatMap(({ events }) => events)) {
			told ||= event.do === "narrate";
			if (event.do !== "say") continue;
			const own = meets.get(event.who) ?? new Set();
			meets.set(event.who, own.add(scene));
		}
	const met = (a: string, b: string) =>
		[...meets.get(a)!].some((scene) => meets.get(b)!.has(scene));

	const speaking = work.cast
		.filter(({ id }) => meets.has(id))
		.map((it) => ({ ...it, ...settled(understood(it.person)) }));
	const names = new Map(
		speaking.flatMap(({ id, voice }) => (voice ? [[id, voice.name]] : [])),
	);
	const chosen: Cast["chosen"] = [];
	for (const { id, name, sex, age, seed } of speaking) {
		if (names.has(id)) continue;
		const others = speaking.filter((it) => names.has(it.id));
		// (Who looks the same and never meets is one person, disguised or many years later. A younger one is of their kin.)
		const self = others.find(
			(it) =>
				it.seed === seed &&
				it.sex > 0 === sex > 0 &&
				it.age <= age &&
				!met(it.id, id),
		);
		const cost = (voice: Speaker) => {
			let sum = yearsOff(voice, age);
			for (const { id: other } of others) {
				const theirs = names.get(other)!;
				const here = met(other, id);
				if (theirs === voice.id) sum += here ? SAME : AGAIN;
				else if (
					here &&
					Math.abs((heights[theirs] ?? 0) - heights[voice.id]!) < APART
				)
					sum += ALIKE;
			}
			return sum;
		};
		const voice = self
			? names.get(self.id)!
			: speakers
					.filter((it) => it.man === sex > 0 && it.id !== TELLS)
					.toSorted((a, b) => cost(a) - cost(b))[0]!.id;
		names.set(id, voice);
		chosen.push({ id, name, voice });
	}
	if (told && !work.sound?.told) {
		work.sound = { ...work.sound, told: { name: TELLS } };
		chosen.unshift({ id: "", name: "", voice: TELLS });
	}
	const voiced = (it: Person): Person => {
		const name = names.get(it.id);
		return it.voice || !name ? it : { ...it, voice: { name } };
	};
	return { work: { ...work, cast: work.cast.map(voiced) }, chosen };
}
