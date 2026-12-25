/** Save one close-up per episode to the Studio catalog, using the same player as its playback pages. */
import { chromium, type Browser, type Page } from "@playwright/test";
import { mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
	listEpisodes,
	openEpisode,
	thumbnailPath,
} from "../api/modules/works/episodes";
import { pageOf, turn } from "../shared/making";
import { check, form, registered, type Work } from "../shared/play";
import { repositoryRoot } from "../shared/root";
import { thumbnailMoment } from "./thumbnail-moment";

const SIZE = { width: 640, height: 360 };

async function photograph(tab: Page, work: Work, path: string, root: string) {
	const { faults } = check(work, registered);
	if (faults.length) throw new Error(faults[0]!.why);
	await Bun.write(path, await pageOf(work, root));
	await tab.goto(pathToFileURL(path).href);
	await tab.waitForFunction(() => window.play?.shown(), undefined, {
		timeout: 45_000,
	});
	const tables = await tab.evaluate(() => {
		const { show } = window.play!;
		show.clock.stop(performance.now() / 1000);
		return show.tables().map(({ to, shots, words }) => ({ to, shots, words }));
	});
	const moment = thumbnailMoment(work, tables);
	if (!moment) throw new Error("上演できる場面がありません。");
	const url = await tab.evaluate(
		({ second, width, height }) => {
			const { show, renderer } = window.play!;
			show.resize(width, height, 1);
			if (!show.draw(second)) throw new Error("その時刻の場面を描けません。");
			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			canvas
				.getContext("2d")!
				.drawImage(renderer.domElement, 0, 0, width, height);
			return canvas.toDataURL("image/webp", 0.82);
		},
		{ second: moment.second, ...SIZE },
	);
	if (!url.startsWith("data:image/webp;base64,"))
		throw new Error("WebP に書き出せません。");
	return { ...moment, image: Buffer.from(url.split(",")[1]!, "base64") };
}

const root = repositoryRoot();

type Take = (work: Work) => ReturnType<typeof photograph>;

async function withCamera(run: (take: Take) => Promise<void>) {
	const folder = await mkdtemp(join(tmpdir(), "studio-thumbnails-"));
	let browser: Browser | undefined;
	let leave: (() => void) | undefined;
	try {
		if (process.platform === "darwin") leave = await turn("browser", 2);
		const camera = await chromium.launch({
			args: [
				"--mute-audio",
				"--use-gl=angle",
				process.platform === "darwin"
					? "--use-angle=metal"
					: "--use-angle=swiftshader",
				"--enable-unsafe-swiftshader",
			],
		});
		browser = camera;
		await run(async (work) => {
			const tab = await camera.newPage({
				viewport: { width: 800, height: 600 },
			});
			try {
				return await photograph(tab, work, join(folder, "work.html"), root);
			} finally {
				await tab.close();
			}
		});
	} finally {
		try {
			await browser?.close();
		} finally {
			leave?.();
			await rm(folder, { recursive: true, force: true });
		}
	}
}

async function saveEpisodes(ids: string[]) {
	const episodes = await listEpisodes();
	const selected = ids.length
		? episodes.filter(({ id }) => ids.includes(id))
		: episodes;
	const unknown = ids.filter(
		(id) => !selected.some((episode) => episode.id === id),
	);
	if (unknown.length)
		throw new Error(`エピソードがありません。 ${unknown.join(", ")}`);
	await withCamera(async (take) => {
		for (const { id } of selected) {
			try {
				const work = await openEpisode(id, root);
				if (!work) throw new Error("台本がありません。");
				const { image, second, focused } = await take(work);
				if (!Bun.deepEquals(work, await openEpisode(id, root)))
					throw new Error("撮影中に台本が変わりました。");
				const target = thumbnailPath(id, root);
				const temporary = `${target}.${crypto.randomUUID()}.tmp`;
				try {
					await Bun.write(temporary, image);
					await rename(temporary, target);
				} finally {
					await rm(temporary, { force: true });
				}
				console.log(`${id} ${second.toFixed(1)}秒${focused ? " 寄り" : ""}`);
			} catch (error) {
				console.error(
					`${id} ${error instanceof Error ? error.message : String(error)}`,
				);
				process.exitCode = 1;
			}
		}
	});
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--work") {
	const work = form.parse(await Bun.stdin.json());
	await withCamera(async (take) => {
		const { image } = await take(work);
		await Bun.write(Bun.stdout, image);
	});
} else {
	await saveEpisodes(args);
}
