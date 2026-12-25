import { createRoute, notFound } from "@tanstack/react-router";
import { videoKind } from "@shared/schemas/videos";
import { VideoView } from "../views/video-view";
import { rootRoute } from "./root-route";

export const videoRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/videos/$kind/$id",
	validateSearch: (search) => ({
		stamp: typeof search.stamp === "string" ? search.stamp : undefined,
	}),
	loader: ({ params }) => {
		const kind = videoKind.safeParse(params.kind);
		if (!kind.success) throw notFound();
		return kind.data;
	},
	component: function Video() {
		const kind = videoRoute.useLoaderData();
		const { id } = videoRoute.useParams();
		const { stamp } = videoRoute.useSearch();
		return (
			<VideoView key={`${kind}/${id}`} kind={kind} id={id} stamp={stamp} />
		);
	},
});
