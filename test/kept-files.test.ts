/**
 * Git has only what cannot be made again and what is shown (AGENTS.md, 「作った物の置き場所」). A picture, a film, a sound,
 * a model or a report that lies anywhere else is one that somebody forgot: it belongs into verification-reports.
 */
import { expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const root = join(import.meta.dir, "..");
/** Where such files may lie, by what they are. */
const places: Readonly<Record<string, readonly string[]>> = {
	".blend": ["scripts/*/*"],
	".mp3": [
		"scripts/play/{,tales/}*/{,voices/}*",
		"scripts/sound/samples/**",
		"{works,examples/film}/**",
	],
	".svg": ["scripts/stage-props/*", "studio/web/**"],
	".bin": ["scripts/people/people.bin", "src/**/assets/**"],
	".html": ["scripts/*/*", "studio/web/*"],
	".wav": ["{works,examples/film}/**"],
};
const used = ["src/**/assets/**", "studio/web/**", "{works,examples/film}/**"];
for (const it of ["webp", "png", "jpg", "jpeg"])
	Object.assign(places, { [`.${it}`]: ["docs/images/**", ...used] });
// (Of the finished models in `models`, only they themselves: pictures of them are to look at once.)
for (const it of ["glb", "gz"])
	Object.assign(places, { [`.${it}`]: ["models/*/*", ...used] });
/** What nobody keeps, wherever it lies. */
const never =
	/\.(?:log|bak|tmp|mp4|mov|webm|gif|bmp|tiff?|exr|hdr|avif|opus|zip|tgz|patch|npy|npz|fbx|obj|ply|stl|usd[acz]?|sqlite|db)$|\.blend[\d@]/i;
/** Bytes. GitHub warns of 50 MB, and none that is kept comes near to this. */
const MOST = 20_000_000;

test("git gets no leavings", async () => {
	// (What is not added yet as well: that is when it is easily put elsewhere.)
	const run = Bun.spawn(
		["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
		{ cwd: root, stdout: "pipe" },
	);
	const files = (await new Response(run.stdout).text())
		.split("\0")
		.filter((it) => it && existsSync(join(root, it)));
	expect(await run.exited).toBe(0);
	expect(files.length).toBeGreaterThan(100);
	const strays = files.filter((file) => {
		const own = places[extname(file).toLowerCase()];
		return (
			never.test(file) ||
			(own && !own.some((it) => new Bun.Glob(it).match(file))) ||
			statSync(join(root, file)).size > MOST
		);
	});
	expect(strays).toEqual([]);
});
