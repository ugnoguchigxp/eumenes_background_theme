/** Puts a work and all that plays it into one page, which opens without a server. */
import { join } from "node:path";
import type { Work } from "../../src/play";
import type { Track } from "../../src/player";
import { heldFiles } from "../../src/parts/household/held-files";
import { kitchenFiles } from "../../src/parts/household/kitchen-files";
import { fileNames } from "../../src/props/modelled/load";
import { fileOf, type ModelName, models } from "../../src/props/modelled/plans";
import { fileNames as inKitchen } from "../../src/stages/kitchen/layout";
import type { WordedValues } from "../../src/algorithms/values";
import { stations, type StationStage } from "../../src/stages/station/plan";
import { made } from "./made";
import { carried } from "./worker";

/** All of the page but the work. It takes seconds to make, and does for every work. */
type Frame = {
	text: string;
	inside: Record<string, string>;
	/** What it cannot fetch, without the models of these names, and with the letters for these words. */
	carried(without: readonly string[], words: string): Promise<string>;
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
		carried: (without, words) => carried(root, code, without, words),
	};
}

/** What draws the cart is a model of its own (../../src/props/goats). */
const drawing = ["goats"];
/** All the models that a page may have with it. */
const names: readonly string[] = [
	...fileNames,
	...Object.keys({ ...kitchenFiles, ...heldFiles }),
	...drawing,
];

/** The models that a work is drawn with. (One with faults has a page as well, which lists them: it may be anything.) */
const each = (all: unknown) =>
	(Array.isArray(all) ? all : []).map(
		(it: unknown) => Object(it) as Record<string, unknown>,
	);
function modelsIn(work: unknown): string[] {
	const { props, scenes } = Object(work) as Record<string, unknown>;
	return [
		...each(props).flatMap(({ prop, values }) => {
			if (typeof prop !== "string") return [];
			if (Object.hasOwn(models, prop))
				return [
					fileOf(prop as ModelName, Object(values) as Record<string, unknown>),
					...(prop === "goatcart" ? drawing : []),
				];
			const file = Object.hasOwn(made, prop) && made[prop]!.make.file;
			return file ? [file] : [];
		}),
		...(each(scenes).some(({ stage }) => stage === "kitchen") ? inKitchen : []),
	];
}

/** All that is written on its things and on the signs of its stages, one after the other. */
function wordsIn(work: unknown) {
	const { props, stages } = Object(work) as Record<string, unknown>;
	const among = (of: WordedValues = {}, values: unknown) =>
		Object.entries(Object(values) as Record<string, unknown>)
			.filter(([name]) => Object.hasOwn(of, name) && "longest" in of[name]!)
			.map(([, given]) => String(given));
	return [
		...each(props).flatMap(({ prop, values }) =>
			typeof prop === "string" && Object.hasOwn(made, prop)
				? among(made[prop]!.make.values, values)
				: [],
		),
		...each(Object.values(Object(stages) as object)).flatMap(
			({ like, values }) =>
				typeof like === "string" && Object.hasOwn(stations, like)
					? among(stations[like as StationStage].values, values)
					: [],
		),
	].join("");
}

/** `root` is the repository. `header` is the hosting application's HTML, when opened from an application. */
export async function pageOf(
	work: Work,
	root: string,
	track?: Track,
	header = "",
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
	const without = names
		.filter((name) => !used.includes(name))
		.map((name) => `${name}.glb`);
	const written = (it: unknown) =>
		JSON.stringify(it).replaceAll("<", "\\u003c");
	const all: Record<string, string> = {
		...inside,
		"<!--header-->": header,
		"/*worker*/": await carried(without, wordsIn(work)),
		"<!--work-->": written(work),
		"<!--track-->": written(track ?? null),
	};
	// (All at once: what is put in may have such a sign in it itself.)
	return text.replace(/<!--\w+-->|\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
