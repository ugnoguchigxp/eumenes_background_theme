/** The editor of a work on a page of its own, with a server and a stage that are not there. */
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
import { sample, type Work } from "@shared/play";
import { openEditor, type Editor } from "../src/domains/editor/context";
import { createSession } from "../src/domains/editor/session";
import { EditorView } from "../src/views/editor-view";
import { fakeHost } from "./host";
import { fakeServer } from "./server";

let editor: Editor | undefined;
afterEach(() => {
	editor?.close();
	editor = undefined;
	vi.unstubAllGlobals();
});

export async function opened(work: Work = sample) {
	const server = fakeServer(work);
	const stage = fakeHost();
	const session = createSession(server.opened(), server.server);
	const own = openEditor(session, stage.host);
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
		stage,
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
