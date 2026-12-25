/** What the pages know of the stage, which is drawn beside React (./drawn/host.ts): it tells what it shows, and is told what to do. */
import type { Judgement } from "@shared/play";

export type Playing = {
	/** "empty": there is no scene that can be shown. "lost": the graphics card has gone, and only a new page helps. */
	state: "making" | "ready" | "empty" | "lost" | "failed";
	playing: boolean;
	/** Counted from the work's beginning, as all seconds here. */
	second: number;
	seconds: number;
	/** The scene that is seen, and the events that are going on. */
	scene?: string;
	events: readonly string[];
	/** The view chosen here in place of the work's. */
	shot?: string;
	/** Where the marks are on the picture, 0 to 1 from its left and its top. */
	marks: readonly { mark: string; x: number; y: number }[];
	/** When each event that can be played begins and ends. */
	times: ReadonlyMap<string, { from: number; to: number }>;
	/** Seconds in which nobody does or says anything. */
	lulls: readonly { from: number; to: number }[];
};
export type Host = {
	/** Puts the picture with its subtitles into the page, all over `place`. What comes back takes it out again. */
	mount(place: HTMLElement): () => void;
	now(): Playing;
	subscribe(listener: () => void): () => void;
	/** From now on this work is shown. */
	put(judged: Judgement): void;
	play(): void;
	stop(): void;
	to(second: number): void;
	/** To where an event begins: playing goes on if it was. */
	again(event: string): void;
	/** Has it seen in another shot, or as the work has it: that is not kept in the work. */
	see(shot?: string): void;
	close(): void;
};
