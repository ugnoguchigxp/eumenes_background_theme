/**
 * Measures how good the works for the stage are that an LLM has written (by default those of `bun scripts/write.ts
 * measure`), in three ways: by rules, by a model that sees pictures of them, and by people.
 *   bun scripts/judge.ts rules      what can be worked out without drawing
 *   bun scripts/judge.ts pictures   one sheet of pictures for each work
 *   bun scripts/judge.ts ask        a model answers a few questions on each sheet  [--model=<name>]
 *   bun scripts/judge.ts sheet      a page on which twenty works are graded
 *   bun scripts/judge.ts agree      how often the two agree  [--people=<what the page has copied>]
 * Each takes [--from=<writing.json, or one work>] [--only=<name>,<name>]. All goes to verification-reports/judge (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { actingOf } from "./judge/acting";
import { agreement, told } from "./judge/agree";
import { ask, asked, type Answers } from "./judge/ask";
import { pictures } from "./judge/pictures";
import { report, rulesOf } from "./judge/rules";
import { sheetOf, type Rating } from "./judge/sheet";
import { worksOf, type Judged } from "./judge/works";
import { registered } from "./play/registered";

/** How many are asked about at once. */
const ATONCE = 4;
/** How many works people are given to grade. */
const GRADED = 20;

const reports = join(import.meta.dir, "../verification-reports");
const out = join(reports, "judge");
const [pictured, answered] = [join(out, "pictures"), join(out, "answers")];

const string = { type: "string" } as const;
const {
	values: flags,
	positionals: [command, ...more],
} = parseArgs({
	options: { from: string, only: string, model: string, people: string },
	allowPositionals: true,
});
const commands: Record<string, (works: Judged[]) => Promise<void>> = {
	async rules(works) {
		const acting = await actingOf();
		const all = works.map((work) => ({
			key: work.key,
			name: work.name,
			rules: rulesOf(work.judged, registered, acting(work)),
		}));
		await Bun.write(join(out, "rules.json"), JSON.stringify(all, null, "\t"));
		const text = report(all);
		await Bun.write(join(out, "rules.md"), text);
		console.log(text);
	},
	async pictures(works) {
		mkdirSync(pictured, { recursive: true });
		await pictures(works, pictured);
	},
	async ask(works) {
		const model = flags.model ?? "claude-opus-5-6";
		const left = [...works];
		const failed: string[] = [];
		const one = async () => {
			for (let work = left.shift(); work; work = left.shift()) {
				const { key, name, text } = work;
				const answer = await pictureOf(key)
					.then((picture) => ask(model, picture, text))
					.catch((reason: unknown) => void failed.push(`${name}: ${reason}`));
				if (!answer) continue;
				await Bun.write(
					join(answered, `${key}.json`),
					JSON.stringify({ name, model, ...answer }, null, "\t"),
				);
				const no = Object.entries(answer.answers)
					.filter(([, it]) => !it.yes)
					.map(([question, it]) => `\n  ${question}: ${it.why}`);
				console.log(`${name}: ${asked - no.length}/${asked}${no.join("")}`);
			}
		};
		await Promise.all(Array.from({ length: ATONCE }, one));
		// (The others are answered all the same.)
		if (failed.length)
			throw new Error(
				`${failed.length} without an answer:\n${failed.join("\n")}`,
			);
	},
	async sheet(works) {
		// (What was written from nothing comes first.)
		const graded = works
			.toSorted((a, b) => Number(b.fresh) - Number(a.fresh))
			.slice(0, GRADED);
		const all = await Promise.all(
			graded.map(async ({ key, name, text, judged }) => ({
				key,
				name,
				text,
				title: judged.work.title,
				picture: await pictureOf(key),
			})),
		);
		const path = join(out, "sheet.html");
		await Bun.write(path, sheetOf(all));
		console.log(`${all.length} works: ${path}`);
	},
	async agree(works) {
		const path = flags.people ?? join(out, "people.json");
		const { ratings } = (await Bun.file(path).json()) as {
			ratings: Rating[];
		};
		const keys = new Set(works.map(({ key }) => key));
		const answers = new Map<string, Answers>();
		for (const { key } of ratings) {
			const file = Bun.file(join(answered, `${key}.json`));
			if (keys.has(key) && (await file.exists()))
				answers.set(key, ((await file.json()) as { answers: Answers }).answers);
		}
		const text = told(agreement(ratings, answers));
		await Bun.write(join(out, "agree.md"), text);
		console.log(text);
	},
};

/** The sheet of a work, which `pictures` has to have made. */
async function pictureOf(key: string) {
	const file = Bun.file(join(pictured, `${key}.webp`));
	if (!(await file.exists()))
		throw new Error(`no picture of ${key}: run "pictures" first`);
	return file.bytes();
}

const run = commands[command ?? ""];
if (!run || more.length)
	throw new Error(`one of: ${Object.keys(commands).join(", ")}`);
const works = await worksOf(
	flags.from ?? join(reports, "play/writing.json"),
	flags.only?.split(","),
);
if (!works.length) throw new Error("there is no work to judge");
await run(works);
