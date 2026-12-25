import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { listEpisodes } from "../domains/works/server";

export const stageImage = new URL(
	"../../assets/episode-stage.webp",
	import.meta.url,
).href;

export function EpisodeGallery() {
	const { data, error, isPending } = useQuery({
		queryKey: ["episodes"],
		queryFn: listEpisodes,
	});
	return (
		<section className="episodes" id="episodes" aria-labelledby="episode-title">
			<header className="episode-hero">
				<img src={stageImage} alt="" fetchPriority="high" />
				<h2 id="episode-title">エピソード</h2>
			</header>
			{isPending && (
				<p className="hint" role="status">
					読んでいます…
				</p>
			)}
			{error && (
				<p className="faults" role="alert">
					エピソード一覧を読み込めませんでした。
				</p>
			)}
			{data?.length === 0 && (
				<p className="hint">エピソードはまだありません。</p>
			)}
			{data && data.length > 0 && (
				<ul className="episode-cards">
					{data.map(({ id, title, thumbnail }) => (
						<li key={id}>
							<a href={`/episodes/${id}`}>
								<img
									className="catalog-cover"
									src={thumbnail ? `/api/episodes/${id}/thumbnail` : stageImage}
									alt=""
									width={640}
									height={360}
									loading="lazy"
								/>
								<span className="episode-caption">
									{title}
									<span className="episode-open" aria-hidden="true">
										<Play className="icon" />
									</span>
								</span>
							</a>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
