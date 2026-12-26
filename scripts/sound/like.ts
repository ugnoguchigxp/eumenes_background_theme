/**
 * Tells whether the sounds of a work seem to be what was asked for, for whoever cannot listen to them. Every take is
 * held against the first words of what was asked, among those of all other sounds of the work and some that nobody
 * asked for. ../sound.ts has made them before. (Music that goes on under a scene is left out: words say little of it.)
 *   bun scripts/sound/like.ts <work> [<sound>]...
 * The model is CLAP (https://huggingface.co/laion/clap-htsat-unfused, 620 MB). It is fetched once, and lies in
 * downloads/clap. python3 has to have numpy, torch and transformers; ffmpeg reads the sounds.
 */
import { mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { recordingsOf, takesOf } from "./score";
import { scoreOf } from "./score-of";

const from = "https://huggingface.co/laion/clap-htsat-unfused/resolve/main/";
/** Its files, as they were when this was written. */
const files = {
	"config.json":
		"9efb9557bc804f2ca6e394486af2e45dfed0b18554909735a99c6220b84e4288",
	"merges.txt":
		"fe36cab26d4f4421ed725e10a2e9ddb7f799449c603a96e7f29b5a3c82a95862",
	"preprocessor_config.json":
		"9739f58296aa6f9ac18008fd0150fb2649bc554985fbde86d0a4041c882ac753",
	"pytorch_model.bin":
		"1cd3c601bc4afe0fa87be3de4c13dd2cfadd249fac1e29acf74a9b296c3219bb",
	"special_tokens_map.json":
		"06e405a36dfe4b9604f484f6a1e619af1a7f7d09e34a8555eb0b77b66318067f",
	"tokenizer.json":
		"77ef92283d67f0d97e1454909a964afcbfa2019f0fb9f18f8e88d5c25c3ba729",
	"tokenizer_config.json":
		"377f91458f7729a4574a84c77bdce67dbc3c58c1a345a29bbf8c4eb1307948a3",
	"vocab.json":
		"ed19656ea1707df69134c4af35c8ceda2cc9860bf2c3495026153a133670ab5e",
};
/** What a sound may be by mistake. */
const others = [
	"silence",
	"white noise",
	"a man speaking",
	"electronic beeping",
	"glass breaking",
	"metal clattering",
	"a door closing",
	"water splashing",
	"a car engine",
	"a drum",
];
/** A sound is what was asked for if no more than so many others are nearer to it. */
const NEARER = 2;

const root = join(import.meta.dir, "../..");
const home = join(root, "downloads/clap");
const [asked = "", ...only] = process.argv.slice(2);
const { work, out, sounds } = await scoreOf(asked);
for (const name of only)
	if (!Object.hasOwn(sounds, name)) throw new Error(`no such sound: ${name}`);

const wordsOf = (name: string) => sounds[name]!.prompt.split(",")[0]!.trim();
const judged = Object.keys(sounds).filter((name) => sounds[name]!.goes);
const words = [...new Set([...judged.map(wordsOf), ...others])];
const takes = judged
	.filter((name) => !only.length || only.includes(name))
	.flatMap((name) =>
		takesOf(name, sounds[name]!).map((take) => ({
			take,
			own: words.indexOf(wordsOf(name)),
			file: join(root, recordingsOf({ work, out }), `${take}.mp3`),
		})),
	);
if (!takes.length)
	throw new Error(
		"no sound of it is over at once or goes on steadily: there is nothing to compare",
	);

mkdirSync(home, { recursive: true });
await Promise.all(
	Object.entries(files).map(async ([name, print]) => {
		const file = Bun.file(join(home, name));
		if (await file.exists()) return;
		console.log(`fetching ${name}`);
		const answer = await fetch(from + name);
		if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
		const bytes = await answer.bytes();
		if (new Bun.CryptoHasher("sha256").update(bytes).digest("hex") !== print)
			throw new Error(`${name} is no longer the one that this was made with`);
		// (Whatever has its name is whole: this may be broken off, or be run twice at once.)
		const part = join(home, `${name}.${process.pid}`);
		await Bun.write(part, bytes);
		renameSync(part, join(home, name));
	}),
);

const run = Bun.spawn(
	["python3", "-I", join(import.meta.dir, "like.py"), home],
	{
		stdin: new Blob([
			JSON.stringify({ words, files: takes.map(({ file }) => file) }),
		]),
		stdout: "pipe",
		stderr: "pipe",
	},
);
const [told, why] = await Promise.all([
	new Response(run.stdout).text(),
	new Response(run.stderr).text(),
]);
if (await run.exited) throw new Error(why);
const rows = JSON.parse(told) as number[][];
for (const [i, { take, own }] of takes.entries()) {
	const row = rows[i]!;
	const nearer = row
		.map((much, k) => ({ much, k }))
		.filter(({ much }) => much > row[own]!)
		.toSorted((a, b) => b.much - a.much);
	const instead = nearer
		.slice(0, 3)
		.map(({ much, k }) => `${words[k]} ${much.toFixed(2)}`)
		.join(" | ");
	console.log(
		`${nearer.length > NEARER ? "✗" : "✓"} ${take.padEnd(18)} ${row[own]!.toFixed(2)}  ${nearer.length ? `${nearer.length} nearer: ${instead}` : ""}`,
	);
}
