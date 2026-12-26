import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FileJson, Plus, Sparkles, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { originals } from "@shared/play/samples";
import { ApiStatusError } from "../api";
import { Dialog } from "../components/ui/dialog";
import { createWork, listWorks, removeWork } from "../domains/works/menu";
import { EpisodeGallery, stageImage } from "./episode-gallery";

const when = new Intl.DateTimeFormat("ja-JP", {
	dateStyle: "medium",
	timeStyle: "short",
});
const KEY = ["works"];

export function WorksView() {
	return (
		<main className="studio-menu">
			<header className="studio-nav">
				<h1>シアター</h1>
				<nav aria-label="グローバルメニュー">
					<a href="#episodes">エピソード一覧</a>
					<a href="#works">作品一覧</a>
				</nav>
			</header>
			<EpisodeGallery />
			<Works />
		</main>
	);
}

function Works() {
	const navigate = useNavigate();
	const queries = useQueryClient();
	const { data, error, isPending } = useQuery({
		queryKey: KEY,
		queryFn: listWorks,
		staleTime: 0,
	});
	const making = useMutation({
		mutationFn: createWork,
		onSuccess: ({ id }) => navigate({ to: "/works/$id", params: { id } }),
	});
	const removing = useMutation({
		mutationFn: removeWork,
		onSuccess: () => queries.invalidateQueries({ queryKey: KEY }),
	});
	const file = useRef<HTMLInputElement>(null);
	const [going, setGoing] = useState<{ id: string; title: string }>();
	const failed = error ?? making.error ?? removing.error;
	return (
		<section
			className="works menu-works"
			id="works"
			aria-labelledby="works-title"
		>
			<h2 id="works-title">作品</h2>
			<p className="hint">
				短い劇を、カードで組み立てて試写し、1つの HTML に書き出します。
			</p>
			<div className="tools">
				<button
					type="button"
					className="primary"
					disabled={making.isPending}
					onClick={() => making.mutate(undefined)}
				>
					<Plus className="icon" aria-hidden="true" />
					空の作品
				</button>
				{originals.map((sample, index) => (
					<button
						key={sample.title}
						type="button"
						disabled={making.isPending}
						onClick={() => making.mutate({ sample: index })}
					>
						<Sparkles className="icon" aria-hidden="true" />
						見本「{sample.title}」から
					</button>
				))}
				<button
					type="button"
					disabled={making.isPending}
					onClick={() => file.current?.click()}
				>
					<FileJson className="icon" aria-hidden="true" />
					JSON から
				</button>
				<input
					ref={file}
					type="file"
					accept="application/json,.json"
					aria-label="作品の JSON"
					hidden
					onChange={async (event) => {
						const { files } = event.currentTarget;
						const chosen = files?.[0];
						event.currentTarget.value = "";
						if (chosen) making.mutate({ work: parsed(await chosen.text()) });
					}}
				/>
			</div>
			{failed && <Failed error={failed} />}
			{isPending && <p className="hint">読んでいます…</p>}
			{data?.length === 0 && <p className="hint">作品はまだありません。</p>}
			<ul className="work-cards">
				{data?.map(({ id, title, scenes, faults, updatedAt }) => (
					<li key={id}>
						<a href={`/works/${id}/play`}>
							<img
								className="catalog-cover"
								src={
									scenes && !faults
										? `/api/works/${id}/thumbnail?v=${encodeURIComponent(updatedAt)}`
										: stageImage
								}
								alt=""
								width={640}
								height={360}
								loading="lazy"
							/>
							<span className="work-caption">
								<strong>{title || "（題がありません）"}</strong>
								<small>
									{scenes}場面・{when.format(new Date(updatedAt))}
									{faults > 0 && <em>間違い {faults}</em>}
								</small>
							</span>
						</a>
						<button
							type="button"
							className="icon-button"
							aria-label={`「${title}」を消す`}
							onClick={() => setGoing({ id, title })}
						>
							<Trash2 className="icon" aria-hidden="true" />
						</button>
					</li>
				))}
			</ul>
			<Dialog
				open={going !== undefined}
				onClose={() => setGoing(undefined)}
				title="作品を消しますか"
				actions={
					<>
						<button type="button" onClick={() => setGoing(undefined)}>
							やめる
						</button>
						<button
							type="button"
							className="danger"
							onClick={() => {
								if (going) removing.mutate(going.id);
								setGoing(undefined);
							}}
						>
							消す
						</button>
					</>
				}
			>
				<p>
					「{going?.title || "（題がありません）"}
					」を、履歴ごと消します。元には戻せません。
				</p>
			</Dialog>
		</section>
	);
}

/** What is in a file; what is no JSON is sent as it is, for the server to say what is wrong with it. */
function parsed(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

function Failed({ error }: { error: Error }) {
	const known = error instanceof ApiStatusError ? error.problem : undefined;
	return (
		<div role="alert" className="faults">
			<p>{known?.message ?? "サーバーにつながりません。"}</p>
			<ul>
				{known?.faults?.slice(0, 5).map(({ why }) => (
					<li key={why}>{why}</li>
				))}
			</ul>
		</div>
	);
}
