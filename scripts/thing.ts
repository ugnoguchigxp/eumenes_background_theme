/**
 * Makes a thing (../src/things) as one GLB, as small as it gets for a web page, and sheets of pictures of it. It takes a
 * reader with meshopt, as three.js has one.
 *   bun scripts/thing.ts                                      which there are, and what may be asked of each
 *   bun scripts/thing.ts <name>...                            as it usually is, and a sheet of it at both ends of each value
 *   bun scripts/thing.ts <name> --<value>=<number or word>... [--seed=<whole number>]     as it is asked for
 *   ... --plain                                               for Blender and any other program: many times larger, with nothing left out
 * Its stuffs are plain materials there, without their patterns. How a lid turns stands in the `extras` of its node.
 * As it usually is, it is a finished model and goes to models/things, which git keeps (./things/keep.ts does the same
 * without pictures). The pictures, a thing with values of its own and a plain one go to verification-reports/models/things
 * (not kept by git); so does what falls short of what a file has to be like (./models/check.ts), to `faulty`, and is told
 * of. No server is needed.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { randomOf } from "../src/algorithms/random";
import { choiceOf, endsOf, type WordedValues } from "../src/algorithms/values";
import type { Making, Thing } from "../src/things/kit/thing";
import { openStudio, packed, unpacked, type Studio } from "./models/browser";
import { faultsOfFile, faultsOfShape } from "./models/check";
import { keep } from "./models/keep";
import { anyOf, thingNames, thingOf } from "./things/all";
import { fileOf, opened } from "./things/file";
import { webFileOf } from "./things/web";

const out = join(import.meta.dir, "../verification-reports/models/things");
const finished = join(import.meta.dir, "../models/things");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
const plain = args.includes("--plain");
const options = args
	.filter((arg) => arg.startsWith("--") && arg !== "--plain")
	.map((arg): [string, string] => {
		const [name, ...text] = arg.slice(2).split("=");
		return [name!, text.join("=")];
	});

if (!names.length) {
	for (const name of thingNames) {
		const { means, values } = await thingOf(name);
		console.log(`${name}: ${means}`);
		for (const [value, own] of Object.entries(values))
			console.log(`  --${value}=${own.usual} (${choiceOf(own)}): ${own.means}`);
	}
	process.exit();
}
if (options.length && names.length > 1)
	throw new Error("one thing at a time, if anything is asked of it");

/** What the options ask for: which of it is no such thing, the thing itself says. */
function asked(values: WordedValues) {
	const given = Object.fromEntries(
		options.map(([name, text]) => {
			const own = Object.hasOwn(values, name) ? values[name] : undefined;
			const isWord = own && !("least" in own);
			return [name, isWord ? text : text.trim() ? Number(text) : Number.NaN];
		}),
	);
	const { seed = 0, ...rest } = given;
	return { seed: seed as number, rest };
}

const CELL = 320;
/** One picture of it, with `called` and how large it is written on it. */
async function pictured(studio: Studio, called: string, made: Thing) {
	const file = packed(await fileOf("thing", made));
	const { picture } = await studio.ask("look", called, file, CELL, true);
	return sharp(unpacked(picture))
		.extract({ left: 0, top: 0, width: CELL, height: CELL })
		.toBuffer();
}
/** A row for each value, at both its ends or with each of its words. Above them the usual one, shut and open; below them some with all values at once, which show what one value alone does not. */
async function range(studio: Studio, name: string, make: Making) {
	const usual = make();
	const chance = randomOf(5);
	const rows: [string, Thing][][] = [
		[
			[`${name}, as usual`, usual],
			...(usual.joints ? [["open", opened(usual)] as [string, Thing]] : []),
		],
		...Object.entries(make.values).map(([value, own]) =>
			endsOf(own).map((one): [string, Thing] => [
				`${value} = ${`${one}`.slice(0, 12)}`,
				make({ [value]: one }),
			]),
		),
		Array.from({ length: 4 }, (_, seed): [string, Thing] => [
			`all at once, ${seed + 1}`,
			make(anyOf(make, chance), seed),
		]),
	];
	const cells: { input: Buffer; left: number; top: number }[] = [];
	for (const [y, row] of rows.entries())
		for (const [x, [called, made]] of row.entries())
			cells.push({
				input: await pictured(studio, called, made),
				left: x * CELL,
				top: y * CELL,
			});
	const sheet = join(out, `${name}-range.webp`);
	await sharp({
		create: {
			width: Math.max(...rows.map((row) => row.length)) * CELL,
			height: rows.length * CELL,
			channels: 3,
			background: "#c4c8cc",
		},
	})
		.composite(cells)
		.webp({ quality: 85 })
		.toFile(sheet);
	return sheet;
}

mkdirSync(out, { recursive: true });
const studio = await openStudio();
let failed = 0;
try {
	for (const name of names) {
		const make = await thingOf(name);
		const { seed, rest } = asked(make.values);
		const made = make(rest, seed);
		const faults = made.parts.flatMap(({ name, shape }) =>
			faultsOfShape(shape).map((fault) => `${name}: ${fault}`),
		);
		const bytes = await (plain ? fileOf : webFileOf)(name, made);
		faults.push(...(await faultsOfFile(bytes)));
		const called = [
			name,
			...options.map((option) => option.join("-")),
			...(plain ? ["plain"] : []),
		].join("-");
		const { said, picture } = await studio.ask(
			"look",
			called,
			packed(bytes),
			480,
		);
		await Bun.write(join(out, `${called}.webp`), unpacked(picture));
		const assets = options.length || plain ? out : finished;
		const kept = keep(called, bytes, faults, {
			assets,
			aside: join(out, "faulty"),
		});
		if (!kept) failed++;
		console.log(
			`${called}: ${said}, ${(bytes.length / 1000).toFixed(1)} KB\n  ${join(assets, called)}.glb\n  ${join(out, called)}.webp`,
		);
		if (!options.length && !plain)
			console.log(`  ${await range(studio, name, make)}`);
	}
} finally {
	await studio.close();
}
if (failed) process.exit(1);
