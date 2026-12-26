import { openEditor } from "./context";
import { createSession } from "./session";
import { voiceServer } from "../sound/server";
import { createVoices } from "../sound/voices";
import { loadEpisodeAudio, serverOf } from "../works/server";
import type { Host } from "../stage/host";

/** Fetch the work and its sounds while the route loads the 3D renderer. */
export async function prepareEditor(id: string, signal: AbortSignal) {
	const server = serverOf(id);
	const opened = await server.open();
	const voices = createVoices(voiceServer);
	const [audio] = await Promise.all([
		opened.episode ? loadEpisodeAudio(id, signal).catch(() => null) : null,
		voices.open(opened.work),
	]);
	return (host: Host) =>
		openEditor(createSession(opened, server), host, voices, audio);
}
