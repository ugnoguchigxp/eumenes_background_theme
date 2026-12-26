/**
 * All that a script may name, told in words to a program that writes scripts: names, what they mean and what goes
 * with what. Of places no numbers but how long it takes to get there: whoever writes has no use for others, and might
 * put them into a script.
 */
import { choiceOf, type WordedValues } from "../algorithms/values";
import {
	known,
	unreached,
	type PropPlan,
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
				? varied(name, stage, as, props)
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

const usualOf = ({ usual }: WordedValues[string]) =>
	usual === "" ? "none" : usual;
const valuesOf = (values: WordedValues) =>
	Object.entries(values).map(
		([value, own]) =>
			`  ${value}, ${choiceOf(own, " or ")}, usually ${usualOf(own)}: ${own.means}`,
	);
/** The same in one line, for there may be a lot of them: what the stage before it that is most like it may be asked for too is told of there. */
function askable({ values }: StagePlan, before: [string, StagePlan][]) {
	if (!values) return [];
	const both = (told: WordedValues) =>
		Object.entries(values).filter(
			([value, { means }]) => told[value]?.means === means,
		);
	const lacking = (told: WordedValues) =>
		Object.keys(told).filter((it) => !Object.hasOwn(values, it));
	/** How much there is less to tell. */
	const spares = (told: WordedValues) =>
		both(told).length - lacking(told).length;
	const [as, told] = before
		.map(([name, it]) => [name, it.values ?? {}] as const)
		.reduce<readonly [string, WordedValues]>(
			(best, it) => (spares(it[1]) > spares(best[1]) ? it : best),
			["", {}],
		);
	const shared = Object.fromEntries(both(told));
	const own = Object.entries(values).filter(
		([value]) => !Object.hasOwn(shared, value),
	);
	const list = own.map(([value, own], i, all) => {
		// (What has the same words to choose from as one before it is told of by that one.)
		const as = all
			.slice(0, i)
			.find(
				([, it]) => "of" in it && "of" in own && `${it.of}` === `${own.of}`,
			);
		const words = as ? `as ${as[0]}` : choiceOf(own);
		return `${value} (${words}; usually ${usualOf(own)})`;
	});
	if (!as) return [`May be asked for in "values": ${list.join("; ")}.`];
	const less = lacking(told);
	const fewer = Object.entries(shared).flatMap(([value, own]) =>
		choiceOf(own) === choiceOf(told[value]!)
			? []
			: [`${value} only ${choiceOf(own)}`],
	);
	return [
		`May be asked for in "values" what ${as} may${less.length ? `, but not for ${less.join(", ")}` : ""}${fewer.length ? `; ${fewer.join("; ")}` : ""}; usually ${otherwise(shared, told)}${list.length ? `. And for: ${list.join("; ")}` : ""}.`,
	];
}
/** What is usual here and not there. */
const otherwise = (values: WordedValues, told: WordedValues) =>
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
	`${Object.keys(one.shots)}` === `${Object.keys(other.shots)}`;
/** A stage that has been told of but for what is seen round it, and what is built in there alone. */
function varied(
	name: string,
	stage: StagePlan,
	[as, like]: [string, StagePlan],
	props: Registered["props"],
): string[] {
	const { means, values = {} } = stage;
	const [own, told] = [flowing(stage), flowing(like)];
	const [has, had] = [builtIn(stage, props), builtIn(like, props)];
	return [
		`Stage ${name}: ${means}`,
		`All else is as on ${as}, but usually ${otherwise(values, like.values ?? {})}.`,
		...(`${own}` === `${told}` ? [] : ["Its streams:", ...own]),
		...(`${has}` === `${had}`
			? []
			: has.length
				? has
				: ["Nothing is built in there."]),
		"",
	];
}
const usesOf = ({ uses = [] }: PropPlan) => uses.map((how) => `use to ${how}`);
const worn = {
	neck: "worn round the neck",
	face: "worn over the head",
	hair: "worn in the hair",
	waist: "worn at the side",
	eyes: "worn over the eyes",
	wrist: "worn round the wrist",
	finger: "worn on a finger",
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

function builtIn({ fixtures = {} }: StagePlan, props: Registered["props"]) {
	const all = Object.entries(fixtures).map(([it, { means, by, prop, on }]) => {
		const plan = known(props, prop, "prop");
		const does = [...usesOf(plan), ...seatFor(plan)].join(", ");
		const lit = on?.length ? `, on in the ${on.join(" and ")}` : "";
		return `- ${it} (${by.join(", ")}; ${does}${statesOf(plan)}${lit}): ${means}`;
	});
	return all.length
		? ["Built in, always there, and used from the marks named:", ...all]
		: [];
}
/** Its streams; and of a bridge over one, whether what is high gets on. */
const flowing = ({ streams }: StagePlan) =>
	Object.entries(streams).map(([stream, { means, from, to, under }]) => {
		const high = !under
			? ""
			: under.opens
				? `; what is too high for the bridge, only while ${under.opens} is open`
				: "; nothing that is too high for the bridge, as a mast is";
		return `- ${stream}, from ${from} to ${to}${high}: ${means}`;
	});

/** Where whoever sits on a thing that stands there has their face to those who watch: they look from it to their mark. */
const looksOut = ({ marks, shots, opening }: StagePlan) => {
	const [x, , z] = shots[opening]!.eye;
	return Object.keys(marks).filter((it) => {
		const { at, spot, high, afloat } = marks[it]!;
		// (No seat stands on a table, nor in water.)
		if (high || afloat) return false;
		const [ahead, eye] = [
			[at[0] - spot[0], at[1] - spot[1]],
			[x - spot[0], z - spot[1]],
		] as [Spot, Spot];
		const far = Math.hypot(...ahead) * Math.hypot(...eye);
		return ahead[0] * eye[0] + ahead[1] * eye[1] > 0.35 * far;
	});
};

function staged(
	name: string,
	stage: StagePlan,
	props: Registered["props"],
): string[] {
	const { means, marks, ways, reach = [], streams, shots, opening } = stage;
	const places = Object.entries(stage.places ?? {});
	const alone = unreached(stage);
	const wet = Object.keys(marks).filter((it) => marks[it]!.water);
	const tight = Object.keys(marks).filter(
		(it) => marks[it]!.tight && !alone.includes(it),
	);
	const open = Object.keys(marks).filter((it) => marks[it]!.open);
	const out = looksOut(stage).filter((it) => !alone.includes(it));
	return [
		`Stage ${name}: ${means}`,
		"Marks:",
		...Object.entries(marks).map(([mark, { means }]) => `- ${mark}: ${means}`),
		...(places.length ? ["Places for things, with their access marks:"] : []),
		...places.map(
			([place, { means, by }]) => `- ${place} (${by.join(", ")}): ${means}`,
		),
		...builtIn(stage, props),
		...(Object.keys(stage.seats ?? {}).length
			? ["To sit on besides, each from the mark named:"]
			: []),
		...Object.entries(stage.seats ?? {}).map(
			([seat, { means, by }]) => `- ${seat} (${by}): ${means}`,
		),
		`Whoever sits on a thing that is put at a mark has ${out.length ? `their face to those who watch at ${out.join(", ")}, and ` : ""}their back to them ${out.length ? "elsewhere" : "wherever it is"}.`,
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
		...flowing(stage),
		lasting(stage, anywhere(stage)),
		`Shots; a scene opens with ${opening}:`,
		...Object.entries(shots).map(([shot, { means }]) => `- ${shot}: ${means}`),
	];
}
