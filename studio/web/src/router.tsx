import { createRouter } from "@tanstack/react-router";
import { editorRoute } from "./routes/editor-route";
import { episodeEditorRoute } from "./routes/episode-editor-route";
import { homeRoute } from "./routes/home-route";
import { rootRoute } from "./routes/root-route";

const routeTree = rootRoute.addChildren([
	homeRoute,
	editorRoute,
	episodeEditorRoute,
]);
export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
