import {
	createContext,
	use,
	useSyncExternalStore,
	type ReactNode,
} from "react";
import type { Host, Playing } from "../stage/host";
import type { Editing, Session } from "./session";

/** How often it is looked whether somebody else has changed the work. */
const LOOK = 3000;

export type Editor = { session: Session; host: Host; close(): void };
/** Has the stage show the work as it is edited, for as long as the page is there. React has no part in it. */
export function openEditor(session: Session, host: Host): Editor {
	let shown = session.now().judged;
	host.put(shown);
	const leave = session.subscribe(() => {
		const { judged } = session.now();
		if (judged === shown) return;
		shown = judged;
		host.put(judged);
	});
	const look = () => {
		if (!document.hidden) void session.look();
	};
	const timer = setInterval(look, LOOK);
	document.addEventListener("visibilitychange", look);
	// The browser asks first when something would be lost.
	const leaving = (event: Event) => {
		session.settle();
		if (session.unsaved()) event.preventDefault();
	};
	window.addEventListener("beforeunload", leaving);
	return {
		session,
		host,
		close() {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", look);
			window.removeEventListener("beforeunload", leaving);
			leave();
			session.close();
			host.close();
		},
	};
}

const EditorContext = createContext<Editor | undefined>(undefined);
export const EditorProvider = ({
	editor,
	children,
}: {
	editor: Editor;
	children: ReactNode;
}) => <EditorContext value={editor}>{children}</EditorContext>;

export function useEditor(): Editor {
	const editor = use(EditorContext);
	if (!editor) throw new Error("There is no editor around this");
	return editor;
}
export function useEditing(): Editing {
	const { session } = useEditor();
	return useSyncExternalStore(session.subscribe, session.now);
}
/** Part of what the stage tells. `select` must give the same thing for the same state: whoever asks is drawn again when it differs. */
export function usePlaying<T>(select: (now: Playing) => T): T {
	const { host } = useEditor();
	return useSyncExternalStore(host.subscribe, () => select(host.now()));
}
