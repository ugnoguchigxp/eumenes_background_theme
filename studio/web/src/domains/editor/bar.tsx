/** What is above the work: its title, whether it is saved, back and forward, and what becomes of it. */
import { Link, useBlocker } from "@tanstack/react-router";
import { ChevronLeft, History as Clock, Redo2, Undo2 } from "lucide-react";
import { useState } from "react";
import { happens } from "@shared/play";
import { Dialog } from "../../components/ui/dialog";
import { useEditing, useEditor } from "./context";
import { Export } from "./export";
import { History } from "./history";

export function Bar() {
	const { session } = useEditor();
	const { judged, saved, doing, cut } = useEditing();
	const [history, setHistory] = useState(false);
	const [exported, setExported] = useState(false);
	const { title } = judged.work;
	const locked = doing === "going" || doing === "asking";
	const wrong = judged.faults.length;
	const unready = wrong
		? `間違いが${wrong}つあります。直すと使えます。`
		: happens(judged.work)
			? undefined
			: "まだ何も起きない作品です。";
	const state = cut
		? "サーバーにつながりません"
		: doing === "asking"
			? "AI が書いています"
			: doing === "saving" || session.unsaved()
				? "保存しています"
				: "保存しました";
	return (
		<header className="bar">
			<Link to="/" className="back">
				<ChevronLeft className="icon" aria-hidden="true" />
				作品一覧
			</Link>
			<input
				aria-label="作品の題"
				className="title"
				maxLength={60}
				placeholder="題がありません"
				value={title}
				disabled={locked}
				onChange={(event) =>
					session.type(undefined, { title: event.target.value })
				}
				onBlur={session.settle}
			/>
			<span className="state" role="status" data-cut={cut}>
				{state}
			</span>
			<button
				type="button"
				className="icon-button"
				aria-label="取り消す"
				title="取り消す"
				disabled={locked || !(saved.before || session.unsaved())}
				onClick={() => void session.goTo("before")}
			>
				<Undo2 className="icon" aria-hidden="true" />
			</button>
			<button
				type="button"
				className="icon-button"
				aria-label="やり直す"
				title="やり直す"
				disabled={locked || !saved.after}
				onClick={() => void session.goTo("after")}
			>
				<Redo2 className="icon" aria-hidden="true" />
			</button>
			<button type="button" className="tool" onClick={() => setHistory(true)}>
				<Clock className="icon" aria-hidden="true" />
				履歴
			</button>
			<a className="tool" href={`/api/works/${saved.id}/file`} download>
				JSON
			</a>
			{unready ? (
				<span className="unready" title={unready}>
					{unready}
				</span>
			) : (
				<>
					<a
						className="tool"
						href={`/works/${saved.id}/play`}
						target="_blank"
						rel="noreferrer"
					>
						見る
					</a>
					<button
						type="button"
						className="tool primary"
						disabled={locked}
						onClick={() => setExported(true)}
					>
						HTML に書き出す
					</button>
				</>
			)}
			<History open={history} onClose={() => setHistory(false)} />
			<Export open={exported} onClose={() => setExported(false)} />
		</header>
	);
}

/** Asks whoever goes to another page, if what they did could not be saved. */
export function Leaving() {
	const { session } = useEditor();
	const { status, proceed, reset } = useBlocker({
		shouldBlockFn: async () => !(await session.sent()),
		// (For the browser's own ways out ./context.tsx sees to it.)
		enableBeforeUnload: false,
		withResolver: true,
	});
	return (
		<Dialog
			open={status === "blocked"}
			onClose={() => reset?.()}
			title="まだ保存できていません"
			closeLabel="ここに残る"
			actions={
				<>
					<button type="button" onClick={reset}>
						ここに残る
					</button>
					<button type="button" className="danger" onClick={proceed}>
						保存せずに移る
					</button>
				</>
			}
		>
			<p>
				サーバーにつながらないため、最後の直しが残っています。ここに残ると、つながりしだい保存します。
			</p>
		</Dialog>
	);
}

/** What was done, or why it was not. */
export function Told() {
	const { session } = useEditor();
	const { told, changed, saved, doing } = useEditing();
	if (!told) return null;
	const { text, wrong, without } = told;
	return (
		<div
			className="told-bar"
			data-wrong={wrong}
			role={wrong ? "alert" : "status"}
		>
			<p>
				{text}
				{without && without.length > 0 && (
					<> 用意が無くてできなかった物：{without.join("、")}</>
				)}
			</p>
			{!wrong && changed.length > 0 && saved.before && (
				<button
					type="button"
					disabled={doing !== "nothing"}
					onClick={() => void session.goTo("before")}
				>
					取り消す
				</button>
			)}
			<button type="button" onClick={session.quiet}>
				閉じる
			</button>
		</div>
	);
}
