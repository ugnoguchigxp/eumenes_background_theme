/** The ways of the API to what is heard, with their answers read. */
import { voice, voiceList } from "@shared/schemas/sounds";
import { ApiStatusError, client, read } from "../../api";
import type { VoiceServer } from "./voices";

export const voiceServer: VoiceServer = {
	find: async (lines) =>
		read(await client.voices.$post({ json: { lines } }), voiceList),
	one: async (json) => read(await client.voices.one.$post({ json }), voice),
};

/** The file of a sound or a voice, by its name. */
export async function bytesOf(clip: string) {
	const answer = await client.sounds[":clip"].$get({ param: { clip } });
	if (!answer.ok)
		throw new ApiStatusError(answer.status, {
			message: `the sound ${clip} is not to be had`,
		});
	return new Uint8Array(await answer.arrayBuffer());
}
