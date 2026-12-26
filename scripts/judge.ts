/**
 * Measures how good the works for the stage are that an LLM has written (by default those of `bun scripts/write.ts
 * measure`): by rules, and by what two models find broken in pictures of them.
 *   bun scripts/judge.ts rules      what can be worked out without drawing
 *   bun scripts/judge.ts camera     how each scene is taken: its cuts, and the walks that nothing goes along with, and why
 *   bun scripts/judge.ts marks      where one may stand on its stages, and how long one walks from one place to another
 *   bun scripts/judge.ts pictures   one sheet of pictures for each work; with --scene=<id>,<id> those scenes alone, second by
 *                                   second (--every=<seconds>, 1 if not told)
 *   bun scripts/judge.ts broken     what is broken on each sheet: first what both have found, then what only one has
 *   bun scripts/judge.ts words      what is said and done in one work, to be read before anything is made for it
 * Each takes [--from=<writing.json, or one work>] [--only=<name>,<name>]. All goes to verification-reports/judge (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { form } from "../src/play";
import { actingOf } from "./judge/acting";
import { cameraOf, takenIn } from "./judge/camera";
import { both, brokenIn, models, told } from "./judge/broken";
import { marksOf } from "./judge/marks";
import { pictures } from "./judge/pictures";
import { report, rulesOf } from "./judge/rules";
import { wordsOf } from "./judge/words";
import { worksOf, type Judged } from "./judge/works";
import { registered } from "./play/registered";

/** How many works are looked at at once. */
const ATONCE = 4;

const reports = join(import.meta.dir, "../verification-reports");
const out = join(reports, "judge");
const pictured = join(out, "pictures");

const string = { type: "string" } as const;
const {
	values: flags,
	positionals: [command, ...more],
} = parseArgs({
	options: { from: string, only: string, scene: string, every: string },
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
	async camera(works) {
		const acting = await actingOf();
		for (const work of works) {
			const all = takenIn(work.judged, registered, acting(work));
			console.log(`# ${work.name}\n${cameraOf(work.judged, all)}\n`);
		}
	},
	async marks(works) {
		const acting = await actingOf();
		for (const work of works)
			console.log(marksOf(work.judged, registered, acting(work)));
	},
	async pictures(works) {
		mkdirSync(pictured, { recursive: true });
		const { scene, every = "1" } = flags;
		if (!(+every > 0)) throw new Error("--every is seconds, more than 0");
		if (scene && works.length > 1)
			throw new Error("--scene is of one work: name it with --from or --only");
		await pictures(
			works,
			pictured,
			scene ? { scenes: scene.split(","), every: +every } : undefined,
		);
	},
	async broken(works) {
		const left = [...works];
		const failed: string[] = [];
		const found: { name: string; both: ReturnType<typeof both> }[] = [];
		const one = async () => {
			for (let work = left.shift(); work; work = left.shift()) {
				const { key, name, text } = work;
				try {
					const sheet = await pictureOf(key);
					const [first, second] = await Promise.all(
						models.map((model) => brokenIn(model, sheet, text)),
					);
					found.push({ name, both: both(first!, second!) });
				} catch (reason) {
					failed.push(`${name}: ${reason}`);
				}
			}
		};
		await Promise.all(Array.from({ length: ATONCE }, one));
		const text = told(found);
		await Bun.write(join(out, "broken.md"), text);
		console.log(text);
		// (The others are told all the same.)
		if (failed.length)
			throw new Error(
				`${failed.length} without an answer:\n${failed.join("\n")}`,
			);
	},
};

/** The sheet of a work, which `pictures` has to have made. */
async function pictureOf(key: string) {
	const file = Bun.file(join(pictured, `${key}.webp`));
	if (!(await file.exists()))
		throw new Error(`no picture of ${key}: run "pictures" first`);
	return file.bytes();
}

// (Of a work with things in it that are still to be made, too: so it is not checked whether it can be played.)
if (command === "words") {
	if (!flags.from) throw new Error("words needs --from=<one work>");
	console.log(wordsOf(form.parse(await Bun.file(flags.from).json())));
	process.exit();
}
const run = commands[command ?? ""];
if (!run || more.length)
	throw new Error(`one of: ${Object.keys(commands).join(", ")}, words`);
const works = await worksOf(
	flags.from ?? join(reports, "play/writing.json"),
	flags.only?.split(","),
);
if (!works.length) throw new Error("there is no work to judge");
await run(works);
