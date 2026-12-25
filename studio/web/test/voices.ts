/** Somebody who has said the lines that are given, and says others when asked: what `createVoices` asks of the server. */
import type { Asked } from "@shared/play";
import type { VoiceServer } from "../src/domains/sound/voices";

export function fakeVoices(said: readonly string[] = [], speaks = true) {
	const known = new Set(said);
	/** What was to be said, in its order. */
	const asked: string[] = [];
	/** Set, each line waits for it; to fail, it is rejected. */
	const gate: { until?: Promise<void> } = {};
	const voiceOf = ({ name, read }: Asked) => ({
		name: `voice-${name}-${read.length}`,
		seconds: 2,
	});
	const server: VoiceServer = {
		find: async (lines) => ({
			speaks,
			voices: lines.map((it) => (known.has(it.read) ? voiceOf(it) : null)),
		}),
		async one(line) {
			asked.push(`${line.name}：${line.read}`);
			await gate.until;
			known.add(line.read);
			return voiceOf(line);
		},
	};
	return { server, asked, gate };
}
