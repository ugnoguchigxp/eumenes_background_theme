/**
 * Shows a model the sheet of a work and what was asked for, and has it answer the questions below. It is asked by the command
 * line tool `claude`, as in ../write/claude.ts, which takes a picture only as a message in a stream.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const questions = {
	understood: "誰が何をしているか分かる",
	speaker: "話す人が写っている",
	apart: "物が体にめり込んでいない",
	central: "頼みの中心の出来事が写っている",
	// (These three are what people have marked works down for that the ones above said yes to.)
	dressed:
		"どの人の服と髪も、その話の時代と場所に合い、その人が着ていておかしくない",
	lit: "どの絵でも、人と出来事がはっきり見える明るさである（夜の場面でも）",
	told: "頼まれた話として通っている。よく知られた話なら、その筋と決まり文句があり、何かが起きて終わる",
};
export const asked = Object.keys(questions).length;
export type Answers = Record<
	keyof typeof questions,
	{ yes: boolean; why: string }
>;

/** Milliseconds after which no answer is waited for. */
const LONGEST = 300_000;

const system = `あなたは、立体の舞台で演じた作品を、絵で確かめる人です。
1枚の一覧を見ます。作品の組（同時に起きること）ごとに絵が1枚あり、左上から右へ、上の行から順に並びます。各絵の下には、その組で起きるはずのことと、話される言葉が書いてあります。
下の文は何が起きるはずかを知るためのものです。答えは必ず絵を見て決めてください。文に書いてあっても、絵から分からなければ「いいえ」です。
次の${asked}つに、はい（yes: true）かいいえ（yes: false）で答え、理由を日本語の短い1文で書いてください。確かめる対象が無い問いは、はいです。
${Object.entries(questions)
	.map(([name, question]) => `- ${name}：${question}`)
	.join("\n")}`;

const schema = JSON.stringify({
	type: "object",
	additionalProperties: false,
	required: Object.keys(questions),
	properties: Object.fromEntries(
		Object.keys(questions).map((name) => [
			name,
			{
				type: "object",
				additionalProperties: false,
				required: ["yes", "why"],
				properties: { yes: { type: "boolean" }, why: { type: "string" } },
			},
		]),
	),
});

/** `sheet` is a WebP picture. */
export async function ask(model: string, sheet: Uint8Array, text: string) {
	const content = [
		{
			type: "image",
			source: {
				type: "base64",
				media_type: "image/webp",
				data: Buffer.from(sheet).toString("base64"),
			},
		},
		{ type: "text", text: `この作品への頼みの文：「${text}」` },
	];
	// It gets no tools, no settings and no session, and runs where there is nothing to read.
	const empty = mkdtempSync(join(tmpdir(), "judge-"));
	try {
		const from = performance.now();
		const run = Bun.spawn(
			[
				"claude",
				"--print",
				"--model",
				model,
				"--effort",
				"low",
				"--system-prompt",
				system,
				"--tools",
				"",
				"--setting-sources",
				"",
				"--strict-mcp-config",
				"--no-session-persistence",
				"--input-format",
				"stream-json",
				"--output-format",
				"stream-json",
				"--verbose",
				"--json-schema",
				schema,
			],
			{
				cwd: empty,
				stdin: new Blob([
					`${JSON.stringify({ type: "user", message: { role: "user", content } })}\n`,
				]),
				stdout: "pipe",
				stderr: "pipe",
				timeout: LONGEST,
				killSignal: "SIGKILL",
			},
		);
		const [out, wrong, code] = await Promise.all([
			new Response(run.stdout).text(),
			new Response(run.stderr).text(),
			run.exited,
		]);
		const said = out
			.split("\n")
			.filter(Boolean)
			.map((line) => JSON.parse(line) as Said)
			.find(({ type }) => type === "result");
		if (!said || said.is_error || !said.structured_output)
			throw new Error(
				`claude ended with ${run.signalCode ?? code}: ${said?.result ?? wrong}`,
			);
		return {
			answers: said.structured_output,
			seconds: (performance.now() - from) / 1000,
		};
	} finally {
		rmSync(empty, { recursive: true });
	}
}
type Said = {
	type: string;
	is_error?: boolean;
	result?: string;
	structured_output?: Answers;
};
