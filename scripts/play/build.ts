/** Puts a work and all that plays it into one page, which opens without a server. */
import { join } from "node:path";
import type { Work } from "../../src/play";
import type { Track } from "../../src/player";
import { fileNames } from "../../src/props/modelled/load";
import { fileOf, type ModelName, models } from "../../src/props/modelled/plans";
import { carried } from "./worker";

/** All of the page but the work. It takes seconds to make, and does for every work. */
type Frame = {
	text: string;
	inside: Record<string, string>;
	/** What it cannot fetch, without the models of these names. */
	carried(without: readonly string[]): Promise<string>;
};
const frames = new Map<string, Promise<Frame>>();

async function frameOf(root: string): Promise<Frame> {
	const [play, people] = ["scripts/play", "scripts/people"].map((folder) =>
		join(root, folder),
	) as [string, string];
	const [built, licence, model, text] = await Promise.all([
		Bun.build({
			entrypoints: [join(play, "page.ts")],
			target: "browser",
			minify: true,
		}),
		Bun.file(join(people, "GNM-LICENSE.txt")).text(),
		Bun.file(join(people, "people.bin")).bytes(),
		Bun.file(join(play, "page.html")).text(),
	]);
	const code = await built.outputs[0]!.text();
	return {
		text,
		inside: {
			"<!--licence-->": `The people here are made with data of Google's GNM (https://github.com/google/gnm), changed: fewer corners,
rounded numbers, each eye moved as one with its lids, middling faces taken out of its generator. Its licence:

${licence}`,
			"<!--model-->": Buffer.from(Bun.gzipSync(model, { level: 9 })).toString(
				"base64",
			),
			"/*code*/": code.replaceAll("</script", "<\\/script"),
		},
		carried: (without) => carried(root, code, without),
	};
}

/** The models that a work is drawn with. (One with faults has a page as well, which lists them: it may be anything.) */
function modelsIn(work: unknown): string[] {
	const { props } = Object(work) as { props?: unknown };
	if (!Array.isArray(props)) return [];
	return props.flatMap((it: unknown) => {
		const { prop, values } = Object(it) as { prop?: unknown; values?: unknown };
		return typeof prop === "string" && Object.hasOwn(models, prop)
			? [fileOf(prop as ModelName, Object(values) as Record<string, unknown>)]
			: [];
	});
}

/** `root` is the folder of this repository. Without a `track` nothing is heard. */
export async function pageOf(
	work: Work,
	root: string,
	track?: Track,
): Promise<string> {
	let frame = frames.get(root);
	if (!frame) {
		frame = frameOf(root);
		frames.set(root, frame);
		// (What failed once may not fail again.)
		frame.catch(() => frames.delete(root));
	}
	const { text, inside, carried } = await frame;
	const used = modelsIn(work);
	const without = fileNames
		.filter((name) => !used.includes(name))
		.map((name) => `${name}.glb`);
	const written = (it: unknown) =>
		JSON.stringify(it).replaceAll("<", "\\u003c");
	const all: Record<string, string> = {
		...inside,
		"/*worker*/": await carried(without),
		"<!--work-->": written(work),
		"<!--track-->": written(track ?? null),
	};
	// (All at once: what is put in may have such a sign in it itself.)
	return text.replace(/<!--\w+-->|\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
