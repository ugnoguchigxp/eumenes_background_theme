import { join, relative, basename, dirname } from "node:path";
import { mkdirSync, mkdtempSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import sharp from "sharp";
import { source, nextSource, reports, root } from "./build";
import { interval, moments } from "./clock";
import { openFilm, type Session } from "./session";
import { sheets } from "./sheet";
import { encodeMovie } from "./video";
import { filmTools } from "./browser";

export const actions = [
	"validate",
	"frame",
	"inspect",
	"contact",
	"preview",
	"render",
] as const;
export type Action = (typeof actions)[number];
export type Request = {
	action: Action;
	file: string;
	at?: string;
	every?: string;
	last?: boolean;
	from?: string;
	to?: string;
	take?: string;
	takes?: string;
	cache?: boolean;
	width?: number;
};
const asError = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const describe = (e: unknown): string =>
	(e instanceof AggregateError
		? e.errors.map(asError).join("\n")
		: asError(e)
	).replaceAll(root + "/", "");

export class FilmFailure extends Error {
	constructor(
		readonly report: Record<string, unknown>,
		message: string,
	) {
		super(message);
	}
}
async function checkTypes(file: string) {
	if (file.endsWith(".json")) return;
	const proc = Bun.spawn(["bun", "check", "--no-script", file], {
		cwd: root,
		stdout: "pipe",
		stderr: "pipe",
	});
	const [code, out, err] = await Promise.all([
		proc.exited,
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	]);
	if (code) throw new Error(out + err);
}
type FrameInfo = Awaited<ReturnType<Session["frame"]>>["info"];
type Image = FrameInfo & { image: string };
export async function runFilm(
	req: Request,
	signal: AbortSignal,
	log: (line: string) => void = () => {},
) {
	const { action } = req;
	const started = performance.now();
	const file = source(req.file);
	const label =
		basename(file) === "main.ts"
			? basename(dirname(file))
			: basename(file).replace(/\.[^.]+$/, "");
	const parent = join(reports, label);
	mkdirSync(parent, { recursive: true });
	const dir = mkdtempSync(join(parent, `${Date.now()}-`));
	const path = relative(root, dir);
	const report = join(dir, "report.json");
	const files: string[] = [];
	let stage = "validate",
		frame: number | undefined,
		session: Session | undefined;
	const images: Image[] = [];
	const request = { ...req, file: relative(root, file) };
	const replay = [
		"bun",
		"run",
		"film",
		action,
		request.file,
		...Object.entries(request).flatMap(([key, value]) =>
			key === "file" ||
			key === "action" ||
			value === undefined ||
			value === false
				? []
				: value === true
					? ["--" + key]
					: ["--" + key, String(value)],
		),
	];
	const info = {
		request,
		replay,
		revision: "working-tree",
		source: relative(root, file),
		path,
		files,
		images,
	};
	try {
		stage = "build";
		const take = req.take ?? "default";
		session = await openFilm(
			file,
			dir,
			{
				take,
				width: req.width,
				preview: action === "preview",
				cache: Boolean(req.cache),
			},
			signal,
		);
		const s = session;
		const { plan, size, metrics, sources, takes, meta } = s;
		if (
			!Number.isSafeInteger(size.width) ||
			size.width <= 0 ||
			size.height <= 0
		)
			throw new Error("出力寸法が不正です。");
		const details = {
			...info,
			plan,
			size,
			takes,
			meta,
			metrics,
			sources,
			environment: s.environment,
		};
		let video:
			undefined | { first: number; end: number; audio: boolean; ms: number };
		if (action === "validate") {
			stage = "validate";
			await checkTypes(file);
			if ("cuts" in meta)
				for (const path of new Set(
					meta.cuts.map((c) => nextSource(file, c.file)),
				))
					await checkTypes(path);
			stage = "prepare";
			await s.validate();
		} else if (action === "preview" || action === "render") {
			stage = "video";
			if (size.width % 2 || size.height % 2)
				throw new Error("MP4 には偶数の幅と高さが必要です。");
			const { first, end } = interval(plan, req.from, req.to);
			const tools = filmTools();
			if (typeof tools === "string") throw new Error(tools);
			const pcm = join(dir, "audio.pcm"),
				temp = join(dir, "partial.mp4");
			const count = end - first;
			const begin = performance.now();
			try {
				let audio: string | undefined;
				let previous: string | undefined;
				stage = "encode";
				log(`${count} コマを書き出します。`);
				await encodeMovie(
					tools,
					size,
					plan.fps,
					count,
					() => audio,
					temp,
					async (i) => {
						frame = first + i;
						stage = "draw";
						const { rgba, info } = await s.frame(frame);
						if (previous !== info.cut && info.hasSound) {
							stage = "audio";
							audio = await s.audio(pcm, first, end, info.cut, Boolean(audio));
							if (!audio)
								throw new Error(
									"音が必要なカットに音源がありません。" + info.cut,
								);
						}
						previous = info.cut;
						stage = "encode";
						return rgba;
					},
					(n) => {
						if (n % plan.fps === 0 || n === count)
							log(
								`${n}/${count} コマ　残り約${Math.ceil(((performance.now() - begin) * (count - n)) / n / 1000)}秒`,
							);
					},
					signal,
				);
				const name = action + ".mp4";
				signal.throwIfAborted();
				await rename(temp, join(dir, name));
				video = {
					first,
					end,
					audio: Boolean(audio),
					ms: performance.now() - begin,
				};
				files.push(name);
			} finally {
				await Promise.all([pcm, temp].map((p) => rm(p, { force: true })));
			}
		} else {
			stage = "draw";
			const list = req.takes?.split(",") ?? [take];
			if (
				!list.every((x) => x === "default" || takes.includes(x)) ||
				new Set(list).size !== list.length
			)
				throw new Error(
					`候補名を確認してください。default, ${takes.join(", ")}`,
				);
			const indices = moments(
				plan,
				action === "contact" && !req.at && !req.every && !req.last
					? { every: "1", last: true }
					: req,
			);
			const rows: Image[][] = [];
			for (const candidate of list) {
				const row: Image[] = [];
				for (const n of indices) {
					frame = n;
					const { rgba, info } = await s.frame(
						n,
						"cuts" in meta ? undefined : candidate,
					);
					const image = `${rows.length + 1}-${String(n).padStart(6, "0")}.webp`;
					await sharp(rgba, { raw: { ...size, channels: 4 } })
						.webp({ lossless: true })
						.toFile(join(dir, image));
					const tile = { ...info, image };
					row.push(tile);
					images.push(tile);
					files.push(image);
				}
				rows.push(row);
			}
			if (action === "contact")
				files.unshift(...(await sheets(dir, rows, size.width, size.height)));
		}
		stage = "dispose";
		session = undefined;
		await s.dispose();
		signal.throwIfAborted();
		const result = {
			ok: true,
			...details,
			video,
			ms: performance.now() - started,
		};
		await Bun.write(report, JSON.stringify(result, null, 2));
		return result;
	} catch (e) {
		const problem = {
			ok: false,
			...info,
			stage,
			frame,
			error: describe(e),
			skill: stage === "audio" ? "film-sound" : "film-debug",
		};
		await Bun.write(report, JSON.stringify(problem, null, 2));
		throw new FilmFailure(
			problem,
			`${stage}${frame === undefined ? "" : " #" + frame}  ${problem.error}\n${path}/report.json`,
		);
	} finally {
		await session?.dispose().catch(() => {});
	}
}
