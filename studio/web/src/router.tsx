import { createRouter } from "@tanstack/react-router";
import { editorRoute } from "./routes/editor-route";
import { episodeEditorRoute } from "./routes/episode-editor-route";
import { homeRoute } from "./routes/home-route";
import { rootRoute } from "./routes/root-route";
import { videoRoute } from "./routes/video-route";

const routeTree = rootRoute.addChildren([
	homeRoute,
	editorRoute,
	episodeEditorRoute,
	videoRoute,
]);
export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
