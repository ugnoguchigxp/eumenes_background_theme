import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	VIDEO_FPS,
	videoRunning,
	watchPath,
	type VideoInfo,
	type VideoJob,
	type VideoKind,
	type VideoOrientation,
} from "@shared/schemas/videos";
import { ApiStatusError } from "../api";
import {
	downloadVideo,
	makeVideo,
	stopVideo,
	videoInfoOf,
	videoStatus,
} from "../domains/videos/server";

const labels = { wide: "通常（16:9）", portrait: "ショート（9:16）" };
const states = {
	queued: "順番を待っています…",
	preparing: "舞台と音を用意しています…",
	drawing: "コマを描いています…",
	checking: "MP4 を確認しています…",
	done: "書き出しが完了しました。",
	failed: "書き出しに失敗しました。",
	canceled: "書き出しを中止しました。",
};
const message = (error: Error) =>
	error instanceof ApiStatusError
		? error.problem.message
		: "サーバーにつながりません。";

export function VideoView({
	kind,
	id,
	stamp,
}: {
	kind: VideoKind;
	id: string;
	stamp?: string;
}) {
	const queries = useQueryClient();
	const key = ["video", kind, id];
	const info = useQuery({
		queryKey: key,
		queryFn: () => videoInfoOf(kind, id),
	});
	const last = info.data?.job;
	const progress = useQuery({
		queryKey: ["video-job", last?.id],
		queryFn: () => videoStatus(last!.id),
		initialData: last,
		enabled: last !== undefined,
		refetchInterval: ({ state }) =>
			state.data && videoRunning(state.data) ? 1000 : false,
	});
	const keep = (job: VideoJob) => {
		queries.setQueryData(["video-job", job.id], job);
		queries.setQueryData<VideoInfo>(key, (old) => old && { ...old, job });
	};
	const make = useMutation({
		mutationFn: (orientation: VideoOrientation) =>
			makeVideo(kind, id, stamp ?? info.data!.stamp, orientation),
		onSuccess: keep,
	});
	const stop = useMutation({ mutationFn: stopVideo, onSuccess: keep });
	const job = progress.data;
	const running = job !== undefined && videoRunning(job);
	const problem =
		stamp && info.data && stamp !== info.data.stamp
			? "作品が変わりました。再生画面を開き直してから書き出してください。"
			: info.data?.problem;
	const error = info.error ?? make.error ?? stop.error ?? progress.error;
	return (
		<main className="works video-export">
			<nav className="tools" aria-label="移動">
				<a className="tool" href={watchPath(kind, id)}>
					再生画面に戻る
				</a>
				<Link className="tool" to="/">
					メニューに戻る
				</Link>
			</nav>
			<header>
				<h1>動画に書き出す</h1>
				{info.data && (
					<p>
						{info.data.title} ・{" "}
						{info.data.version === undefined
							? "元の台本"
							: `第${info.data.version}版`}
					</p>
				)}
			</header>
			{info.isPending && <p role="status">作品を確認しています…</p>}
			{error && (
				<p className="faults" role="alert">
					{message(error)}
				</p>
			)}
			{problem && (
				<p className="faults" role="alert">
					{problem}
				</p>
			)}
			{info.data && !problem && (
				<section className="video-section" aria-label="出力設定">
					<p>MP4 ・ {VIDEO_FPS} fps</p>
					{info.data.missingVoices > 0 && (
						<p className="hint">
							声が未作成の台詞が{info.data.missingVoices}件あります。
						</p>
					)}
					{info.data.missingSounds.length > 0 && (
						<p className="hint">
							未作成の音があります（{info.data.missingSounds.join("、")}）。
						</p>
					)}
					<div className="tools">
						<button
							className="primary"
							type="button"
							disabled={running || make.isPending}
							onClick={() => make.mutate("wide")}
						>
							{labels.wide}で書き出す
						</button>
						<button
							type="button"
							disabled={running || make.isPending}
							onClick={() => make.mutate("portrait")}
						>
							{labels.portrait}で書き出す
						</button>
					</div>
				</section>
			)}
			{job && (
				<section className="video-section" aria-label="書き出し状況">
					{(job.version !== info.data?.version ||
						job.title !== info.data?.title) && (
						<p className="hint">
							{job.title} ・{" "}
							{job.version === undefined ? "元の台本" : `第${job.version}版`}
						</p>
					)}
					<p role="status">
						{labels[job.orientation]}　{job.message ?? states[job.state]}
					</p>
					{running && (
						<>
							<progress
								aria-label="動画の書き出し"
								max={job.total || 1}
								value={job.total ? job.frames : undefined}
							/>
							{job.total > 0 && (
								<p className="hint">
									{job.frames} / {job.total} コマ
								</p>
							)}
							<div className="tools">
								<button
									type="button"
									disabled={stop.isPending}
									onClick={() => stop.mutate(job.id)}
								>
									中止する
								</button>
							</div>
						</>
					)}
					{job.state === "done" && (
						<a className="tool primary" href={downloadVideo(job.id)}>
							MP4 を保存
						</a>
					)}
				</section>
			)}
		</main>
	);
}
