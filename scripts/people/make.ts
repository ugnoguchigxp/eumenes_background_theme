/**
 * Makes one person as a glTF file, with bones and motions.
 *   bun scripts/people/make.ts --seed 12 --out person.glb
 *   bun scripts/people/make.ts --json person.json --out person.glb
 * It looks drawn wherever it is shown: its shade and its line are in the file. `--plain` leaves both out, for a
 * scene that lights it.
 */
import { parseArgs } from "node:util";
import type { Asked } from "./asked";
import { openStudio } from "./studio";
import { understood } from "./understood";

const { values } = parseArgs({
	options: {
		seed: { type: "string" },
		json: { type: "string" },
		out: { type: "string" },
		plain: { type: "boolean" },
	},
});
if (!values.out || (!values.seed && !values.json))
	throw new Error("--out, and --seed or --json, are needed");
const asked: Asked = values.json
	? understood(await Bun.file(values.json).json())
	: {};
if (values.seed) {
	const seed = Number(values.seed);
	if (!Number.isInteger(seed) || seed < 0)
		throw new Error("--seed takes a whole number from 0");
	asked.seed = seed;
}
const studio = await openStudio();
try {
	const bytes = await studio.file(asked, values.plain);
	await Bun.write(values.out, bytes);
	console.log(`${values.out}: ${Math.round(bytes.length / 1024)} KB`);
} finally {
	await studio.close();
}
