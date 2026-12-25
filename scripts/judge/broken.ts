/**
 * Has two models look for what is broken on the sheet of a work, each by itself, and says what both have found. They are
 * not asked how good it is: of what people like, they have been found to know nothing
 * (../../spec/theater-center-2026-12-25.md). They are asked by the command line tool `claude`, as in ../write/claude.ts,
 * which takes a picture only as a message in a stream.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const models = ["claude-opus-5-6", "claude-fable-5-2"] as const;

const kinds = {
	missing:
		"頼まれた人・物・動物・しぐさ・出来事が、どの絵にも無い（picturesは空にする）",
	unseen: "その絵で語られるか使われる、いちばん見せるべき物や人が写っていない",
	cut: "人の頭が、絵の端で切れている",
	face: "顔、目、口、首の形や色が崩れている",
	body: "体や服が、つぶれる、破れる、板のように固まるなどして壊れて見える",
	through: "物や体が、ほかの物や体にめり込んでいる。または宙に浮いている",
	dark: "暗すぎて、人の顔か、見せるべき物が見えない",
};
export type Kind = keyof typeof kinds;
export type Broken = {
	kind: Kind;
	/** The numbers of the pictures in which it is seen. */
	pictures: number[];
	what: string;
};

/** Milliseconds after which no answer is waited for. */
const LONGEST = 300_000;

const system = `あなたは、立体の舞台で演じた作品の絵から、壊れている所を探す人です。
1枚の一覧を見ます。作品の組（同時に起きること）ごとに絵が1枚あり、左上から右へ、上の行から順に並びます。各絵の下には番号と、その組で起きるはずのことと、話される言葉が書いてあります。
次の種類の壊れを、見つけただけ全部挙げてください。
${Object.entries(kinds)
	.map(([kind, means]) => `- ${kind}：${means}`)
	.join("\n")}
同じ人や物の同じ壊れは、1つにまとめて絵の番号を並べます。whatには、だれの、どこが、どう壊れているかを日本語の短い1文で書いてください。
文ではなく絵を見て決めてください。確かに見える物だけを挙げ、無ければ空にします。好み、話の良し悪し、服の趣味、絵の構図の好みは挙げないでください。`;

const schema = JSON.stringify({
	type: "object",
	additionalProperties: false,
	required: ["broken"],
	properties: {
		broken: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: ["pictures", "what", "kind"],
				properties: {
					pictures: { type: "array", items: { type: "integer", minimum: 1 } },
					what: { type: "string" },
					kind: { enum: Object.keys(kinds) },
				},
			},
		},
	},
});

/**
 * What one has found that the other has too: of the same kind, and in a picture in common (what is missing is so in all
 * of them). And what only one of the two has found.
 */
export function both(one: readonly Broken[], other: readonly Broken[]) {
	const same = (a: Broken) => (b: Broken) =>
		a.kind === b.kind &&
		(a.kind === "missing" || a.pictures.some((it) => b.pictures.includes(it)));
	return {
		agreed: one.flatMap((it) => {
			const found = other.filter(same(it));
			return found.length
				? [{ ...it, also: found.map(({ what }) => what) }]
				: [];
		}),
		alone: [
			...one.filter((it) => !other.some(same(it))),
			...other.filter((it) => !one.some(same(it))),
		],
	};
}

/** What was found in all the works, for whoever then looks at the pictures. */
export function told(
	found: readonly { name: string; both: ReturnType<typeof both> }[],
): string {
	const many = (kind: Kind) =>
		found.filter((it) => it.both.agreed.some((one) => one.kind === kind))
			.length;
	const line = (name: string, { kind, pictures, what }: Broken) =>
		`- ${name} ${kind}${pictures.length ? ` ${pictures.join("・")}枚目` : ""}：${what}`;
	return `${[
		`${found.length}本のうち、二人とも挙げた壊れがある作品（種類ごと）`,
		...(Object.keys(kinds) as Kind[]).map(
			(kind) => `- ${kind} ${many(kind)}本`,
		),
		"",
		"二人とも挙げた物",
		...found.flatMap(({ name, both }) =>
			// (In the words of both: they may mean two things of one kind.)
			both.agreed.map((it) => `${line(name, it)}／${it.also.join("／")}`),
		),
		"",
		"片方だけが挙げた物",
		...found.flatMap(({ name, both }) =>
			both.alone.map((it) => line(name, it)),
		),
	].join("\n")}\n`;
}

/** `sheet` is a WebP picture. */
export async function brokenIn(
	model: string,
	sheet: Uint8Array,
	text: string,
): Promise<Broken[]> {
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
		return said.structured_output.broken;
	} finally {
		rmSync(empty, { recursive: true });
	}
}
type Said = {
	type: string;
	is_error?: boolean;
	result?: string;
	structured_output?: { broken: Broken[] };
};
