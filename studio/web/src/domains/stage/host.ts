/** What the pages know of the stage, which is drawn beside React (./drawn/host.ts): it tells what it shows, and is told what to do. */
import type { Cue, Judgement, Order, Timetable, Track } from "@shared/play";
import type { Watched } from "@shared/schemas/works";

export type Playing = {
	/** "empty": there is no scene that can be shown. "lost": the graphics card has gone, and only a new page helps. */
	state: "making" | "ready" | "empty" | "lost" | "failed";
	playing: boolean;
	/** Counted from the work's beginning, as all seconds here. */
	second: number;
	seconds: number;
	/** How many times as fast as usual it is played. That is not kept in the work, nor is `shot`. */
	speed: number;
	/** Where the scenes begin that can be shown, one after the other. */
	scenes: readonly { from: number }[];
	/** The scene that is seen, and the events that are going on. */
	scene?: string;
	events: readonly string[];
	/** The view chosen here in place of the work's, for as long as this scene is seen. */
	shot?: string;
	/** Where the marks are on the picture, 0 to 1 from its left and its top. */
	marks: readonly { mark: string; x: number; y: number }[];
	/** When each event that can be played begins and ends. */
	times: ReadonlyMap<string, { from: number; to: number }>;
	/** Seconds in which nobody does or says anything. */
	lulls: readonly { from: number; to: number }[];
	/** All that happens in the work, scene after scene, and all that is heard of it. */
	tables: readonly Timetable[];
	cues: readonly Cue[];
	/** What is to be heard of that. */
	heard: Readonly<Record<Cue["kind"], boolean>>;
	/** Counts how often something new could be heard: then there may be other waves. */
	came: number;
};
export type Host = {
	/** Puts the picture with its subtitles into the page, all over `place`. What comes back takes it out again. */
	mount(place: HTMLElement): () => void;
	now(): Playing;
	subscribe(listener: () => void): () => void;
	/** From now on this work is shown, and heard with this; without it, it is silent. */
	put(judged: Judgement, track?: Track): void;
	play(): void;
	stop(): void;
	to(second: number): void;
	/** Plays from a second to another, and stops there. */
	listen(from: number, to: number): void;
	/** Has a kind of what is heard be silent, or be heard again. That is not kept in the work. */
	let(kind: Cue["kind"], heard: boolean): void;
	/** How loud a clip is from its beginning to its end, 0 to 1, once that is known. */
	wave(clip: string): readonly number[] | undefined;
	/** To where an event begins: playing goes on if it was. */
	again(event: string): void;
	/** Has this scene seen in another shot, or as the work has it. */
	see(shot?: string): void;
	/** From now on it is played so many times as fast. */
	hasten(speed: number): void;
	/** Does what whoever watches says; false if it cannot. */
	obey(order: Order): boolean;
	/** Says how far it has been played, and waits at the end of that beat until it is released, if it was playing. */
	hold(): Watched;
	release(): void;
	close(): void;
};
