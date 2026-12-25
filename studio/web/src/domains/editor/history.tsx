import { useQuery } from "@tanstack/react-query";
import type { Maker } from "@shared/schemas/works";
import { Dialog } from "../../components/ui/dialog";
import { versionsOf } from "../works/server";
import { useEditing, useEditor } from "./context";

const makers: Record<Maker, string> = {
	person: "画面",
	ai: "AI",
	mcp: "外のアプリ",
};
const when = new Intl.DateTimeFormat("ja-JP", {
	dateStyle: "short",
	timeStyle: "medium",
});

/** All versions of a work. Going to one leaves the others where they are. */
export function Versions({
	id,
	revision,
	locked,
	onGo,
}: {
	id: string;
	/** Another with each change: they are read again. */
	revision: number;
	locked: boolean;
	onGo: (version: number) => void;
}) {
	const { data, error } = useQuery({
		queryKey: ["versions", id, revision],
		queryFn: () => versionsOf(id),
	});
	return (
		<>
			{error && <p role="alert">履歴を読めませんでした。</p>}
			<ol className="versions">
				{data?.versions.map(({ id, by, says, madeAt }) => (
					<li key={id} data-head={id === data.head}>
						<span>{says || "はじまり"}</span>
						<small>
							{makers[by]}・{when.format(new Date(madeAt))}
						</small>
						{id === data.head ? (
							<strong>今の版</strong>
						) : (
							<button type="button" disabled={locked} onClick={() => onGo(id)}>
								この版にする
							</button>
						)}
					</li>
				))}
			</ol>
		</>
	);
}

export function History({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) {
	const { session } = useEditor();
	const { saved, doing } = useEditing();
	return (
		<Dialog open={open} onClose={onClose} title="履歴" presentation="drawer">
			{open && (
				<Versions
					id={saved.id}
					revision={saved.revision}
					locked={doing !== "nothing"}
					onGo={(version) => void session.goTo(version)}
				/>
			)}
		</Dialog>
	);
}
