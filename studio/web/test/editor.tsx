/** The editor of a work on a page of its own, with a server, a stage and voices that are not there. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, vi } from "bun:test";
import { linesOf, sample, type Work } from "@shared/play";
import { openEditor, type Editor } from "../src/domains/editor/context";
import { createSession } from "../src/domains/editor/session";
import { createVoices } from "../src/domains/sound/voices";
import { EditorView } from "../src/views/editor-view";
import { fakeHost } from "./host";
import { fakeServer } from "./server";
import { fakeVoices } from "./voices";

let editor: Editor | undefined;
afterEach(() => {
	editor?.close();
	editor = undefined;
	vi.unstubAllGlobals();
});

/** `voiced`: somebody has said all its lines already; `speaks`: they would say others. */
export async function opened(
	work: Work = sample,
	{ voiced = false, speaks = true } = {},
) {
	const server = fakeServer(work);
	const stage = fakeHost();
	const said = fakeVoices(
		voiced ? linesOf(work).map(({ asked }) => asked.read) : [],
		speaks,
	);
	const voices = createVoices(said.server);
	await voices.open(work);
	const session = createSession(server.opened(), server.server);
	const own = openEditor(session, stage.host, voices);
	editor = own;
	const router = createRouter({
		routeTree: createRootRoute({
			component: () => <EditorView editor={own} />,
		}),
		history: createMemoryHistory({ initialEntries: ["/works/w1"] }),
	});
	render(
		<QueryClientProvider
			client={
				new QueryClient({ defaultOptions: { queries: { retry: false } } })
			}
		>
			<RouterProvider router={router as never} />
		</QueryClientProvider>,
	);
	await screen.findByRole("button", { name: "場面を足す" });
	const now = () => session.now().judged;
	return {
		...server,
		editor: own,
		stage,
		said,
		voices,
		session,
		now,
		user: userEvent.setup(),
		beats: (scene = 0) =>
			now().work.scenes[scene]!.beats.map(({ events }) =>
				events.map(({ id }) => id).join(" "),
			),
		saved: () => waitFor(() => expect(session.unsaved()).toBe(false)),
	};
}
