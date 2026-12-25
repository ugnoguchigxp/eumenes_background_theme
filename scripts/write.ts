/**
 * Has a work for the stage (../src/play) written or changed by an LLM, and says whether it can be played.
 *   bun scripts/write.ts "<what is asked for>" [--work=<a work to change>] [--model=<name>]
 *   bun scripts/write.ts measure [--only=<name>,<name>] [--model=<name>]
 * The first prints a work that passes the check, or what is wrong with it. The second has all of ./write/requests.ts
 * written and puts how that went into verification-reports/play (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { emptyWork, read } from "../src/play";
import { registered } from "./play/registered";
import { claude } from "./write/claude";
import { measure, report } from "./write/measure";
import { round } from "./write/round";

const args = process.argv.slice(2);
const said = (name: string) => {
	const flag = `--${name}=`;
	return args.find((arg) => arg.startsWith(flag))?.slice(flag.length);
};
const unknown = args.find((arg) => /^--(?!(model|only|work)=)/.test(arg));
if (unknown) throw new Error(`no such option: ${unknown}`);
const model = said("model") ?? "claude-opus-5-6";
const [request, ...more] = args.filter((arg) => !arg.startsWith("--"));
if (!request?.trim() || more.length)
	throw new Error('one request, in quotes, or "measure"');
const ask = claude(model);

if (request === "measure") {
	const measured = await measure(registered, ask, said("only")?.split(","));
	const out = join(import.meta.dir, "../verification-reports/play");
	mkdirSync(out, { recursive: true });
	await Bun.write(
		join(out, "writing.json"),
		JSON.stringify({ model, ...measured }, null, "\t"),
	);
	const text = report(measured, model);
	await Bun.write(join(out, "writing.md"), text);
	console.log(text);
} else {
	const path = said("work");
	const { work, faults } = read(
		path === undefined ? emptyWork() : await Bun.file(path).json(),
	);
	if (!work) throw new Error(faults[0]!.why);
	const { written, tries } = await round(
		{ text: request, work },
		registered,
		ask,
	);
	if (written) {
		console.error(written.says);
		for (const what of written.without) console.error(`without: ${what}`);
		console.log(JSON.stringify(written.work, null, "\t"));
	} else {
		for (const { step, of, why, may } of tries.at(-1)!.faults)
			console.error(
				`${step} ${of ?? ""} ${why}${may ? ` (${may.join(", ")})` : ""}`,
			);
		process.exitCode = 1;
	}
}
