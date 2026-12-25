/** Asks Claude by the command line tool of that name, which is installed and logged in: no key is needed here. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Ask } from "./round";

/** Milliseconds after which no answer is waited for. */
const LONGEST = 300_000;

/**
 * It gets no tools, no settings and no session, and runs where there is nothing to read. `env` is all that it is told of
 * where it runs: whoever has secrets there leaves them out.
 */
export const claude =
	(model: string, { env = process.env, longest = LONGEST } = {}): Ask =>
	async ({ system, user, schema }, signal) => {
		const empty = mkdtempSync(join(tmpdir(), "write-"));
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
					"--output-format",
					"json",
					"--json-schema",
					JSON.stringify(schema),
				],
				{
					cwd: empty,
					env,
					stdin: new Blob([user]),
					stdout: "pipe",
					stderr: "pipe",
					timeout: longest,
					// (It has nothing to put in order.)
					killSignal: "SIGKILL",
					...(signal && { signal }),
				},
			);
			const spoken = Promise.all([
				new Response(run.stdout).text(),
				new Response(run.stderr).text(),
			]);
			const code = await run.exited;
			// (What it said is not waited for then: something that it had started may still hold on to that.)
			if (signal?.aborted) throw new Error("claude was told to stop");
			if (run.signalCode)
				throw new Error(
					`claude was ended by ${run.signalCode}: it has ${longest / 1000} seconds to answer`,
				);
			const [out, wrong] = await spoken;
			if (code) throw new Error(`claude ended with ${code}: ${wrong || out}`);
			const said = JSON.parse(out) as {
				is_error: boolean;
				result: string;
				structured_output?: unknown;
				num_turns: number;
				usage: Record<string, number>;
			};
			if (said.is_error) throw new Error(`claude: ${said.result}`);
			const { usage } = said;
			return {
				text: said.structured_output
					? JSON.stringify(said.structured_output)
					: said.result,
				seconds: (performance.now() - from) / 1000,
				tokensIn:
					usage.input_tokens! +
					usage.cache_creation_input_tokens! +
					usage.cache_read_input_tokens!,
				tokensOut: usage.output_tokens!,
				turns: said.num_turns,
			};
		} finally {
			rmSync(empty, { recursive: true });
		}
	};
