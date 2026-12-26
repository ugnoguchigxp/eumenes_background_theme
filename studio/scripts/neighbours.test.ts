import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, describe, expect, it } from "bun:test";
import { repositoryRoot } from "../shared/root";
import { buildWithNeighbours } from "../shared/making/build";

const people = join(repositoryRoot(), "scripts/people/people.bin");
const temporary = mkdtempSync(
	join(realpathSync(tmpdir()), "studio-neighbours-"),
);
/** The way from a page's sources to the repository. */
const up = relative(join(temporary, "page/source"), repositoryRoot());
afterAll(() => rmSync(temporary, { recursive: true, force: true }));

/** Builds a page of these files, and returns its script and where its assets lie. */
async function built(
	files: Record<string, string>,
	development = false,
	workers?: string[],
) {
	const folder = mkdtempSync(join(temporary, "page-"));
	const source = join(folder, "source");
	for (const [name, text] of Object.entries(files))
		await Bun.write(join(source, name), text);
	const outdir = join(folder, "out");
	const inputs = new Set<string>();
	const { outputs } = await buildWithNeighbours(
		{
			entrypoints: [join(source, "page.ts")],
			outdir,
			target: "browser",
			development,
			minify: !development,
		},
		workers?.map((name) => join(source, name)),
		inputs,
	);
	return { script: await outputs[0]!.text(), outdir, inputs, source };
}
const addresses = (script: string) =>
	[...script.matchAll(/new URL\("(\/assets\/[^"]+)"/g)].map(([, at]) => at!);

describe.each([false, true])("built with development: %p", (development) => {
	it("puts a file from outside the studio among the assets, whole", async () => {
		const { script, outdir } = await built(
			{
				// (As the formatter writes a long one, over more lines.)
				"page.ts": `fetch(new URL(\n\t"${up}/scripts/people/people.bin?no-inline",\n\timport.meta.url,\n));`,
			},
			development,
		);
		const [address] = addresses(script);
		expect(address).toMatch(/^\/assets\/people-\w+\.bin$/);
		const placed = await Bun.file(join(outdir, address!)).bytes();
		expect(placed.length).toBeGreaterThan(5e6);
		expect(Bun.hash(placed)).toBe(Bun.hash(await Bun.file(people).bytes()));
	});

	it("builds a worker into one file, with what lies beside it", async () => {
		const { script, outdir, inputs, source } = await built(
			{
				"page.ts": `new Worker(new URL("./work.ts", import.meta.url), { type: "module" });`,
				"work.ts": `import { said } from "./said"; const at: URL = new URL("./said.txt", import.meta.url); postMessage([said, at.href]);`,
				"said.ts": `export const said: string = "made by the worker";`,
				"said.txt": "beside the worker",
			},
			development,
			development ? ["work.ts"] : undefined,
		);
		for (const name of ["page.ts", "work.ts", "said.ts", "said.txt"])
			expect(inputs.has(join(source, name))).toBe(true);
		const [address] = addresses(script);
		expect(address).toMatch(/^\/assets\/work-\w+\.js$/);
		const work = await Bun.file(join(outdir, address!)).text();
		expect(work).toContain("made by the worker");
		expect(work).not.toMatch(/^\s*import\b/m);
		const [beside] = addresses(work);
		expect(await Bun.file(join(outdir, beside!)).text()).toBe(
			"beside the worker",
		);
	});
});

/** All that a failed build says. */
const failure = (files: Record<string, string>) =>
	built(files).then(
		() => "",
		(error) => Bun.inspect(error),
	);

describe("a build that would leave a file out", () => {
	it("fails if the development list omits a worker", async () => {
		const files = {
			"page.ts": 'new Worker(new URL("./work.ts", import.meta.url));',
			"work.ts": "postMessage(1);",
		};
		const error = await built(files, true, []).then(
			() => "",
			(e) => Bun.inspect(e),
		);
		expect(error).toMatch(/Worker missing from the build list: .*work\.ts/);
	});
	it.each([
		[
			"a name that is made up on the way",
			'const n = "a"; fetch(new URL(`./${n}.bin`, import.meta.url));',
			/leads nowhere/,
		],
		[
			"a file that is not there",
			'fetch(new URL("./none.bin", import.meta.url));',
			/is not there/,
		],
	])("fails for %s", async (_, page, why) => {
		expect(await failure({ "page.ts": page })).toMatch(why);
	});

	it("fails for a worker that starts another", async () => {
		const files = {
			"page.ts": `new Worker(new URL("./one.ts", import.meta.url));`,
			"one.ts": `new Worker(new URL("./two.ts", import.meta.url));`,
			"two.ts": "postMessage(1);",
		};
		expect(await failure(files)).toMatch(/starts a worker itself/);
	});
});
