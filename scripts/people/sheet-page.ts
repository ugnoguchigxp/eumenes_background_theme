/** Draws many people side by side, for look.ts. */
import * as THREE from "three";
import { readModel } from "./model";
import { type Asked, settled } from "./asked";
import { scene, type View } from "./scene";

export interface Sheet {
	people: Asked[];
	/** Degrees round to the person's left. */
	turns: readonly number[];
	view: View;
	width: number;
	height: number;
	columns: number;
	/** Caught in a motion instead of standing: which, and at what seconds, one after the other. */
	motion?: string;
	seconds?: number[];
}
const bytes = async (path: string) =>
	new Uint8Array(await (await fetch(path)).arrayBuffer());

export async function draw(sheet: Sheet) {
	const { people, turns, view, width, height, columns, motion } = sheet;
	const seconds = sheet.seconds ?? [0];
	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		preserveDrawingBuffer: true,
	});
	const cells = people.flatMap((who) =>
		turns.flatMap((turn) => seconds.map((second) => ({ who, turn, second }))),
	);
	const rows = Math.ceil(cells.length / columns);
	// Drawn twice as large and brought down: lines as thin as these need it.
	renderer.setPixelRatio(2);
	renderer.setSize(width * columns, height * rows, false);
	const stage = scene(renderer, readModel(await bytes("/people.bin")));
	// The last row may not be full.
	renderer.setClearColor(stage.all.background as THREE.Color);
	renderer.setScissorTest(false);
	renderer.clear();
	renderer.setScissorTest(true);
	let last: Asked | undefined;
	cells.forEach(({ who, turn, second }, i) => {
		if (who !== last) stage.show(settled(who), !!motion);
		last = who;
		if (motion) stage.motions()[motion]!(second);
		const camera = stage.look(
			view,
			(turn * Math.PI) / 180,
			width / height,
			height,
		);
		const x = (i % columns) * width;
		const y = (rows - 1 - Math.floor(i / columns)) * height;
		renderer.setViewport(x, y, width, height);
		renderer.setScissor(x, y, width, height);
		renderer.render(stage.all, camera);
	});
	const small = document.createElement("canvas");
	small.width = width * columns;
	small.height = height * rows;
	const on = small.getContext("2d")!;
	on.imageSmoothingQuality = "high";
	on.drawImage(renderer.domElement, 0, 0, small.width, small.height);
	return small.toDataURL("image/webp", 0.92);
}
/** One person's file, in base64. */
export async function file(who: Asked, plain?: boolean) {
	const stage = scene(
		new THREE.WebGLRenderer(),
		readModel(await bytes("/people.bin")),
	);
	stage.show(settled(who));
	return (await stage.file(plain)).toBase64();
}
Object.assign(window, { draw, file });
