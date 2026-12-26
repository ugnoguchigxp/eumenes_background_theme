/** The page on which stations are tried out by hand; `window.stationBench` is what pictures are taken with. */
import { WebGLRenderer } from "three";
import type { Hour } from "../../src/play";
import type { Seen, StageDrawn } from "../../src/player/drawn";
import { createStation } from "../../src/stages/station";

type Given = Readonly<Record<string, number | string>>;
const canvas = document.createElement("canvas");
document.getElementById("picture")!.prepend(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: true });
let stage: StageDrawn | undefined;
let [wide, high, fine] = [960, 540, 1];
const bench = {
	size(w: number, h: number, f = 1) {
		[wide, high, fine] = [w, h, f];
		stage?.resize(w, h, f);
	},
	async open(name: string, values: Given = {}, hours: readonly Hour[] = []) {
		// (The one before goes once this one is there: what the graphics card has made for it does for both.)
		const before = stage;
		stage = createStation(name)(renderer, { seed: 7, values, name });
		stage.resize(wide, high, fine);
		await stage.prepare(undefined, hours);
		before?.dispose();
	},
	draw(seen: Seen, hour: Hour, second = 1.2) {
		stage!.draw(seen, second, hour);
	},
	picture(seen: Seen, hour: Hour, second?: number) {
		bench.draw(seen, hour, second);
		return canvas.toDataURL("image/png");
	},
};
declare global {
	interface Window {
		stationBench?: typeof bench;
	}
}
window.stationBench = bench;
