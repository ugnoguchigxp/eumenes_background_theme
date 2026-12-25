/** What is above the work: its title, whether it is saved, back and forward, and what becomes of it. */
import { Link, useBlocker } from "@tanstack/react-router";
import { ChevronLeft, History as Clock, Redo2, Undo2 } from "lucide-react";
import { useState } from "react";
import { happens } from "@shared/play";
import { Dialog } from "../../components/ui/dialog";
import { saveWork } from "../works/server";
import { useEditing, useEditor } from "./context";
import { Export } from "./export";
import { History } from "./history";
import { Mending } from "./mending";

/** `onGo` is told of a part of the work that is to be put right, by its id. */
export function Bar({ onGo }: { onGo: (id: string) => void }) {
	const { session } = useEditor();
	const { judged, saved, doing, cut } = useEditing();
	const [history, setHistory] = useState(false);
	const [exported, setExported] = useState(false);
	const [mending, setMending] = useState(false);
	const { title } = judged.work;
	const locked = doing === "going" || doing === "asking";
	const wrong = judged.faults.length;
	const state = cut
		? "サーバーにつながりません"
		: doing === "asking"
			? "AI が書いています"
			: doing === "saving" || session.unsaved()
				? saved.draft
					? "下書きを保存しています"
					: "保存しています"
				: saved.draft
					? "下書きを保存しました"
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
			{saved.draft && (
				<button
					type="button"
					className="tool primary"
					disabled={locked}
					onClick={() => void session.save(() => saveWork(saved.id))}
				>
					作品一覧に保存
				</button>
			)}
			{wrong ? (
				<button
					type="button"
					className="unready"
					disabled={locked}
					onClick={() => setMending(true)}
				>
					間違いが{wrong}つあります。直すと使えます。
				</button>
			) : !happens(judged.work) ? (
				<span className="unready">まだ何も起きない作品です。</span>
			) : (
				<>
					<a
						className="tool"
						href={`/works/${saved.id}/play`}
						onClick={(event) => {
							if (
								!session.unsaved() ||
								event.metaKey ||
								event.ctrlKey ||
								event.shiftKey ||
								event.altKey
							)
								return;
							event.preventDefault();
							const href = event.currentTarget.href;
							void session.sent().then((saved) => {
								if (saved) window.location.assign(href);
							});
						}}
					>
						見る
					</a>
					<button
						type="button"
						className={saved.draft ? "tool" : "tool primary"}
						disabled={locked}
						onClick={() => setExported(true)}
					>
						HTML に書き出す
					</button>
				</>
			)}
			<Mending open={mending} onClose={() => setMending(false)} onGo={onGo} />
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
