/** How often a work comes out that can be played, and what it takes. */
import { join } from "node:path";
import {
	check,
	emptyWork,
	lulls,
	partsOf,
	timetables,
	type Registered,
	type Work,
} from "../../src/play";
import { bodiesOf } from "../play/acting";
import { readModel } from "../play/acting/people";
import { requests, type Request } from "./requests";
import { round, type Ask, type Round } from "./round";

/** How many are written at once. */
const ATONCE = 4;
const model = join(import.meta.dir, "../people/people.bin");
const bodyOf = bodiesOf(readModel(await Bun.file(model).bytes()));

type Result = Request &
	Partial<Round> & {
		passed: "at once" | "after one correction" | "not";
		/** Whoever writes gave no answer. */
		failed?: string;
		/** The ids of what is another than before, or gone, or new, though it should not be. */
		strayed?: string[];
		/** Seconds that the work takes, and where in it nobody does or says anything for over five. */
		plays?: number;
		lulls?: { from: number; to: number }[];
		/** The most seconds on end in which no voice is heard, whatever is done meanwhile. */
		unspoken?: number;
	};

export async function measure(registered: Registered, ask: Ask) {
	const results: Result[] = [];
	const left = [...requests.entries()];
	const work = async () => {
		for (let next = left.shift(); next; next = left.shift()) {
			const [i, request] = next;
			results[i] = await resultOf(request, registered, ask);
			console.log(`${request.name}: ${results[i].passed}`);
		}
	};
	await Promise.all(Array.from({ length: ATONCE }, work));
	return { ...summed(results), results };
}

async function resultOf(
	request: Request,
	registered: Registered,
	ask: Ask,
): Promise<Result> {
	try {
		const { text, work = emptyWork(), selected } = request;
		const done = await round(
			{ text, work, ...(selected && { selected }) },
			registered,
			ask,
		);
		const { written, tries } = done;
		if (!written) return { ...request, ...done, passed: "not" };
		return {
			...request,
			...done,
			passed: tries.length > 1 ? "after one correction" : "at once",
			strayed: strayedIn(request, written.work),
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
		unspoken: unspokenIn(tables),
	};
}
function unspokenIn(tables: ReturnType<typeof timetables>) {
	let [last, most] = [0, 0];
	for (const { from, to } of tables.flatMap(({ words }) => words)) {
		most = Math.max(most, from - last);
		last = to;
	}
	return Math.max(most, (tables.at(-1)?.to ?? 0) - last);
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
		withLulls: results.filter(({ lulls }) => lulls?.length).length,
		unspokenMost: Math.max(...results.map(({ unspoken = 0 }) => unspoken)),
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
		row(["誰も話さず動かない5秒がある", sums.withLulls]),
		row(["せりふも語りも無い、最長の秒", sums.unspokenMost.toFixed(1)]),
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
			"せりふの無い最長の秒",
			"頼んでいないのに変わった所",
			"無しで済ませた物",
			"指摘",
		]),
		row(["---", "---", "---", "---", "---", "---", "---"]),
		...results.map(
			({ name, passed, plays, unspoken, strayed, written, tries, failed }) =>
				row([
					name,
					passed,
					plays?.toFixed(0) ?? "",
					unspoken?.toFixed(1) ?? "",
					strayed?.join("、") ?? "",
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
