import { relative } from "node:path";
import { open } from "node:fs/promises";
import { root, nextSource } from "./build";
import { openBrowser, type Loaded } from "./browser";
import { cacheOf } from "./cache";
import { sampleAt, type Plan } from "./clock";

type Part = {
	name: string;
	file: string;
	take: string;
	first: number;
	end: number;
	offset: number;
};
type Options = {
	take: string;
	preview: boolean;
	width?: number;
	cache: boolean;
};
function same(a: Plan, b: Plan) {
	if (a.fps !== b.fps || a.width !== b.width || a.height !== b.height)
		throw new Error("各カット・候補の寸法と fps を揃えてください。");
}
export async function openFilm(
	file: string,
	dir: string,
	options: Options,
	signal: AbortSignal,
) {
	const browser = await openBrowser(dir, signal);
	let current: Loaded | undefined;
	async function dispose() {
		try {
			await current?.dispose();
		} finally {
			await browser.dispose();
		}
	}
	try {
		const first = await browser.load(file);
		current = first;
		const initial = await first.info(options.take);
		const { meta, takes, plan } = initial;
		const { fps, total } = plan;
		const width =
			options.width ??
			(options.preview
				? Math.max(2, Math.round(plan.width / 4) * 2)
				: plan.width);
		const height =
			width === plan.width
				? plan.height
				: Math.max(2, Math.round((plan.height * width) / plan.width / 2) * 2);
		const size = { width, height };
		let at = 0;
		const parts: Part[] =
			"cuts" in meta
				? meta.cuts.map((c) => {
						const first = at;
						at += c.frames;
						return {
							name: c.name,
							file: c.file,
							take: c.take ?? "default",
							first,
							end: at,
							offset: c.offset ?? 0,
						};
					})
				: [
						{
							name: "main",
							file,
							take: options.take,
							first: 0,
							end: total,
							offset: 0,
						},
					];
		const sources = [
			{
				source: relative(root, file),
				hash: first.hash,
				buildMs: first.buildMs,
				loadMs: first.loadMs,
			},
		];
		const metrics = {
			drawn: 0,
			reused: 0,
			prepareMs: 0,
			readMs: 0,
			firstFrameMs: 0,
			drawMs: 0,
			transferMs: 0,
			audioMs: 0,
			peakRssBytes: process.memoryUsage.rss(),
		};
		let selected: Part | undefined;
		let localTotal = 0;
		let cache: ReturnType<typeof cacheOf> | undefined;
		const seen = new Map<string, string>();
		async function select(part: Part, take?: string) {
			signal.throwIfAborted();
			if (selected === part && (!take || take === part.take)) return current!;
			if (take) part.take = take;
			const path = "cuts" in meta ? nextSource(file, part.file) : file;
			if (current!.file !== path) {
				const old = current!;
				current = undefined;
				await old.dispose();
				current = await browser.load(path);
				const { hash, buildMs, loadMs } = current;
				if (seen.has(path) && seen.get(path) !== hash)
					throw new Error(`実行中に素材が変わりました。${part.file}`);
				seen.set(path, hash);
				sources.push({ source: relative(root, path), hash, buildMs, loadMs });
			}
			const info =
				current === first && part.take === options.take
					? initial
					: await current!.info(part.take);
			if ("cuts" in info.meta)
				throw new Error("入れ子の編集リストは使えません。");
			same(plan, info.plan);
			localTotal = info.plan.total;
			if (
				localTotal < part.end - part.first + part.offset ||
				(!("cuts" in meta) && localTotal !== plan.total)
			)
				throw new Error(`カットの長さを確認してください。${part.name}`);
			selected = part;
			cache = options.cache
				? cacheOf(current!, part.take, width, height)
				: undefined;
			return current!;
		}
		async function start(work: Loaded, part: Part) {
			const before = work.preparedMs;
			const audible = await work.start(part.take, width, height);
			metrics.prepareMs += work.preparedMs - before;
			return audible;
		}
		return {
			plan,
			size,
			takes,
			environment: first.environment,
			meta,
			metrics,
			sources,
			dispose,
			async validate() {
				for (const part of parts) await start(await select(part), part);
			},
			async frame(frame: number, take?: string) {
				const part = parts.find((c) => c.first <= frame && frame < c.end);
				if (!part) throw new RangeError(`コマ ${frame} が範囲外です。`);
				const before = performance.now();
				const work = await select(part, take);
				const index = frame - part.first + part.offset;
				let data = await cache?.read(index);
				const reused = Boolean(data);
				if (!data) {
					await start(work, part);
					const drawStart = performance.now();
					data = await work.draw(index);
					metrics.drawMs += data.ms;
					metrics.transferMs += Math.max(
						0,
						performance.now() - drawStart - data.ms,
					);
					await cache?.put(data);
					metrics.drawn++;
				} else metrics.reused++;
				const { bytes, ...local } = data;
				const rgba = Bun.inflateSync(bytes);
				if (rgba.length !== width * height * 4)
					throw new Error("コマの容量が一致しません。");
				const elapsed = performance.now() - before;
				metrics.peakRssBytes = Math.max(
					metrics.peakRssBytes,
					process.memoryUsage.rss(),
				);
				metrics.readMs += elapsed;
				if (!metrics.firstFrameMs) metrics.firstFrameMs = elapsed;
				return {
					rgba,
					info: {
						...local,
						frame,
						time: frame / fps,
						localFrame: index,
						cut: part.name,
						source: relative(root, work.file),
						take: part.take,
						reused,
					},
				};
			},
			/** Trim the full mix in samples, preserving cues that began before the requested interval. */
			async audio(
				path: string,
				from: number,
				to: number,
				cut?: string,
				append = false,
			) {
				const since = performance.now();
				const out = await open(path, append ? "r+" : "wx");
				let audible = false;
				try {
					const zero = sampleAt(from, fps);
					if (!append) await out.truncate((sampleAt(to, fps) - zero) * 8);
					for (const part of parts) {
						if (cut !== undefined && part.name !== cut) continue;
						const a = Math.max(from, part.first),
							b = Math.min(to, part.end);
						if (a >= b) continue;
						const work = await select(part);
						if (!(await start(work, part))) continue;
						audible = true;
						const local = sampleAt(a - part.first + part.offset, fps);
						const count = Math.min(
							sampleAt(b, fps) - sampleAt(a, fps),
							sampleAt(localTotal, fps) - local,
						);
						let pos = (sampleAt(a, fps) - zero) * 8;
						await work.audio(localTotal, fps, local, count, async (bytes) => {
							let written = 0;
							while (written < bytes.length) {
								const { bytesWritten } = await out.write(
									bytes,
									written,
									bytes.length - written,
									pos,
								);
								if (!bytesWritten) throw new Error("音声を保存できません。");
								written += bytesWritten;
								pos += bytesWritten;
							}
						});
					}
					return audible ? path : undefined;
				} finally {
					await out.close();
					metrics.audioMs += performance.now() - since;
				}
			},
		};
	} catch (e) {
		await dispose().catch(() => {});
		throw e;
	}
}
export type Session = Awaited<ReturnType<typeof openFilm>>;
