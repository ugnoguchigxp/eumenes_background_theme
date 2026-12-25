/** @jest-environment node */
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { misasked } from "../scripts/play/asked";
import { claude } from "../scripts/write/claude";

const folder = mkdtempSync(join(tmpdir(), "claude-"));
afterAll(() => rmSync(folder, { recursive: true }));
/** A command of that name which does what is said here in its place. */
function standsIn(script: string) {
	writeFileSync(join(folder, "claude"), `#!/bin/sh\n${script}\n`, {
		mode: 0o755,
	});
	return { PATH: [folder, "/usr/bin", "/bin"].join(delimiter), KEPT: "kept" };
}
const prompt = { system: "s", user: "頼み", schema: {} };

test("the command is given the request and what it is told of where it runs, and its answer is read", async () => {
	const env = standsIn(`read -r said
printf '{"is_error":false,"result":"%s %s %s","num_turns":1,"usage":{"input_tokens":1,"cache_creation_input_tokens":2,"cache_read_input_tokens":3,"output_tokens":4}}' "$said" "$KEPT" "$HOME"`);
	expect(await claude("some-model", { env })(prompt)).toMatchObject({
		text: "頼み kept ",
		tokensIn: 6,
		tokensOut: 4,
		turns: 1,
	});
	const broken = claude("some-model", {
		env: standsIn("cat >/dev/null; echo 'not logged in' >&2; exit 1"),
	});
	expect(broken(prompt)).rejects.toThrow("claude ended with 1: not logged in");
});

test("it is ended when it takes too long or nobody waits any more, whatever it does about that", async () => {
	const env = standsIn("trap '' TERM; cat >/dev/null; sleep 5; echo late");
	const from = performance.now();
	const late = claude("some-model", { env, longest: 200 })(prompt);
	const gone = new AbortController();
	const left = claude("some-model", { env })(prompt, gone.signal);
	setTimeout(() => gone.abort(), 200);
	await Promise.all([
		expect(late).rejects.toThrow("SIGKILL: it has 0.2 seconds to answer"),
		expect(left).rejects.toThrow("claude was told to stop"),
	]);
	expect(performance.now() - from).toBeLessThan(3000);
});

test("nothing asked of somebody's hair is nothing wrong", () => {
	for (const nothing of [{}, { hair: {} }, { wear: {}, mood: {}, look: {} }])
		expect(misasked(nothing)).toEqual([]);
	expect(misasked({ hair: { kind: "none-such" } })).toHaveLength(1);
});
