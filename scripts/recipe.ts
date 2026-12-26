/**
 * Makes a thing from its recipe (./recipes), as one GLB that any program reads, and a sheet of pictures of it.
 *   bun scripts/recipe.ts <name> [--<value>=<number>]... [--seed=<whole number>] [--detail=<0.25 to 1>] [--draft]
 * Without a name it says which there are, and what may be asked of each. The same values and seed make the
 * same file. `--detail` is as in ./bake.ts. With `--draft` the pictures are small and the ground is coarse: it is
 * soon there, beside the finished one, to be looked at.
 * What comes out is held against what a file has to be like (./models/check.ts) and the recipe's own limits. What
 * is built is held against its part's own shader as well, and what has pictures that lie side by side against its
 * pattern drawn all over it: their mean colours must be the same. (A draft is not; trees and water never are.) A
 * file that falls short is told of, and goes to `faulty` with its sheet. With nothing asked of it, it is a finished
 * model and goes to models/recipes, which git keeps; all else, and every sheet, goes to
 * verification-reports/models/recipes (not kept by git). No server is needed.
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { openStudio, packed, sent, unpacked } from "./models/browser";
import {
	faultsApart,
	faultsOfFile,
	faultsOfShape,
	STRETCH,
} from "./models/check";
import { keep } from "./models/keep";
import { kit } from "./models/kit";
import { coverOf } from "./models/raster";
import { asked, type Recipe } from "./models/recipe";
import { standard, type Piece } from "./models/standard";

const from = performance.now();
const recipes = join(import.meta.dir, "recipes");
const names = readdirSync(recipes)
	.filter((file) => file.endsWith(".ts"))
	.map((file) => basename(file, ".ts"))
	.toSorted();
const recipeOf = async (name: string) =>
	((await import(join(recipes, `${name}.ts`))) as { default: Recipe }).default;

const args = process.argv.slice(2);
const [name, ...more] = args.filter((arg) => !arg.startsWith("--"));
if (more.length)
	throw new Error(
		`${more.join(" ")}: one recipe at a time, and values with --`,
	);
if (!name) {
	for (const name of names) {
		const { values } = await recipeOf(name);
		console.log(
			`${name}: ${Object.entries(values)
				.map(
					([value, [usual, least, most]]) =>
						`--${value}=${usual} (${least} to ${most})`,
				)
				.join(" ")}`,
		);
	}
	process.exit();
}
if (!names.includes(name))
	throw new Error(`no such recipe: ${name}; there are ${names.join(", ")}`);
const own = await recipeOf(name);
const draft = args.includes("--draft");
const given = args.find((arg) => arg.startsWith("--detail="))?.split("=")[1];
const detail = given === undefined ? (draft ? 1 : 0.5) : Number(given);
if (!(detail >= 0.25 && detail <= 1))
	throw new Error(`--detail goes from 0.25 to 1, not ${given}`);
const { values, seed } = asked(
	own,
	args.filter(
		(arg) => arg.startsWith("--") && !/^--(draft$|detail=)/.test(arg),
	),
);

/** How far pictures that lie side by side may be from their pattern on the mean, in 255ths. */
const MEAN = 4;

const { hands, parts } = kit(draft);
const opening = openStudio();
own.make(values, seed, hands);
const [studio, all] = await Promise.all([opening, parts()]);
const faults: string[] = [];
for (const { name, shape, on, stretch, twofold } of all) {
	const wrong: string[] = [];
	if (stretch > STRETCH) wrong.push(`drawn out ${stretch.toFixed(2)} times`);
	if ("sheet" in on) {
		const { twice } = coverOf(on.sheet, on.side);
		if (twice) wrong.push(`${twice} picture elements painted twice`);
	}
	// (Of pictures that lie side by side a place may be beyond the first.)
	const own = "sheet" in on ? shape : { ...shape, uv: undefined };
	wrong.push(...faultsOfShape(own, twofold));
	faults.push(...wrong.map((fault) => `${name}: ${fault}`));
}
const pieces = await Promise.all(
	all.map(async ({ name, shape, skin, on, clear, cutoff }): Promise<Piece> => ({
		name,
		shape,
		pictures: await ("sheet" in on
			? studio.ask("bake", sent(on.sheet), on.side, skin)
			: studio.ask("tile", skin, on.metres, on.side)),
		clear,
		cutoff,
	})),
);
const bytes = await standard(name, pieces, detail);
faults.push(...(await faultsOfFile(bytes)));
const file = packed(bytes);
const kilobytes = bytes.length / 1024;
const triangles = all.reduce(
	(sum, { shape }) => sum + shape.index.length / 3,
	0,
);
for (const [what, own_, most] of [
	["KB", kilobytes, own.limits.kilobytes],
	["triangles", triangles, own.limits.triangles],
] as const)
	if (own_ > most) faults.push(`${Math.round(own_)} ${what}, over ${most}`);
const out = join(import.meta.dir, "../verification-reports/models/recipes");
mkdirSync(join(out, "beside"), { recursive: true });
for (const { name: part, shape, skin, on, density, held } of all) {
	let apart = "";
	// (A draft is only to be looked at.)
	if (held && !draft) {
		const tiled = !("sheet" in on);
		const found = await studio.ask(
			"compare",
			sent(shape),
			file,
			400,
			skin,
			part,
			tiled,
		);
		const { mean, colour, picture } = found;
		const wrong = tiled
			? mean <= MEAN
				? []
				: [`${mean.toFixed(1)} off its pattern's mean colour, over ${MEAN}`]
			: faultsApart(found);
		faults.push(...wrong.map((fault) => `${part}: ${fault}`));
		apart = tiled
			? `, ${mean.toFixed(1)} off its pattern's mean colour`
			: `, ${colour.toFixed(1)} off the shader's colour`;
		await Bun.write(
			join(out, "beside", `${name}-${part}.webp`),
			unpacked(picture),
		);
	}
	console.log(
		`  ${part}: ${shape.index.length / 3} triangles${density ? `, ${(density * detail).toFixed(0)} to a metre` : ""}${apart}`,
	);
}
const { said, picture } = await studio.ask(
	"look",
	name,
	file,
	draft ? 400 : 480,
	draft,
);
await studio.close();
const called = draft ? `${name}-draft` : name;
const asIs = !args.some((arg) => arg.startsWith("--"));
const places = {
	assets: asIs ? join(import.meta.dir, "../models/recipes") : out,
	aside: join(out, "faulty"),
};
const kept = keep(called, bytes, faults, places);
const sheet = join(kept ? out : places.aside, `${called}.webp`);
// (As `keep` does with the file.)
if (kept) rmSync(join(places.aside, `${called}.webp`), { force: true });
await Bun.write(sheet, unpacked(picture));
console.log(
	`${name}: ${said}, ${kilobytes.toFixed(0)} KB, ${((performance.now() - from) / 1000).toFixed(1)} s\n  ${sheet}`,
);
if (!kept) process.exit(1);
