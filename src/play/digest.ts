/**
 * All that a script may name, told in words to a program that writes scripts: names, what they mean and what goes
 * with what. Of places no numbers but how long it takes to get there: whoever writes has no use for others, and might
 * put them into a script.
 */
import type { Values } from "../algorithms/values";
import {
	known,
	unreached,
	type PropPlan,
	type Fixture,
	type Place,
	type Registered,
	type Spot,
	type StagePlan,
} from "./registered";
import { gap, routeOf } from "./ways";

export const digest = ({ stages, props, spells = {} }: Registered): string =>
	[
		...Object.entries(stages).flatMap(([name, stage], i, all) => {
			const before = all.slice(0, i);
			const as = before.find(([, it]) => alike(it, stage));
			return as
				? varied(name, stage, as)
				: [...staged(name, stage, props), ...askable(stage, before), ""];
		}),
		...(Object.values(stages).some(({ values }) => values)
			? [
					'A stage that may be asked for "values" can be made into one of the work\'s own, called as nothing else is, and scenes then name that: "stages": { "verona": { "name": "<what those who read call it>", "like": "<the stage>", "values": { … } } }. Only what is to be otherwise than usual is written there; where one can stand, walk and look from stays as it is.',
					"",
				]
			: []),
		'Props, their uses and "values" (metres unless noted):',
		...Object.entries(props).flatMap(([name, prop]) => {
			const { means, can, built, values = {} } = prop;
			if (built) return [];
			const all =
				[
					...can,
					...usesOf(prop),
					...wornOf(prop),
					...seatFor(prop),
					...topFor(prop),
				].join(", ") || "nothing";
			return [
				`- ${name} (${all}${statesOf(prop)}): ${means}`,
				...valuesOf(values),
			];
		}),
		...(Object.keys(spells).length
			? [
					'Spells that may be cast, with what each may be asked for in "values":',
				]
			: []),
		...Object.entries(spells).flatMap(
			([name, { means, changes, values = {} }]) => [
				`- ${name}${changes === undefined ? "" : ' (makes a thing of whoever it is cast at, if "into" says which)'}: ${means}`,
				...valuesOf(values),
			],
		),
	].join("\n");

const valuesOf = (values: Values) =>
	Object.entries(values).map(
		([value, own]) =>
			`  ${value}, ${"of" in own ? own.of.join(" or ") : `${own.least} to ${own.most}`}, usually ${own.usual}: ${own.means}`,
	);
/** The same in one line, for there may be a lot of them: whatever a stage before it may be asked for too is told of there. */
function askable({ values }: StagePlan, before: [string, StagePlan][]) {
	if (!values) return [];
	const [as, told] =
		before
			.map(([name, it]) => [name, it.values ?? {}] as const)
			.find(([, it]) =>
				Object.entries(values).every(
					([value, { means }]) => it[value]?.means === means,
				),
			) ?? [];
	const list = Object.entries(values).map(([value, own], i, all) => {
		// (What has the same words to choose from as one before it is told of by that one.)
		const as = all
			.slice(0, i)
			.find(
				([, it]) => "of" in it && "of" in own && `${it.of}` === `${own.of}`,
			);
		const words = as
			? `as ${as[0]}`
			: "of" in own
				? own.of.join(", ")
				: `${own.least} to ${own.most}`;
		return `${value} (${words}; usually ${own.usual})`;
	});
	if (!told) return [`May be asked for in "values": ${list.join("; ")}.`];
	const less = Object.keys(told).filter((it) => !Object.hasOwn(values, it));
	const fewer = Object.entries(values).flatMap(([value, own]) => {
		const all = told[value]!;
		return "of" in own && "of" in all && own.of.length < all.of.length
			? [`${value} only ${own.of.join(", ")}`]
			: [];
	});
	return [
		`May be asked for in "values" what ${as} may${less.length ? `, but not for ${less.join(", ")}` : ""}${fewer.length ? `; ${fewer.join("; ")}` : ""}; usually ${otherwise(values, told)}.`,
	];
}
/** What is usual here and not there. */
const otherwise = (values: Values, told: Values) =>
	Object.entries(values)
		.flatMap(([value, { usual }]) =>
			told[value]?.usual === usual ? [] : [`${value} ${usual}`],
		)
		.join(", ") || "the same";
/** Whether all that one does on them is the same, and only what is seen round it is not. */
const alike = (one: StagePlan, other: StagePlan) =>
	!!one.values &&
	!!other.values &&
	one.marks === other.marks &&
	one.shots === other.shots;
/** A stage that has been told of but for what is seen round it. */
const varied = (
	name: string,
	{ means, values = {} }: StagePlan,
	[as, { values: told = {} }]: [string, StagePlan],
): string[] => [
	`Stage ${name}: ${means}`,
	`All else is as on ${as}, but usually ${otherwise(values, told)}.`,
	"",
];
const usesOf = ({ uses = [] }: PropPlan) => uses.map((how) => `use to ${how}`);
const worn = {
	neck: "worn round the neck",
	face: "worn over the head",
	hair: "worn in the hair",
	waist: "worn at the side",
};
const wornOf = ({ wears }: PropPlan) => (wears ? [worn[wears]] : []);
const seatFor = ({ sits }: PropPlan) => (sits ? ["to sit on"] : []);
const topFor = ({ bears }: PropPlan) => (bears ? ["to lay one thing on"] : []);
/** What it may be, as it is to begin with first. */
const statesOf = ({ states }: PropPlan) =>
	states ? `; ${states.join(" or ")}` : "";

/** Metres a second, about, of whoever walks as usual, and seconds in which they turn and set off. */
const SPEED = 1;
const TURN = 1;
const lengthOf = (line: readonly Spot[]) =>
	line.slice(1).reduce((sum, at, i) => sum + gap(line[i]!, at), 0);
/** How long it takes to go or to drift anywhere: for so long something may be told. */
function lasting({ marks, ways, streams }: StagePlan, all: boolean): string {
	const walks = ways.map(({ between: [a, b], by = [] }) => ({
		name: `${a} and ${b}`,
		long: TURN + lengthOf([marks[a]!.at, ...by, marks[b]!.at]) / SPEED,
	}));
	const drifts = Object.entries(streams).map(
		([name, { from, to, by = [], speed }]) => ({
			name,
			long: lengthOf([marks[from]!.spot, ...by, marks[to]!.spot]) / speed,
		}),
	);
	const each = [...(all ? [] : walks), ...drifts].map(
		({ name, long }) => `${name} ${Math.round(long)}`,
	);
	const longs = walks.map(({ long }) => long);
	return `In seconds, at the usual pace, about: ${[
		...(all && longs.length
			? [
					`a walk ${Math.round(Math.min(...longs))} to ${Math.round(Math.max(...longs))}, the further the longer`,
				]
			: []),
		...each,
	].join(", ")}.`;
}

/** Whether one gets from every mark where one can be to every other, without passing a third. */
function anywhere(stage: StagePlan): boolean {
	const alone = unreached(stage);
	const marks = Object.keys(stage.marks).filter((it) => !alone.includes(it));
	return marks.every((from, i) =>
		marks
			.slice(i + 1)
			.every((to) => routeOf(stage, from, to)?.marks.length === 2),
	);
}

function staged(
	name: string,
	stage: StagePlan,
	props: Registered["props"],
): string[] {
	const { means, marks, ways, reach = [], streams, shots, opening } = stage;
	const [places, fixtures] = [stage.places, stage.fixtures].map((all = {}) =>
		Object.entries(all),
	) as [[string, Place][], [string, Fixture][]];
	const alone = unreached(stage);
	const wet = Object.keys(marks).filter((it) => marks[it]!.water);
	const tight = Object.keys(marks).filter(
		(it) => marks[it]!.tight && !alone.includes(it),
	);
	const open = Object.keys(marks).filter((it) => marks[it]!.open);
	return [
		`Stage ${name}: ${means}`,
		"Marks:",
		...Object.entries(marks).map(([mark, { means }]) => `- ${mark}: ${means}`),
		...(places.length ? ["Places for things, with their access marks:"] : []),
		...places.map(
			([place, { means, by }]) => `- ${place} (${by.join(", ")}): ${means}`,
		),
		...(fixtures.length
			? ["Built in, always there, and used from the marks named:"]
			: []),
		...fixtures.map(([it, { means, by, prop, on }]) => {
			const plan = known(props, prop, "prop");
			const does = [...usesOf(plan), ...seatFor(plan)].join(", ");
			const lit = on?.length ? `, on in the ${on.join(" and ")}` : "";
			return `- ${it} (${by.join(", ")}; ${does}${statesOf(plan)}${lit}): ${means}`;
		}),
		...(Object.keys(stage.seats ?? {}).length
			? ["To sit on besides, each from the mark named:"]
			: []),
		...Object.entries(stage.seats ?? {}).map(
			([seat, { means, by }]) => `- ${seat} (${by}): ${means}`,
		),
		...(anywhere(stage)
			? ["One can walk from every mark to every other, past nobody."]
			: [
					"One can walk, either way, between:",
					...ways.map(({ between }) => `- ${between.join(" and ")}`),
				]),
		...(stage.narrow ? ["Its ways are narrow."] : []),
		"One can hand a thing over, either way, between:",
		...reach.map((pair) => `- ${pair.join(" and ")}`),
		...(alone.length ? [`Nobody can be at: ${alone.join(", ")}`] : []),
		...(tight.length ? [`No room to fall flat: ${tight.join(", ")}`] : []),
		// (What that is good for is told with what one does there: ../../scripts/write/rules.ts.)
		...(open.length
			? [
					`Open ground: ${open.length === Object.keys(marks).length ? "everywhere" : open.join(", ")}`,
				]
			: []),
		...(wet.length
			? [`There is water to wash a thing in before: ${wet.join(", ")}`]
			: []),
		...(Object.keys(streams).length
			? ["Streams, which carry a thing from one mark to another:"]
			: ["There is no stream: nothing drifts."]),
		...Object.entries(streams).map(
			([stream, { means, from, to }]) =>
				`- ${stream}, from ${from} to ${to}: ${means}`,
		),
		lasting(stage, anywhere(stage)),
		`Shots; a scene opens with ${opening}:`,
		...Object.entries(shots).map(([shot, { means }]) => `- ${shot}: ${means}`),
	];
}
