import { check, sceneAt, timetables } from "../src/play";
import {
	createShow,
	cuesOf,
	timingOf,
	type Track,
	type Shown,
} from "../src/player";
import { captureOf } from "../scripts/play/capture";
import { createFeet, watched } from "../scripts/play/hearing";
import { createMakers } from "../scripts/play/makers";
import { namesIn } from "../scripts/play/japanese";
import { registered } from "../scripts/play/registered";
import type { Film } from "./types";
import { people } from "./people";

/** Keep the full timetable even when the visible cut begins in the middle. */
export async function script(raw: unknown, track?: Track) {
	const judged = check(raw, registered);
	if (!judged.work || judged.faults.length)
		throw new Error(
			judged.faults.map((f) => `${f.of} ${f.why}`).join("\n") ||
				"台本を読めません。",
		);
	const { work } = judged;
	const model = await people();
	const makers = createMakers(model);
	const bodies = Object.fromEntries(
		work.cast.map(({ id, person }) => [id, makers.body(person)]),
	);
	const timing = track ? timingOf(track) : {};
	const tables = timetables(judged, registered, { bodies, ...timing });
	const duration = tables.at(-1)?.to;
	if (!duration) throw new Error("上演できる場面がありません。");
	return {
		judged,
		model,
		makers,
		timing,
		tables,
		duration,
		at(time: number) {
			const table = tables.find((t) => time >= t.from && time < t.to);
			return table && sceneAt(table, time);
		},
	};
}

/** A legacy Work can be the whole film or a source in an edit. */
export async function play(raw: unknown, track?: Track): Promise<Film> {
	const { judged, model, makers, timing, duration } = await script(raw, track);
	const work = judged.work;
	return {
		duration,
		fps: 30,
		size: [1920, 1080],
		seed: work.seed,
		async create({ renderer, width, height }) {
			const watchedMakers = watched(makers);
			const show = createShow({
				renderer,
				registered,
				makers: watchedMakers.makers,
				...timing,
			});
			try {
				await show.put(judged, 0);
				const cues = track
					? cuesOf(
							show.tables(),
							track,
							createFeet(model, watchedMakers.stage)(work),
						)
					: [];
				const capture = captureOf(
					show,
					renderer.domElement,
					track ?? null,
					cues,
					namesIn(work),
				);
				let last: Shown | undefined;
				return {
					canvas: capture.canvas,
					audio: capture.hasSound ? capture : undefined,
					draw({ time }) {
						last = capture.paint(time, width, height);
					},
					inspect() {
						return {
							shot: last?.shot,
							stage: last?.table.stage,
							words: last?.scene.words,
							people: Object.fromEntries(last?.scene.people ?? []),
						};
					},
					dispose() {
						show.dispose();
					},
				};
			} catch (e) {
				show.dispose();
				throw e;
			}
		},
	};
}
