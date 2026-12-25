/** The work as one file, and how large that is. */
import { useQuery } from "@tanstack/react-query";
import { Dialog } from "../../components/ui/dialog";
import { sizeOf } from "../works/server";
import { useEditing } from "./context";

const inBytes = (bytes: number) =>
	bytes < 1_000_000
		? `${(bytes / 1_000).toFixed(1)} KB`
		: `${(bytes / 1_000_000).toFixed(1)} MB`;

export function Export({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) {
	const { saved } = useEditing();
	const { data, error } = useQuery({
		queryKey: ["size", saved.id, saved.revision],
		queryFn: () => sizeOf(saved.id),
		enabled: open,
	});
	return (
		<Dialog
			open={open}
			onClose={onClose}
			title="HTML に書き出す"
			actions={
				data && (
					<a
						className="tool primary"
						href={`/api/works/${saved.id}/page`}
						download
						onClick={onClose}
					>
						保存する
					</a>
				)
			}
		>
			<p>
				1つのファイルになります。サーバーが無くても、ブラウザーで開くと見られます。
			</p>
			{error ? (
				<p role="alert">書き出せませんでした。</p>
			) : data ? (
				<dl className="sizes">
					<dt>この作品だけの分</dt>
					<dd>{inBytes(data.work)}</dd>
					<dt>どの作品にも入る分（プログラムと人の形）</dt>
					<dd>{inBytes(data.rest)}</dd>
				</dl>
			) : (
				<p role="status">用意しています…</p>
			)}
		</Dialog>
	);
}
