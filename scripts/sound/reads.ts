/**
 * Tells whether voices read what they are given as it is meant, for whoever cannot listen to them. LARM writes down the
 * words that are meant (./larm.ts hears 録って, however that was said); here a model writes the sounds down in kana, and
 * they are held against what two dictionaries say of the text.
 * The model is https://huggingface.co/TylorShine/wavlm-base-plus-hiragana-ctc-v2 (383 MB, CC BY-SA 3.0), the dictionaries
 * are OpenJTalk's and Sudachi's (350 MB). They are fetched once, and lie in downloads/reads. python3 has to have numpy,
 * torch and transformers; ffmpeg reads the voices.
 */
import { existsSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { fetched, python } from "./fetched";

const from =
	"https://huggingface.co/TylorShine/wavlm-base-plus-hiragana-ctc-v2/resolve/cb9ad2c5e0b8722df153334349d85b3322b1cb91/";
const files = {
	"config.json": [
		`${from}config.json`,
		"bb0905fe9317a0e3fff22273d29c04caf03bd855b5af051561274632f4683560",
	],
	"model.safetensors": [
		`${from}model.safetensors`,
		"53dc27a73db543352cc83c35fb34706596393e2207f7eba593fdd9ae37135511",
	],
	"tokenizer.json": [
		`${from}kana_tokenizer/tokenizer.json`,
		"b175b235042c0d21fb32838ba738d29a0f3491607e05ec5ba72cb227ced75a66",
	],
} as const;
const dictionaries = [
	"pyopenjtalk-plus==0.4.1.post11",
	"sudachipy==0.7.0",
	"sudachidict_core==20261015",
];
const home = join(import.meta.dir, "../../downloads/reads");

/** They go into a folder of their own: whatever python3 has is left as it is. */
async function withDictionaries() {
	const there = join(home, "dict");
	if (existsSync(there)) return;
	console.log("fetching the dictionaries");
	const part = `${there}.${process.pid}`;
	const pip =
		"-m pip install --quiet --disable-pip-version-check --only-binary=:all: --target";
	await python([...pip.split(" "), part, ...dictionaries], "");
	if (existsSync(there)) rmSync(part, { recursive: true });
	else renameSync(part, there);
}

const row = z.object({
	/** Words that the dictionaries read differently; and which of the two is heard, if somebody has said it. */
	split: z.array(
		z.object({
			word: z.string(),
			ours: z.string(),
			other: z.string(),
			heard: z.string().optional(),
		}),
	),
	/** What is heard otherwise than it is to be read, and how much better that fits. */
	doubts: z.array(
		z.object({
			before: z.string(),
			read: z.string(),
			heard: z.string(),
			after: z.string(),
			more: z.number(),
		}),
	),
	/** Kana in a second, pauses aside. */
	pace: z.number().optional(),
});
/** How each line is read. One that has no file yet is only looked up. */
async function readsOf(lines: readonly { read: string; file?: string }[]) {
	await Promise.all([fetched(home, files), withDictionaries()]);
	const command = ["-I", join(import.meta.dir, "reads.py"), home];
	return z
		.array(row.nullable())
		.parse(JSON.parse(await python(command, { lines })));
}

/**
 * From here on it is told. Of 19 lines with a word read wrong on purpose, 8 that broke off and 8 that left something
 * out all are above it, and 2 of 219 that seemed right. (Of 8 that said something twice only 3 are.)
 */
const DOUBT = 6;
/** A line may be so much slower or faster than what the same voice says otherwise. */
const [SLOW, FAST] = [0.6, 1.5];
/** Lines of a voice from which its pace is known. */
const FEW = 5;
const middle = (all: number[]) =>
	all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]!;

/**
 * Tells which lines are read otherwise than they are meant, and which words may be read in two ways: of all, or of
 * those in files that are `only` asked for. How many are wrong.
 */
export async function tellReads(
	lines: readonly {
		who?: string;
		text: string;
		read: string;
		file: string;
		voice: { voice: string };
	}[],
	only?: ReadonlySet<string>,
) {
	const rows = await readsOf(
		lines.map(({ read, file }) => ({
			read,
			...(existsSync(file) && { file }),
		})),
	);
	const paces = Map.groupBy(rows.entries(), ([i]) => lines[i]!.voice.voice);
	let [wrong, open, unsaid, asked] = [0, 0, 0, 0];
	for (const [i, it] of rows.entries()) {
		const { who, text, voice, file } = lines[i]!;
		if (only && !only.has(file)) continue;
		asked++;
		if (!existsSync(file)) unsaid++;
		const { split, doubts, pace } = it ?? { split: [], doubts: [] };
		const sure = doubts.filter(({ more }) => more >= DOUBT);
		const usual = paces.get(voice.voice)!.flatMap(([, it]) => it?.pace ?? []);
		const fast = pace && usual.length >= FEW ? pace / middle(usual) : undefined;
		const odd = fast !== undefined && (fast < SLOW || fast > FAST);
		const bad = sure.length > 0 || odd || !it;
		if (bad) wrong++;
		open += split.length;
		const told = [
			...(it ? [] : ["nobody says so much there"]),
			...sure.map(
				({ before, read, heard, after, more }) =>
					`…${before}[${read} → ${heard}]${after}… (${more})`,
			),
			...(odd ? [`said ${fast.toFixed(1)} times as fast as usual`] : []),
			...split.map(({ word, ours, other, heard }) =>
				heard === undefined
					? `${word} may be read ${ours} or ${other}`
					: `${word} is read ${heard}, and may be read ${heard === ours ? other : ours}`,
			),
		];
		if (told.length)
			console.log(
				`${bad ? "✗" : "?"} ${i + 1}/${lines.length} ${who ?? ""}「${text}」${told.map((it) => `\n    ${it}`).join("")}`,
			);
	}
	console.log(
		`${asked} lines${unsaid ? ` (${unsaid} that nobody has said yet)` : ""}, ${wrong} of them said otherwise than a dictionary reads them (it may be the dictionary that is wrong), and ${open} words that may be read in two ways: only the sense tells which is right`,
	);
	return wrong;
}
