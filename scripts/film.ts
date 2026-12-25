import { parseArgs } from "node:util";
import { catalog, guide, guides, sample } from "./film/catalog";
import { filmTools } from "./film/browser";
import {
	actions,
	describe,
	runFilm,
	type Action,
	FilmFailure,
} from "./film/run";

const help = `bun run film <操作> [対象] [オプション] [--json]
  guide [film-名前]      作業別の手引き。指定なしで一覧と動画出力環境
  catalog [検索語]       素材名・説明から実装と使用例を探す
  sample things/mug     既製品か魔法の見本を描く
  validate 作品           型・素材・設定と描画準備を検査
  frame | inspect 作品    [--at 7.5] [--last] 画像とコマの観測値
  contact 作品            [--at 0,1.5 | --every 1] [--last] [--takes off,soft]
  preview | render 作品   [--from 5 --to 10] 末尾を含まない秒区間のMP4
作品は main.ts または台本.json。候補は --take 名前、出力幅は --width 960。
--cache は同じ依存・描画条件のコマを再利用し、同じ命令で中断から再開。`;
const abort = new AbortController();
const cancel = () => abort.abort();
process.once("SIGINT", cancel);
process.once("SIGTERM", cancel);
const range = { from: { type: "string" }, to: { type: "string" } } as const;
async function main() {
	const {
		values,
		positionals: [action, input, ...more],
	} = parseArgs({
		args: process.argv.slice(2),
		allowPositionals: true,
		options: {
			help: { type: "boolean", short: "h" },
			json: { type: "boolean" },
			at: { type: "string" },
			every: { type: "string" },
			last: { type: "boolean" },
			take: { type: "string" },
			takes: { type: "string" },
			...range,
			width: { type: "string" },
			cache: { type: "boolean" },
		},
	});
	const { help: show, json, width, ...rest } = values;
	function print(data: unknown, text: string) {
		console.log(json ? JSON.stringify(data) : text);
	}
	if (!action || show) return print({ help }, help);
	if (more.length) throw new Error("対象は1つだけ指定してください。");
	const allowed = ["json", "help"];
	if (actions.includes(action as Action)) {
		allowed.push("width", "take", "cache");
		if (["preview", "render"].includes(action))
			allowed.push(...Object.keys(range));
		if (["frame", "inspect", "contact"].includes(action))
			allowed.push("at", "last");
		if (action === "contact") allowed.push("every", "takes");
	}
	for (const k of Object.keys(values))
		if (!allowed.includes(k))
			throw new Error(`${action} では --${k} を使えません。`);
	if (action === "guide") {
		if (input) {
			const s = guide(input);
			return print(s, s.body);
		}
		const skills = guides(),
			tools = filmTools(),
			video =
				typeof tools === "string" ? tools : "Chromium / FFmpeg / ffprobe OK";
		return print(
			{ video, skills },
			[
				video,
				...skills.map((s) => s.name + "  " + s.description + "  " + s.path),
			].join("\n"),
		);
	}
	if (action === "catalog") {
		const list = catalog(input);
		return print(
			list,
			list
				.map((s) =>
					[
						s.name + "  " + s.source + "  " + s.description,
						s.symbols.join(", "),
						s.skill,
						...s.usage,
						s.command,
					]
						.filter(Boolean)
						.join("\n  "),
				)
				.join("\n") ||
				"該当なし。検索語を短くするか film-extend を参照してください。",
		);
	}
	if (!input) throw new Error(help);
	if (action === "sample") {
		const files = await sample(input, abort.signal);
		return print({ ok: true, files }, files.join("\n"));
	}
	if (!actions.includes(action as Action)) throw new Error(help);
	if ((rest.take && rest.takes) || (rest.at && rest.every))
		throw new Error(
			"併用できないオプションがあります。--help を確認してください。",
		);
	const result = await runFilm(
		{
			action: action as Action,
			file: input,
			...rest,
			width: width === undefined ? undefined : Number(width),
		},
		abort.signal,
		console.error,
	);
	const { path, plan, metrics } = result;
	const summary = `${plan.total}コマ・${plan.fps}fps　描画 ${metrics.drawn}　再利用 ${metrics.reused}　${Math.round(result.ms)}ms`;
	print(
		result,
		[
			summary,
			...(action === "inspect" ? [JSON.stringify(result.images, null, 2)] : []),
			...[...result.files, "report.json"].map((f) => path + "/" + f),
		].join("\n"),
	);
}
try {
	await main();
} catch (error) {
	const message = describe(error);
	if (process.argv.includes("--json"))
		console.log(
			JSON.stringify(
				error instanceof FilmFailure
					? error.report
					: { ok: false, error: message, skill: "film-debug" },
			),
		);
	else console.error(message);
	process.exitCode = abort.signal.aborted ? 130 : 1;
} finally {
	process.off("SIGINT", cancel);
	process.off("SIGTERM", cancel);
}
