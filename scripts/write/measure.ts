/** How often a work comes out that can be played, and what it takes. */
import { join } from "node:path";
import {
	check,
	emptyWork,
	lulls,
	partsOf,
	silences,
	timetables,
	type Event,
	type Registered,
	type Work,
} from "../../src/play";
import { madeOf } from "../../src/play/own-stages";
import { bodiesOf } from "../play/acting";
import { readModel } from "../play/acting/people";
import { asides, type Aside } from "./asides";
import { requests, type Request } from "./requests";
import { round, type Ask, type Round, type Written } from "./round";

/** How many are written at once. */
const ATONCE = 4;
const model = join(import.meta.dir, "../people/people.bin");
const bodyOf = bodiesOf(readModel(await Bun.file(model).bytes()));

type Result = Request &
	Partial<Pick<Aside, "right" | "watched">> &
	Partial<Round> & {
		passed: "at once" | "after one correction" | "not";
		/** Whoever writes gave no answer. */
		failed?: string;
		/** The ids of what is another than before, or gone, or new, though it should not be. */
		strayed?: string[];
		/** What had to be done in it, and is not. */
		missed?: string[];
		/** Asked while it was watched, the answer is of the kind that is right (./asides.ts), and about the right thing. */
		fits?: boolean;
		/** Seconds that the work takes, and where in it nobody does or says anything for over five. */
		plays?: number;
		lulls?: { from: number; to: number }[];
		/** Where nobody is heard for over five, whatever is done meanwhile, and the most seconds of it. */
		silences?: { from: number; to: number }[];
		silent?: number;
	};

/** Of all that is asked for, or of what is called by one of the names. */
export async function measure(
	registered: Registered,
	ask: Ask,
	only?: readonly string[],
) {
	const results: Result[] = [];
	const all = [...requests, ...asides].filter(
		({ name }) => !only || only.includes(name),
	);
	const left = [...all.entries()];
	const work = async () => {
		for (let next = left.shift(); next; next = left.shift()) {
			const [i, request] = next;
			results[i] = await resultOf(request, registered, ask);
			console.log(`${request.name}: ${results[i].passed}`);
		}
	};
	await Promise.all(Array.from({ length: ATONCE }, work));
	return {
		...summed(results.filter(({ right }) => !right)),
		watched: summed(results.filter(({ right }) => right)),
		results,
	};
}

async function resultOf(
	request: Request | Aside,
	registered: Registered,
	ask: Ask,
): Promise<Result> {
	try {
		const { text, work = emptyWork(), selected } = request;
		const done = await round(
			{
				text,
				work,
				...(selected && { selected }),
				...("watched" in request && { watched: request.watched }),
			},
			registered,
			ask,
		);
		const { written, tries } = done;
		if (!written) return { ...request, ...done, passed: "not" };
		return {
			...request,
			...done,
			// (What went back for its silences alone could be played.)
			passed: tries[0]!.faults.length ? "after one correction" : "at once",
			...("right" in request
				? { fits: fits(request, work, written) }
				: { strayed: strayedIn(request, written.work) }),
			missed: [
				...missedIn(request, written.work),
				...unmet(request, written.work, registered),
				...unseen(request, written.work, registered),
			],
			...played(written.work, registered),
		};
	} catch (error) {
		return { ...request, passed: "not", failed: String(error) };
	}
}

/** What each part of a work says itself, by its id. */
const said = (work: Work) =>
	new Map(
		[...partsOf(work)].map((part) => [
			part.it.id,
			JSON.stringify(
				part.kind === "scene"
					? { ...part.it, beats: undefined }
					: part.kind === "beat"
						? {}
						: part.it,
			),
		]),
	);
function strayedIn({ work, changes = [], adds }: Request, after: Work) {
	if (!work) return [];
	const [before, now] = [said(work), said(after)];
	return [
		...[...before].flatMap(([id, it]) =>
			now.get(id) === it || changes.includes(id) ? [] : [id],
		),
		...(adds ? [] : [...now.keys()].filter((id) => !before.has(id))),
	];
}

/** What nobody does, and how nobody falls or looks, unless it is asked for. */
const rare = ["put-on", "take-off", "lift", "lower", "flat", "blazing"];
const missedIn = (
	{
		needs = [],
		uses = [],
		casts = [],
		shows = [],
		hears,
		stage,
		weather,
	}: Request,
	work: Work,
): string[] => {
	const events = [...partsOf(work)].flatMap((part) =>
		part.kind === "event" ? [part.it] : [],
	);
	// (However it came to be open.)
	const done = new Set<Event["do"]>(
		events.map((it) => (it.do === "comeOpen" ? "open" : it.do)),
	);
	const heard = events
		.map((it) => ("text" in it ? it.text.toLowerCase() : ""))
		.join("\n");
	const used = events.map((it) => (it.do === "use" ? it.how : undefined));
	const cast = events.map((it) => (it.do === "cast" ? it.how : undefined));
	const shown = events.flatMap((it) =>
		it.do === "startle" || it.do === "gesture" || it.do === "together"
			? [it.how]
			: it.do === "feel"
				? [it.mood]
				: [],
	);
	const asked = [...uses, ...shows].some((it) => rare.includes(it));
	const skies = work.scenes.map((scene) => scene.weather ?? "clear");
	const right = weather
		? skies.includes(weather)
		: skies.every((it) => it === "clear");
	return [
		...needs.filter((it) => !done.has(it)),
		...uses.filter((it) => !used.includes(it)),
		...casts.filter((it) => !cast.includes(it)),
		...shows.filter((it) => !shown.some((one) => one === it)),
		...(asked
			? []
			: [...used, ...shown].flatMap((it) =>
					it && rare.includes(it) ? [`not asked for: ${it}`] : [],
				)),
		...(hears && !hears.some((it) => heard.includes(it)) ? [hears[0]!] : []),
		...(right ? [] : [weather ?? "clear"]),
		...(stage &&
		!work.scenes.some((scene) =>
			[stage].flat().includes(madeOf(work, scene.stage).like),
		)
			? [[stage].flat().join(" / ")]
			: []),
	];
};
/** What is asked of a thing and no such thing in the work is like. */
function unmet({ wants }: Request, { props }: Work, registered: Registered) {
	if (!wants) return [];
	const { prop, values = {} } = wants;
	const usual = registered.props[prop]?.values ?? {};
	const met = props.some(
		(thing) =>
			thing.prop === prop &&
			Object.entries(values).every(([name, want]) => {
				const is = thing.values?.[name] ?? usual[name]?.usual;
				return typeof want === "string"
					? is === want
					: typeof is === "number" && is >= want[0] && is <= want[1];
			}),
	);
	return met ? [] : [`${prop} ${JSON.stringify(values)}`];
}
/** What the stages of a work are not like, though they should be, and where nobody is or goes. */
function unseen(
	{ scenery = {}, marks = [] }: Request,
	work: Work,
	registered: Registered,
) {
	const there = work.scenes.map(({ stage }) => {
		const { like, values = {} } = madeOf(work, stage);
		const usual = registered.stages[like]?.values ?? {};
		return (name: string) => values[name] ?? usual[name]?.usual;
	});
	const met = there.some((of) =>
		Object.entries(scenery).every(([name, words]) =>
			words.some((word) => of(name) === word),
		),
	);
	const been = new Set(
		work.scenes.flatMap(({ begins, beats }) => [
			...(begins === "as-left" ? [] : Object.values(begins.at)),
			...beats.flatMap(({ events }) =>
				events.flatMap((it) => (it.do === "walk" ? [it.to] : [])),
			),
		]),
	);
	return [
		...(met ? [] : [`a stage ${JSON.stringify(scenery)}`]),
		...marks.filter((mark) => !been.has(mark)),
	];
}
function fits(
	{ right }: Aside,
	before: Work,
	{ edits, order, work, says }: Written,
) {
	if (right.be === "answer") return !edits.length && !order && says !== "";
	if (right.be === "order")
		return (
			!edits.length &&
			order?.do === right.do &&
			(!right.of || (order.do === "again" && right.of.includes(order.of ?? "")))
		);
	const had = said(before);
	const now = said(work);
	const another = [
		...[...now].filter(([id, it]) => had.get(id) !== it),
		...[...had].filter(([id]) => !now.has(id)),
	].map(([, it]) => it);
	return right.about.some((one) => another.some((it) => it.includes(one)));
}

function played(work: Work, registered: Registered) {
	const judged = check(work, registered);
	if (!judged.work) throw new Error("what was written has no form");
	const bodies = Object.fromEntries(
		work.cast.map(({ id, person }) => [id, bodyOf(person)]),
	);
	const tables = timetables(judged, registered, { bodies });
	return {
		plays: tables.at(-1)?.to ?? 0,
		lulls: lulls(tables),
		silences: silences(tables, work),
		silent: Math.max(
			0,
			...silences(tables, work, 0).map(({ from, to }) => to - from),
		),
	};
}

function summed(results: readonly Result[]) {
	const tries = results.flatMap(({ tries = [] }) => tries);
	const many = (passed: Result["passed"]) =>
		results.filter((result) => result.passed === passed).length;
	const seconds = results
		.map(({ tries = [] }) =>
			tries.reduce((sum, { seconds = 0 }) => sum + seconds, 0),
		)
		.toSorted((a, b) => a - b);
	const each = (of: (one: (typeof tries)[number]) => number | undefined) =>
		Math.round(
			tries.reduce((sum, one) => sum + (of(one) ?? 0), 0) / results.length,
		);
	const sentBack = results.filter(
		({ tries = [] }) => tries.length > 1 && !tries[0]!.faults.length,
	);
	return {
		asked: results.length,
		atOnce: many("at once"),
		afterOneCorrection: many("after one correction"),
		not: many("not"),
		/** Tries that the model was called for more often than an answer takes: the form was put right on the way. */
		calledAgain: tries.filter(({ turns = 0 }) => turns > 2).length,
		/** Works that have something in them changed that nobody asked for. */
		strayed: results.filter(({ strayed }) => strayed?.length).length,
		/** Those that say nothing of what is missing, though something asked for is not to be had. */
		untold: results.filter(
			({ kind, written }) =>
				kind !== "plain" && written && !written.without.length,
		).length,
		/** Works in which something is not done, or not to be seen, that had to be. */
		missed: results.filter(({ missed }) => missed?.length).length,
		/** Of what was asked while the work was watched: answers of the right kind, about the right thing. */
		fits: results.filter(({ fits }) => fits).length,
		/** Works written from nothing that take less than half a minute, or more than one and a half. */
		notAsLong: results.filter(
			({ work, plays }) => !work && plays && (plays < 30 || plays > 90),
		).length,
		withLulls: results.filter(({ lulls }) => lulls?.length).length,
		withSilences: results.filter(({ silences }) => silences?.length).length,
		silentMost: Math.max(...results.map(({ silent = 0 }) => silent)),
		/** Works that could be played and went back for the silences that they brought, and those that then brought none. */
		silencesSentBack: sentBack.length,
		silencesMended: sentBack.filter(
			({ tries }) => !tries?.at(-1)?.quiet?.length,
		).length,
		secondsMiddling: seconds[Math.floor(seconds.length / 2)]!,
		secondsMost: seconds.at(-1)!,
		tokensInEach: each(({ tokensIn }) => tokensIn),
		tokensOutEach: each(({ tokensOut }) => tokensOut),
	};
}

type Measured = Awaited<ReturnType<typeof measure>>;

/** The same for people to read. */
export function report({ results, ...sums }: Measured, model: string): string {
	const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
	return `${[
		"# 執筆の計測",
		"",
		`モデル ${model}。頼み ${sums.asked}。`,
		"",
		row(["値", "結果"]),
		row(["---", "---"]),
		row(["1回目で通った", sums.atOnce]),
		row(["直し1回で通った", sums.afterOneCorrection]),
		row(["通らなかった", sums.not]),
		row(["1回の返事の中で形を出し直した", sums.calledAgain]),
		row(["頼んでいない所が変わった", sums.strayed]),
		row(["無い物を頼まれて、無いと言わなかった", sums.untold]),
		row(["頼んだ動作や物が入っていない", sums.missed]),
		row([
			"上演中の頼みで、正しい種類の答え（1回目で通った、直し1回で通った）",
			`${sums.watched.fits} / ${sums.watched.asked}（${sums.watched.atOnce}、${sums.watched.afterOneCorrection}）`,
		]),
		row(["新しく書いて、30〜90秒でない", sums.notAsLong]),
		row(["誰も話さず動かない5秒がある", sums.withLulls]),
		row(["誰も話さない5秒がある（動いていても）", sums.withSilences]),
		row(["誰も話さない、最長の秒", sums.silentMost.toFixed(1)]),
		row([
			"新しくできた無言だけを直させた、それで無くなった",
			`${sums.silencesSentBack}、${sums.silencesMended}`,
		]),
		row([
			"1つの頼みにかかった秒（中央、最長）",
			`${sums.secondsMiddling.toFixed(1)}、${sums.secondsMost.toFixed(1)}`,
		]),
		row([
			"1つの頼みのトークン（入、出）",
			`${sums.tokensInEach}、${sums.tokensOutEach}`,
		]),
		"",
		row([
			"頼み",
			"結果",
			"作品の秒",
			"誰も話さない最長の秒",
			"頼んでいないのに変わった所、足りない動作や物、合わない答え",
			"無しで済ませた物",
			"指摘",
		]),
		row(["---", "---", "---", "---", "---", "---", "---"]),
		...results.map(
			({
				name,
				passed,
				plays,
				silent,
				strayed = [],
				missed = [],
				fits,
				written,
				tries,
				failed,
			}) =>
				row([
					name,
					passed,
					plays?.toFixed(0) ?? "",
					silent?.toFixed(1) ?? "",
					[
						...strayed,
						...missed.map((it) => `${it} なし`),
						...(fits === false ? [`合わない：${written?.says}`] : []),
					].join("、"),
					written?.without.join("、") ?? "",
					[
						...(tries ?? []).flatMap(({ faults }) =>
							faults.map(({ step, of, why }) =>
								[`(${step})`, of, why].filter(Boolean).join(" "),
							),
						),
						...(failed ? [failed] : []),
					].join("; "),
				]),
		),
	].join("\n")}\n`;
}
