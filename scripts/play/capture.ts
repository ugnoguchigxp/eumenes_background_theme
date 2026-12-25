/** Renders a theater page at fixed times for the Studio's MP4 encoder. */
import type { Cue, Show, Track } from "../../src/player";
import { mixSound } from "../../src/player/sound";
import type { Words } from "../../src/player/words";
import type { NameOf } from "./japanese";

const RATE = 48_000;
const letters = new Intl.Segmenter("ja", { granularity: "grapheme" });

export function caption(context: CanvasRenderingContext2D, nameOf: NameOf) {
	const { canvas } = context;
	let previous = "";
	let lines: string[] = [];
	let font = 0;
	return (words: Words | undefined) => {
		if (!words) return;
		const { width, height } = canvas;
		const text = words.who ? `${nameOf(words.who)}　${words.text}` : words.text;
		const key = `${width}/${height}/${text}`;
		const wide = width * 0.82;
		if (key !== previous) {
			previous = key;
			for (font = Math.round(Math.min(width, height) * 0.034); ; font -= 2) {
				context.font = `${font}px system-ui, sans-serif`;
				lines = text.split(/\r?\n/).flatMap((paragraph) => {
					const rows: string[] = [];
					let row = "";
					for (const { segment } of letters.segment(paragraph)) {
						if (row && context.measureText(row + segment).width > wide) {
							rows.push(row.trimEnd());
							row = segment.trimStart();
						} else row += segment;
					}
					return [...rows, row];
				});
				if (lines.length * font * 1.32 <= height * 0.29 || font <= 15) break;
			}
		}
		context.font = `${font}px system-ui, sans-serif`;
		const line = font * 1.32;
		const padding = font * 0.55;
		const boxWidth =
			Math.max(...lines.map((row) => context.measureText(row).width)) +
			2 * padding;
		const boxHeight = line * lines.length + padding;
		const bottom = height * (width < height ? 0.87 : 0.95);
		context.fillStyle = "#14161add";
		context.beginPath();
		context.roundRect(
			(width - boxWidth) / 2,
			bottom - boxHeight,
			boxWidth,
			boxHeight,
			padding / 2,
		);
		context.fill();
		context.fillStyle = "#f4f0e9";
		context.textAlign = "center";
		context.textBaseline = "middle";
		for (const [index, row] of lines.entries())
			context.fillText(
				row,
				width / 2,
				bottom - boxHeight + (line + padding) / 2 + index * line,
			);
	};
}

export function captureOf(
	show: Show,
	picture: HTMLCanvasElement,
	track: Track | null,
	cues: readonly Cue[],
	nameOf: NameOf,
) {
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d", {
		alpha: false,
		willReadFrequently: true,
	});
	if (!context) throw new Error("動画の画面を用意できませんでした。");
	const subtitle = caption(context, nameOf);
	let audio: AudioBuffer | undefined;
	let gain = 1;
	const paint = (second: number, width: number, height: number) => {
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		const drawn = show.draw(second, { width, height });
		if (!drawn) throw new Error("場面を描けませんでした。");
		context.fillStyle = "#14161a";
		context.fillRect(0, 0, width, height);
		context.drawImage(picture, 0, Math.round((height - picture.height) / 2));
		subtitle(drawn.scene.words);
		return drawn;
	};
	return {
		canvas,
		paint,
		seconds: show.clock.seconds(),
		hasSound: cues.length > 0,
		frame(second: number, width: number, height: number) {
			paint(second, width, height);
			return new Uint8Array(
				context.getImageData(0, 0, width, height).data.buffer,
			).toBase64();
		},
		async mix(samples: number) {
			if (!track) throw new Error("上演の音を読めませんでした。");
			audio = await mixSound(
				new OfflineAudioContext(2, samples, RATE),
				track.clips,
				cues,
				show.clock.seconds(),
			);
			let peak = 1;
			for (const channel of [0, 1])
				for (const sample of audio.getChannelData(channel))
					peak = Math.max(peak, Math.abs(sample));
			gain = 1 / peak;
		},
		pcm(start: number, count: number) {
			const out = new Float32Array(2 * count);
			for (const channel of [0, 1]) {
				const input = audio!.getChannelData(channel);
				for (let i = 0; i < count; i++)
					out[i * 2 + channel] = input[start + i]! * gain;
			}
			if (start + count >= audio!.length) audio = undefined;
			return new Uint8Array(out.buffer).toBase64();
		},
	};
}
