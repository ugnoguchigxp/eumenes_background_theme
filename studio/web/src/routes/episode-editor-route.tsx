import { createRoute, Link, redirect } from "@tanstack/react-router";
import { ApiStatusError } from "../api";
import { rootRoute } from "./root-route";

export const episodeEditorRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/episodes/$id/edit",
	preload: false,
	loader: async ({ params: { id }, abortController: { signal } }) => {
		const { openEpisode } = await import("../domains/works/server");
		const open = await openEpisode(id, signal);
		signal.throwIfAborted();
		throw redirect({
			to: "/works/$id",
			params: { id: open.id },
			replace: true,
		});
	},
	pendingComponent: () => (
		<main className="works">
			<p role="status">エピソードを開いています…</p>
		</main>
	),
	errorComponent: ({ error }) => (
		<main className="works">
			<h1>エピソードを開けませんでした</h1>
			<p role="alert">
				{error instanceof ApiStatusError
					? error.problem.message
					: "サーバーにつながりません。"}
			</p>
			<Link to="/">メニューに戻る</Link>
		</main>
	),
});
