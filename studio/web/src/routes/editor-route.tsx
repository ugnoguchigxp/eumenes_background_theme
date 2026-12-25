import { createRoute, useRouter } from "@tanstack/react-router";
import { openEditor, type Editor } from "../domains/editor/context";
import { createSession } from "../domains/editor/session";
import { voiceServer } from "../domains/sound/server";
import { createVoices } from "../domains/sound/voices";
import { loadEpisodeAudio, serverOf } from "../domains/works/server";
import { EditorView } from "../views/editor-view";
import { UnopenedView } from "../views/unopened-view";
import { rootRoute } from "./root-route";

/** The one whose page is there. */
let open: Editor | undefined;
function close() {
	open?.close();
	open = undefined;
}

/**
 * The work and its stage are opened as the page is come to, and closed as it is left: not by a component, which React
 * may make twice, while a stage takes seconds.
 */
export const editorRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/works/$id",
	loader: async ({ params: { id }, abortController: { signal } }) => {
		const server = serverOf(id);
		const [opened, { openHost }] = await Promise.all([
			server.open(),
			import("../domains/stage/drawn/host"),
		]);
		const voices = createVoices(voiceServer);
		const [audio] = await Promise.all([
			opened.episode ? loadEpisodeAudio(id, signal).catch(() => null) : null,
			voices.open(opened.work),
		]);
		// (Whoever has gone elsewhere meanwhile needs none.)
		signal.throwIfAborted();
		// From one work straight to another, this page is not left.
		close();
		open = openEditor(createSession(opened, server), openHost(), voices, audio);
		return open;
	},
	// Come to once more, all is opened anew: somebody else may have been at it.
	staleTime: Number.POSITIVE_INFINITY,
	gcTime: 0,
	preload: false,
	onLeave: close,
	pendingComponent: () => (
		<main className="works">
			<p role="status">作品を開いています…</p>
		</main>
	),
	errorComponent: function Unopened({ error }) {
		const { id } = editorRoute.useParams();
		const router = useRouter();
		return (
			<UnopenedView
				id={id}
				error={error}
				onOpen={() => void router.invalidate()}
			/>
		);
	},
	component: function Opened() {
		return <EditorView editor={editorRoute.useLoaderData()} />;
	},
});
