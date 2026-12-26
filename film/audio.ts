import type { Soundtrack } from "./types";
type Clip = {
	url: URL;
	start: number;
	offset?: number;
	gain?: number;
	/** Seconds of the recording, not of the film. */
	duration?: number;
	/** So many times as fast, and that much higher. */
	rate?: number;
	/** Seconds of the film in which it comes up, and dies away at its end. */
	fades?: readonly [up: number, away: number];
};
/** Offline mixing over the original timeline, never over the cut's trimmed clock. */
export function sound(clips: readonly Clip[]): Soundtrack {
	let channels: AudioBuffer;
	return {
		async mix(samples) {
			const ctx = new OfflineAudioContext(2, samples, 48000);
			const decoded = new Map<string, Promise<AudioBuffer>>();
			for (const clip of clips) {
				const { url, start, offset = 0, gain = 1, duration, rate = 1 } = clip;
				const [up, away] = clip.fades ?? [0, 0];
				const src = ctx.createBufferSource();
				if (!decoded.has(url.href))
					decoded.set(
						url.href,
						fetch(url).then(async (r) => {
							if (!r.ok) throw new Error(`音源がありません。${url.pathname}`);
							return ctx.decodeAudioData(await r.arrayBuffer());
						}),
					);
				src.buffer = await decoded.get(url.href)!;
				if (
					!Number.isFinite(gain) ||
					!Number.isFinite(start) ||
					!Number.isFinite(offset) ||
					!(rate > 0 && up >= 0 && away >= 0) ||
					(duration !== undefined &&
						(!Number.isFinite(duration) || duration <= 0)) ||
					start < 0 ||
					offset < 0 ||
					offset >= src.buffer.duration
				)
					throw new Error(
						`音源の開始位置または音量を確認してください。${url.pathname}`,
					);
				const volume = ctx.createGain();
				const lasts = duration ?? src.buffer.duration - offset;
				const ends =
					start + Math.min(lasts, src.buffer.duration - offset) / rate;
				volume.gain.value = up ? 0 : gain;
				if (up)
					volume.gain
						.setValueAtTime(0, start)
						.linearRampToValueAtTime(gain, start + up);
				if (away)
					volume.gain
						.setValueAtTime(gain, Math.max(start + up, ends - away))
						.linearRampToValueAtTime(0, ends);
				src.playbackRate.value = rate;
				src.connect(volume).connect(ctx.destination);
				src.start(start, offset, lasts);
			}
			channels = await ctx.startRendering();
		},
		pcm(start, count) {
			const out = new Float32Array(count * 2);
			for (let ch = 0; ch < 2; ch++) {
				const data = channels.getChannelData(ch);
				for (let i = 0; i < count; i++) out[i * 2 + ch] = data[start + i]!;
			}
			return new Uint8Array(out.buffer).toBase64();
		},
	};
}
