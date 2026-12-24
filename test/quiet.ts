import { spyOn } from "bun:test";

/** Runs what fails on purpose, with what is said of it kept out of the output. Returns that. */
export async function quietly(run: () => unknown) {
	const said: string[] = [];
	const spies = (["log", "warn", "error"] as const).map((level) =>
		spyOn(console, level).mockImplementation((...words: unknown[]) => {
			said.push(words.map(String).join(" "));
		}),
	);
	try {
		await run();
	} finally {
		for (const spy of spies) spy.mockRestore();
	}
	return said;
}
