import type { Edit, Film } from "../../film/types";
export type Meta = Omit<Film, "create" | "subtitle" | "validate"> | Edit;

/** Decimal seconds are converted before quantization so 0.29 at 100fps lands on frame 29. */
function decimal(text: string) {
	const m = /^(\d+)(?:\.(\d+))?$/.exec(text);
	if (!m || text.length > 50) throw new Error(`秒数が不正です。${text}`);
	const base = 10n ** BigInt(m[2]?.length ?? 0);
	return { n: BigInt(m[1]! + (m[2] ?? "")), base };
}
function ticks(text: string, fps: number, up: boolean) {
	const value = decimal(text),
		base = value.base,
		n = value.n * BigInt(fps);
	return Number((n + (up ? base - 1n : 0n)) / base);
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
export function plan(meta: Meta) {
	const { size, fps } = meta;
	if (
		!positive(fps) ||
		fps > 48000 ||
		!Array.isArray(size) ||
		size.length !== 2 ||
		size.some((n) => !positive(n))
	)
		throw new Error("画面の幅・高さと fps は正の整数で指定してください。");
	let total = 0;
	if ("cuts" in meta) {
		const names = new Set<string>();
		for (const c of meta.cuts) {
			if (
				!c.name ||
				!c.file ||
				names.has(c.name) ||
				!positive(c.frames) ||
				!positive((c.offset ?? 0) + 1)
			)
				throw new Error(
					`カット名、長さ、開始コマを確認してください。${c.name}`,
				);
			total += c.frames;
			names.add(c.name);
		}
	} else {
		if (
			!Number.isSafeInteger(meta.seed) ||
			!Number.isFinite(meta.duration) ||
			meta.duration <= 0
		)
			throw new Error("seed は整数、duration は正の秒数です。");
		total = ticks(String(meta.duration), fps, true);
	}
	if (!positive(total)) throw new Error("作品のコマ数が不正です。");
	return {
		width: size[0],
		height: size[1],
		fps,
		total,
		duration: "cuts" in meta ? undefined : meta.duration,
	};
}
export type Plan = ReturnType<typeof plan>;
function limit(p: Plan) {
	if (p.duration !== undefined) return decimal(String(p.duration));
	return { n: BigInt(p.total), base: BigInt(p.fps) };
}
function beyond(p: Plan, text: string, inclusive: boolean) {
	const a = decimal(text),
		b = limit(p);
	const d = a.n * b.base - b.n * a.base;
	return inclusive ? d > 0n : d >= 0n;
}
export function interval(p: Plan, from = "0", to?: string) {
	const first = ticks(from, p.fps, true),
		end = to === undefined ? p.total : ticks(to, p.fps, true);
	if (
		end > p.total ||
		first >= end ||
		(to !== undefined && beyond(p, to, true))
	)
		throw new RangeError(`区間は空か作品の範囲外です。全${p.total}コマ`);
	return { first, end };
}
export function moments(
	p: Plan,
	options: { at?: string; every?: string; last?: boolean },
) {
	const { at, every, last } = options;
	const indices = new Set<number>();
	if (at !== undefined)
		for (const t of at.split(",")) {
			if (beyond(p, t, false))
				throw new RangeError(
					`${t} 秒は範囲外です。終端の直前を見るには --last を使ってください。`,
				);
			indices.add(ticks(t, p.fps, false));
		}
	if (every !== undefined) {
		const step = ticks(every, p.fps, false);
		if (step < 1)
			throw new RangeError("--every は1コマ以上の間隔にしてください。");
		// Use the original decimal interval, avoiding drift when the step isn't an integer.
		const { n, base } = decimal(every),
			end = limit(p);
		for (let t = 0n; t * end.base < end.n * base; t += n)
			indices.add(Number((t * BigInt(p.fps)) / base));
	}
	if (last) indices.add(p.total - 1);
	if (!indices.size) indices.add(0);
	if ([...indices].some((n) => n >= p.total))
		throw new RangeError(
			`作品の範囲外です。最終コマは ${p.total - 1} 番です。`,
		);
	return [...indices];
}
export const sampleAt = (frame: number, fps: number) =>
	Number((BigInt(frame) * 48000n) / BigInt(fps));
