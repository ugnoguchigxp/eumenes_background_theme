import {
	createRoute,
	lazyRouteComponent,
	useRouter,
} from "@tanstack/react-router";
import type { Editor } from "../domains/editor/context";
import { rootRoute } from "./root-route";

const EditorView = lazyRouteComponent(
	() => import("../views/editor-view"),
	"EditorView",
);
const UnopenedView = lazyRouteComponent(
	() => import("../views/unopened-view"),
	"UnopenedView",
);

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
		const [openWork, { openHost }] = await Promise.all([
			import("../domains/editor/open").then(({ prepareEditor }) =>
				prepareEditor(id, signal),
			),
			import("../domains/stage/drawn/host"),
			EditorView.preload?.(),
		]);
		// (Whoever has gone elsewhere meanwhile needs none.)
		signal.throwIfAborted();
		// From one work straight to another, this page is not left.
		close();
		open = openWork(openHost());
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
