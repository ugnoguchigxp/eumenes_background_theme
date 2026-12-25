/**
 * What is heard of works: the sounds and voices that are kept in git, and the voices that LARM has made for the studio.
 * Each of these is a file, called after what it says and how, so that nothing is said twice. Where LARM is, and the key
 * to it, are told to nobody: what goes wrong there is said here in words of its own.
 */
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	createLarm,
	cutVoice,
	sample,
	sampleFile,
	secondsOfMp3,
	trackFor,
	voiceFile,
	type Clip,
} from "../../../shared/making";
import {
	voices as speakers,
	type Asked,
	type Work,
} from "../../../shared/play";
import { repositoryRoot } from "../../../shared/root";
import type { Voice } from "../../../shared/schemas/sounds";
import { HttpError } from "../../app/http-error";
import {
	createStructuredLogRecord,
	writeStructuredLog,
} from "../../app/structured-log";

/** Says a text with a voice of LARM's, as a WAV file. */
export type Speak = (
	text: string,
	voice: { voice: string; model?: string },
) => Promise<Uint8Array>;
export type Voices = ReturnType<typeof createVoices>;

/** `busy`: milliseconds that LARM is asked again while it has too much to do. (Somebody waits: they are told soon.) */
export function speakerOf(how: {
	base: string;
	key: string;
	busy?: number;
}): Speak {
	const larm = createLarm({ busy: 60_000, ...how });
	let usual: Promise<string> | undefined;
	return async (text, { voice, model }) => {
		usual ??= larm.speaker().catch((why) => {
			usual = undefined;
			throw why;
		});
		return larm.say(text, { voice, model: model ?? (await usual) });
	};
}

/** `folder` is where the voices are that are made here. Without `speak` none are made. */
export function createVoices({
	folder,
	speak,
}: {
	folder: string;
	speak?: Speak | undefined;
}) {
	const fileOf = (name: string) => join(folder, `${name}.mp3`);
	const known = new Map<string, number>();
	/** One after the other: LARM has other work to do as well. */
	let last: Promise<unknown> = Promise.resolve();
	const making = new Map<string, Promise<Voice>>();

	/** A voice that was made here. */
	async function made(name: string): Promise<Clip | undefined> {
		const file = Bun.file(fileOf(name));
		if (!(await file.exists())) return undefined;
		const bytes = await file.bytes();
		const seconds = secondsOfMp3(bytes);
		// (Somebody has been at the files: it is as if there were none.)
		if (seconds === undefined) return undefined;
		return { data: bytes.toBase64(), seconds };
	}
	async function find(asked: Asked): Promise<Voice | undefined> {
		const name = voiceFile(asked);
		if (name === undefined) return undefined;
		const kept = await sample(repositoryRoot(), name);
		if (kept) return { name, seconds: kept.seconds };
		const seconds = known.get(name) ?? (await made(name))?.seconds;
		if (seconds === undefined) return undefined;
		known.set(name, seconds);
		return { name, seconds };
	}
	async function said(name: string, asked: Asked): Promise<Voice> {
		const own = await find(asked);
		if (own) return own;
		const { pace, high, read } = asked;
		const work = await mkdtemp(join(tmpdir(), "studio-voice-"));
		try {
			const [wav, mp3] = ["said.wav", "cut.mp3"].map((it) => join(work, it));
			await Bun.write(wav!, await speak!(read, speakers[asked.name]!));
			await cutVoice(wav!, { pace, high }, mp3!);
			await mkdir(folder, { recursive: true });
			// (Whoever looks meanwhile finds all of it or nothing.)
			await Bun.write(fileOf(`${name}.part`), Bun.file(mp3!));
			await rename(fileOf(`${name}.part`), fileOf(name));
		} finally {
			await rm(work, { recursive: true, force: true });
		}
		const voice = await find(asked);
		if (!voice) throw new Error("nothing is heard in what was made");
		return voice;
	}

	return {
		speaks: speak !== undefined,
		find,
		/** Has a line said, if nobody has yet. */
		async make(asked: Asked): Promise<Voice> {
			const name = voiceFile(asked);
			if (name === undefined) throw new HttpError(422, "その声はありません。");
			const own = await find(asked);
			if (own) return own;
			if (!speak)
				throw new HttpError(503, "ここでは声を作れません。設定がありません。");
			let one = making.get(name);
			if (!one) {
				one = last.then(() => said(name, asked));
				last = one.catch(() => {});
				making.set(name, one);
				void last.then(() => making.delete(name));
			}
			try {
				return await one;
			} catch (error) {
				const status = statusIn(error);
				// (What it says may have an address in it.)
				writeStructuredLog(
					createStructuredLogRecord("error", "voice_error", {
						errorName: error instanceof Error ? error.name : "UnknownError",
						errorStatus: status,
					}),
				);
				if (status === 429 || status === 503)
					throw new HttpError(
						503,
						"声を作るサーバー（LARM）が混んでいます。少し待って、もう一度頼んでください。",
					);
				throw new HttpError(
					502,
					"声を作れませんでした。声を作るサーバー（LARM）が動いているか、確かめてください。",
				);
			}
		},
		/** The file of a sound or a voice, by its name. */
		async file(name: string) {
			// (Nothing but such names leads to a file.)
			if (!/^[a-z][a-z0-9.-]{0,79}$/.test(name) || name.includes(".."))
				return undefined;
			for (const path of [sampleFile(repositoryRoot(), name), fileOf(name)]) {
				const file = Bun.file(path);
				if (await file.exists()) return file;
			}
			return undefined;
		},
		/** What a work is heard with, as far as there is something. */
		track: (work: Work) => trackFor(work, repositoryRoot(), made),
	};
}

/** What LARM answered, as a number, if it did. */
const statusIn = (error: unknown) => {
	const [, status] =
		/^LARM: (\d{3})\b/.exec(error instanceof Error ? error.message : "") ?? [];
	return status === undefined ? undefined : Number(status);
};
