/** What is fetched once, for tools that listen: it lies in downloads/, and nobody else needs it. */
import { mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

/** Files of others, by the names they are to have, each with where it is and its SHA-256 as it was when this was written. */
export async function fetched(
	home: string,
	files: Readonly<Record<string, readonly [from: string, print: string]>>,
) {
	await Promise.all(
		Object.entries(files).map(async ([name, [from, print]]) => {
			const file = join(home, name);
			if (await Bun.file(file).exists()) return;
			mkdirSync(dirname(file), { recursive: true });
			console.log(`fetching ${name}`);
			const answer = await fetch(from);
			if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
			const bytes = await answer.bytes();
			if (new Bun.CryptoHasher("sha256").update(bytes).digest("hex") !== print)
				throw new Error(`${name} is no longer the one that this was made with`);
			// (Whatever has its name is whole: this may be broken off, or be run twice at once.)
			const part = `${file}.${process.pid}`;
			await Bun.write(part, bytes);
			renameSync(part, file);
		}),
	);
}

/** Has python3 do something with what it is given, and tells what it writes. */
export async function python(command: string[], given: unknown) {
	const run = Bun.spawn(["python3", ...command], {
		stdin: new Blob([JSON.stringify(given)]),
		stdout: "pipe",
		stderr: "pipe",
	});
	const [told, why] = await Promise.all([
		new Response(run.stdout).text(),
		new Response(run.stderr).text(),
	]);
	if (await run.exited) throw new Error(why.trim().slice(-2_000));
	return told;
}
