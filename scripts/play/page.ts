/** The page that plays a work: runs in the browser (./build.ts puts it into one file). */
import { Group, WebGLRenderer } from "three";
import {
	check,
	lulls,
	sceneAt,
	sceneFrom,
	type Judgement,
	withOwn,
} from "../../src/play";
import {
	createShow,
	createSound,
	createSubtitles,
	type Cue,
	cuesOf,
	type Show,
	type Shown,
	type ShowPreparation,
	type Sound,
	type StageDrawn,
	timingOf,
	type Track,
} from "../../src/player";
import { readModel } from "./acting/people";
import { captureOf } from "./capture";
import { createFeet, watched } from "./hearing";
import {
	inRoom,
	nameOf,
	namesIn,
	speeds,
	told,
	valueOf,
	wordOf,
	wrong,
	type NameOf,
} from "./japanese";
import { createMakers } from "./makers";
import { registered } from "./registered";

/** What a test asks of the page. */
export type PlayPage = {
	judged: Judgement;
	show: Show;
	renderer: WebGLRenderer;
	sceneAt: typeof sceneAt;
	/** Another show of the same work, with people and things of its own on the same ground; it draws nothing. */
	another(): Promise<{ show: Show; stage(name: string): StageDrawn }>;
	/** What was drawn last on the screen. */
	shown(): Shown | undefined;
	/** A stage that the work is played on, by its name. */
	stage(name: string): StageDrawn;
	/** Where everything is that can be seen of the people and the things, down to the last stick. */
	placed(stage: StageDrawn): number[];
	/** What is heard, if anything is. */
	heard?: { sound: Sound; cues: readonly Cue[]; context: AudioContext };
};
declare global {
	interface Window {
		play?: PlayPage;
		capture?: ReturnType<typeof captureOf>;
		playbackFailed(message: string): void;
	}
}

const element = <E extends HTMLElement>(id: string) =>
	document.getElementById(id) as E;
const wait = element("wait");

/** The bar follows completed work across the preparation phases. */
function playbackProgress(clips: number, named: NameOf) {
	const bar = element<HTMLProgressElement>("wait-progress");
	const phase = element("wait-phase");
	const detail = element("wait-detail");
	const picture = clips > 0 ? 4 : 3;
	bar.max = picture + 1;
	function show(value: number, label: string, count = "") {
		if (
			wait.hidden ||
			wait.getAttribute("role") === "alert" ||
			value < bar.value
		)
			return;
		bar.value = value;
		if (phase.textContent !== label) phase.textContent = label;
		detail.textContent = count;
		detail.hidden = !count;
	}
	return {
		prepare(progress: ShowPreparation) {
			const part = progress.done / progress.total;
			if (progress.phase === "motion") {
				show(
					2 + part,
					"動きを用意中…",
					`${progress.done} / ${progress.total} 件`,
				);
			} else {
				const { shots, stage } = progress;
				show(
					1 + part,
					`舞台「${named(stage)}」を準備中…`,
					shots && shots.total > 0
						? `${shots.done} / ${shots.total} ショット`
						: "素材を読み込み中…",
				);
			}
		},
		audio(done: number) {
			show(
				3 + done / clips,
				"音声を読み込み中…",
				`${done} / ${clips} ファイル`,
			);
		},
		picture: () => show(picture, "最初の映像を描画中…"),
		ready() {
			bar.value = bar.max;
			wait.hidden = true;
		},
	};
}

const paint = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** What is known of people, once it has been unpacked. */
const model = (async () => {
	const zipped = Uint8Array.from(
		atob(element("model").textContent.trim()),
		(c) => c.charCodeAt(0),
	);
	const whole = new Response(
		new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip")),
	);
	return readModel(new Uint8Array(await whole.arrayBuffer()));
})();
/** Those who make what is seen. */
const makers = model.then(createMakers);
const button = (label: string, press: () => void) => {
	const made = document.createElement("button");
	made.textContent = label;
	made.addEventListener("click", press);
	return made;
};
const line = (...inside: (string | Node)[]) => {
	const made = document.createElement("li");
	made.append(...inside);
	return made;
};
/** How much wider the picture is than high: the shots are laid out for this. */
const WIDE = 16 / 9;
const now = () => performance.now() / 1000;

/** The ground of a stage, with nobody on it and nothing to see. */
function groundOf({ groundAt, waterAt }: StageDrawn): StageDrawn {
	const actors = new Group();
	return {
		actors,
		air: new Group(),
		groundAt,
		waterAt,
		prepare: async () => {},
		resize() {},
		// (To draw them would settle where each part of them is; so does this.)
		draw: () => actors.updateMatrixWorld(true),
		dispose() {},
	};
}
function placed({ actors }: StageDrawn) {
	const out: number[] = [];
	for (const object of actors.children)
		object.traverseVisible(({ matrixWorld }) =>
			out.push(...matrixWorld.elements),
		);
	return out;
}
/** What is heard of a work that is shown, with what one chooses of it. */
async function hearing(
	track: Track,
	show: Show,
	work: Judgement["work"],
	stage: (name: string) => StageDrawn,
	loaded?: (done: number) => void,
) {
	const feet = createFeet(await model, stage);
	const cues = cuesOf(show.tables(), track, feet(work));
	const context = new AudioContext();
	const sound = await createSound(context, track.clips, cues, loaded);
	const kind = (label: string, kind: Cue["kind"]) => {
		const made = button(label, () => {
			const on = made.getAttribute("aria-pressed") !== "true";
			made.setAttribute("aria-pressed", String(on));
			sound.let(kind, on);
		});
		made.setAttribute("aria-pressed", "true");
		return made;
	};
	const many = Math.max(
		0,
		...Object.values(track.scenes).map(({ music }) => music.length),
	);
	const piece = document.createElement("select");
	piece.ariaLabel = "BGM";
	piece.append(
		new Option("BGM なし", ""),
		...Array.from(
			{ length: many },
			(_, i) => new Option(many > 1 ? `BGM ${i + 1}` : "BGM あり", String(i)),
		),
	);
	const choose = () =>
		sound.choose(piece.value === "" ? undefined : Number(piece.value));
	piece.addEventListener("change", choose);
	piece.value = many ? "0" : "";
	choose();
	element("heard").append(kind("声", "voice"), kind("効果音", "effect"), piece);
	element("heard").hidden = false;
	return { sound, cues, context };
}

/** Plays the work with buttons round it. */
async function play(judged: Judgement) {
	const { work } = judged;
	const named = namesIn(work);
	document.title = work.title || "シアター";
	const picture = element("picture");
	const renderer = new WebGLRenderer({
		antialias: true,
		powerPreference: "high-performance",
	});
	picture.prepend(renderer.domElement);
	const subtitles = createSubtitles(named);
	picture.append(subtitles.element);
	const { makers: all, stage } = watched(await makers);
	const track = JSON.parse(element("track").textContent) as Track | null;
	const show = createShow({
		renderer,
		registered,
		makers: all,
		...(track && timingOf(track)),
		feet: createFeet(await model, stage),
		lost() {
			show.clock.stop(now());
			window.playbackFailed(
				"絵を描く装置が使えなくなりました。画面を開き直してください。",
			);
		},
	});
	const { clock, view } = show;
	if (document.getElementById("capture-mode")) {
		await show.put(judged, 0);
		const cues = track
			? cuesOf(show.tables(), track, createFeet(await model, stage)(work))
			: [];
		window.capture = captureOf(show, renderer.domElement, track, cues, named);
		return;
	}
	const clips = Object.keys(track?.clips ?? {}).length;
	const progress = playbackProgress(clips, named);

	/** Each time the picture has to be drawn though the second is the same. */
	let changed = true;
	const room = picture.parentElement!;
	const fit = () => {
		const width = Math.floor(
			Math.min(room.clientWidth, room.clientHeight * WIDE),
		);
		const height = Math.floor(width / WIDE);
		picture.style.width = `${width}px`;
		picture.style.height = `${height}px`;
		// (More points than Full HD has are not worth their time.)
		show.resize(width, height, Math.min(devicePixelRatio, 1920 / width));
		changed = true;
	};
	new ResizeObserver(fit).observe(room);
	fit();
	await show.put(judged, now(), progress.prepare);
	if (picture.hidden) return;
	if (show.tables().length === 0) {
		window.playbackFailed("上演できる場面がありません。");
		return;
	}
	if (clips > 0) {
		progress.audio(0);
		await paint();
	}
	const heard = track
		? await hearing(
				track,
				show,
				work,
				stage,
				clips > 0 ? progress.audio : undefined,
			)
		: undefined;
	if (picture.hidden) return;
	const listen = (t = now()) =>
		heard?.sound.follow(clock.at(t), clock.playing(t), clock.speed());
	if (heard)
		addEventListener("click", () => heard.sound.wake(), { capture: true });

	const start = element<HTMLButtonElement>("start");
	const second = element<HTMLInputElement>("second");
	const seconds = clock.seconds();
	second.max = String(seconds);
	start.addEventListener("click", () => {
		const t = now();
		if (clock.playing(t)) clock.stop(t);
		else {
			if (clock.at(t) >= seconds) clock.to(0, t);
			clock.play(t);
		}
	});
	second.addEventListener("input", () => clock.to(Number(second.value), now()));
	const beside = ([1, -1] as const).map((by) => {
		const made = element<HTMLButtonElement>(by > 0 ? "after" : "before");
		const from = (second: number) => sceneFrom(show.tables(), second, by);
		made.addEventListener("click", () => {
			const t = now();
			clock.to(from(clock.at(t)) ?? clock.at(t), t);
		});
		return { made, from };
	});
	const speed = element<HTMLSelectElement>("speed");
	speed.append(...speeds.map(({ value, label }) => new Option(label, value)));
	speed.value = String(clock.speed());
	speed.addEventListener("change", () =>
		clock.hasten(Number(speed.value), now()),
	);
	// Nobody watches a page that is not to be seen.
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clock.stop(now());
		// (No picture tells of it any more.)
		listen();
	});

	const { stages } = withOwn(work, registered);
	const own = work.scenes.flatMap(({ stage }) =>
		Object.keys(stages[stage]!.shots),
	);
	const shots = [undefined, ...new Set(own)].map((shot) => ({
		shot,
		made: button(shot === undefined ? "台本どおり" : nameOf(shot), () => {
			if (shot === undefined) view.giveBack();
			else view.choose(shot);
			changed = true;
		}),
	}));
	element("shots").append(...shots.map(({ made }) => made));

	const events = show.tables().flatMap((table) => {
		const { title, beats } = work.scenes.find(({ id }) => id === table.scene)!;
		const written = new Map(
			beats.flatMap(({ events }) => events.map((event) => [event.id, event])),
		);
		const head = document.createElement("h3");
		const whole = button(title || "（題がありません）", () => {
			clock.to(table.from, now());
			clock.play(now());
		});
		whole.dataset.scene = table.scene;
		head.append(whole);
		element("events").append(line(head));
		// (A voice may be heard later than what is written after it.)
		const inTurn = table.events.toSorted((a, b) => a.from - b.from);
		return inTurn.map(({ id, from, to }) => {
			const made = button("", () => {
				clock.again(id, now());
				clock.play(now());
			});
			for (const text of [from.toFixed(1), told(written.get(id)!, named)]) {
				const span = document.createElement("span");
				span.textContent = text;
				made.append(span);
			}
			made.dataset.event = id;
			element("events").append(line(made));
			return { from, to, made };
		});
	});
	for (const [id, { like }] of Object.entries(work.stages ?? {})) {
		const { instead } = stages[id]!;
		if (!instead) continue;
		const { valueOf: called, wordOf: word } =
			like === "room"
				? inRoom
				: { valueOf, wordOf: (_: string, it: string) => wordOf(it) };
		const all = Object.entries(instead).map(
			([value, it]) =>
				`${called(value)} ${typeof it === "number" ? it : word(value, it)}`,
		);
		const made = document.createElement("p");
		made.textContent = `注意：舞台「${named(id)}」は、頼みどおりでは場所が足りません。次の値で作りました：${all.join("、")}`;
		element("notes").append(made);
	}
	element("notes").append(
		...lulls(show.tables()).map(({ from, to }) => {
			const made = document.createElement("p");
			made.textContent = `注意：${from.toFixed(1)}秒から${(to - from).toFixed(1)}秒の間、誰も話さず、動きません。`;
			return made;
		}),
	);

	let last: Shown | undefined;
	function draw() {
		const t = clock.at(now());
		const goes = clock.playing(now());
		listen();
		start.textContent = goes ? "止める" : t < seconds ? "再生" : "最初から";
		if (!changed && last?.second === t) return;
		const drawn = show.draw(t);
		if (!drawn) return;
		const first = !last;
		changed = false;
		last = drawn;
		subtitles.show(drawn.scene.words);
		second.value = String(t);
		element("clock").textContent = `${t.toFixed(1)} / ${seconds.toFixed(1)} 秒`;
		for (const { made, from } of beside) made.disabled = from(t) === undefined;
		for (const { from, to, made } of events)
			made.setAttribute("aria-current", String(from <= t && t < to));
		for (const { shot, made } of shots)
			made.setAttribute("aria-pressed", String(shot === view.chosen()));
		if (first) {
			start.disabled = second.disabled = false;
			progress.ready();
		}
	}
	function frame() {
		if (picture.hidden) return;
		draw();
		requestAnimationFrame(frame);
	}
	progress.picture();
	await paint();
	frame();
	window.play = {
		judged,
		show,
		renderer,
		sceneAt,
		async another() {
			const own = watched(await makers, (name) => groundOf(stage(name)));
			const other = createShow({
				renderer,
				registered,
				makers: own.makers,
				...(track && timingOf(track)),
			});
			await other.put(judged, 0);
			return { show: other, stage: own.stage };
		},
		shown: () => last,
		stage,
		placed,
		...(heard && { heard }),
	};
	// (Nothing could be heard yet: that takes somebody who presses a button.)
	if (!document.hidden && !heard) clock.play(now());
}

const judged = check(JSON.parse(element("work").textContent), registered);
if (judged.work && !judged.faults.length)
	play(judged).catch((error: unknown) => {
		window.playbackFailed(`描けませんでした：${String(error)}`);
		throw error;
	});
else {
	const named = judged.work ? namesIn(judged.work) : nameOf;
	wait.hidden = true;
	element("faults").hidden = false;
	element("faults")
		.querySelector("ol")!
		.append(
			...judged.faults.map((fault) =>
				line(`${fault.of ? `${fault.of}：` : ""}${wrong(fault, named)}`),
			),
		);
}
