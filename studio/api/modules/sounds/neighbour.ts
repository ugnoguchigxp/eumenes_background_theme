/**
 * Where LARM is, as Eumenes knows it. That has it in its settings, which are the only place where it is kept: whoever
 * has Eumenes beside this repository need not write it down once more. It is asked by its own code, in a process of its
 * own, that only reads. Nothing of what goes wrong there is told, for it may have the address in it.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { repositoryRoot } from "../../../shared/root";

const SETTINGS = "api/domains/settings/index.ts";
const asks = `const { readStoredLarm } = await import("./${SETTINGS}");
process.stdout.write(readStoredLarm(process.env.EUMENES_DB || "./data/eumenes.sqlite3").baseUrl ?? "");`;
const address = z.url({ protocol: /^https?$/ });

/** Nothing, if there is no Eumenes, or it does not say so within `patience` milliseconds. */
export async function larmOfEumenes(
	folder = join(repositoryRoot(), "../eumenes"),
	patience = 5_000,
): Promise<string | undefined> {
	if (!existsSync(join(folder, SETTINGS))) return undefined;
	const { PATH, HOME, EUMENES_DB } = process.env;
	const asked = Bun.spawn([process.execPath, "--no-env-file", "--eval", asks], {
		cwd: folder,
		env: { PATH, HOME, EUMENES_DB },
		stdout: "pipe",
		stderr: "ignore",
		timeout: patience,
	});
	const said = await new Response(asked.stdout).text();
	return (await asked.exited) === 0
		? address.safeParse(said.trim()).data
		: undefined;
}
