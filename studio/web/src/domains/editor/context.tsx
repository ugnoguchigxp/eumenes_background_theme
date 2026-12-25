import {
	createContext,
	use,
	useSyncExternalStore,
	type ReactNode,
} from "react";
import { clips, feet, registered, trackOf, type Judgement } from "@shared/play";
import { withEpisodeAudio } from "@shared/episode-audio";
import type { EpisodeAudio } from "@shared/schemas/sounds";
import type { Voices } from "../sound/voices";
import type { Host, Playing } from "../stage/host";
import type { Editing, Session } from "./session";

/** How often it is looked whether somebody else has changed the work. */
const LOOK = 3000;

/** What is always there to be heard. (What is in the files is read when it is to be heard.) */
const shelf = {
	...feet,
	clips: Object.fromEntries(
		Object.entries(clips).map(([name, it]) => [name, { ...it, data: "" }]),
	),
};

export type Editor = {
	session: Session;
	host: Host;
	voices: Voices;
	close(): void;
};
/** Has the stage show the work as it is edited, for as long as the page is there. React has no part in it. */
export function openEditor(
	session: Session,
	host: Host,
	voices: Voices,
	audio?: EpisodeAudio | null,
): Editor {
	let shown = session.now().judged;
	const show = (judged: Judgement) => {
		const { work } = judged;
		const ordinary = trackOf(work, registered, shelf, voices.voiced);
		host.put(judged, withEpisodeAudio(work, ordinary, audio));
	};
	show(shown);
	voices.put(shown.work);
	voices.onHeard(() => show(shown));
	const leave = session.subscribe(() => {
		const { judged } = session.now();
		if (judged === shown) return;
		shown = judged;
		show(judged);
		voices.put(judged.work);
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
		voices,
		close() {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", look);
			window.removeEventListener("beforeunload", leaving);
			leave();
			session.close();
			voices.close();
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
