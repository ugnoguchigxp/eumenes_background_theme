/** The giant peach that comes down the river: it floats, takes both arms to lift, and can be pulled apart. */
import { type BufferAttribute, Group, type Mesh, Vector3 } from "three";
import type { PropDrawn } from "../../player/drawn";
import { celled } from "../cel";
import {
	cut,
	half,
	INSIDE,
	laid,
	leafOf,
	pulled,
	rolled,
	type Side,
} from "./halves";
import { BELOW, fruit, grips, leaves } from "./shape";

/** Metres that its middle floats above the water: more than half of it is under. */
const FLOATS = 0.045;

const rgb = (r: number, g: number, b: number) =>
	[r / 255, g / 255, b / 255] as const;
const flesh = {
	from: rgb(231, 205, 170),
	to: rgb(214, 143, 132),
	shade: [0.62, 0.45, 0.47],
} as const;
const green = {
	from: rgb(116, 134, 92),
	to: rgb(158, 166, 122),
	shade: [0.5, 0.52, 0.5],
	thin: true,
} as const;
const pith = {
	from: rgb(240, 224, 190),
	to: rgb(205, 122, 112),
	shade: [0.74, 0.62, 0.6],
	thin: true,
} as const;

/** One half with its cut face and its leaf; the leaf is pressed flat where the half would roll it into the ground. */
function halved(side: Side) {
	const { object, dispose } = celled([
		[half(side), flesh],
		[cut(side), pith],
		[leafOf(side), green],
	]);
	// (The leaf is the last of it.)
	const leaf = (object.children.at(-1) as Mesh).geometry;
	const places = leaf.getAttribute("position") as BufferAttribute;
	const own = Float32Array.from(places.array);
	const at = new Vector3();
	const set = (much: number) => {
		const { x, y, turn } = rolled(side, much);
		object.matrix.makeRotationZ(turn).setPosition(x, y, 0);
		object.matrixWorldNeedsUpdate = true;
		const back = object.matrix.clone().invert();
		for (let i = 0; i < places.count; i++) {
			at.fromArray(own, i * 3).applyMatrix4(object.matrix);
			at.y = Math.max(at.y, 0.002 - BELOW);
			at.applyMatrix4(back).toArray(places.array, i * 3);
		}
		places.needsUpdate = true;
	};
	return { object, set, dispose };
}

/** The fruit as a ball, and each half of it as one that is smaller the further they have come apart. */
function bulksOf(open: number) {
	if (open <= 0) return [{ from: MIDDLE, to: MIDDLE, round: BELOW }];
	return ([1, -1] as const).map((side) => {
		const at = laid([side * 0.4 * BELOW * open, 0, 0], rolled(side, open));
		return { from: at, to: at, round: BELOW * (1 - 0.3 * open) };
	});
}
const MIDDLE = [0, 0, 0] as const;

export function createGiantPeach(): PropDrawn {
	const whole = celled([
		[fruit(), flesh],
		...leaves().map((leaf) => [leaf, green] as const),
	]);
	const halves = ([1, -1] as const).map(halved);
	const object = new Group();
	object.matrixAutoUpdate = false;
	object.add(whole.object, ...halves.map((it) => it.object));
	let open = -1;
	const set = (much: number) => {
		if (much === open) return;
		open = much;
		// Shut it is drawn whole, as if it had never been cut.
		whole.object.visible = much <= 0;
		for (const one of halves) {
			one.object.visible = much > 0;
			if (much > 0) one.set(much);
		}
	};
	set(0);
	return {
		object,
		grips,
		lies: BELOW,
		floats: FLOATS,
		bulks: bulksOf,
		opens: {
			set,
			grips: (much) => ({
				left: pulled(1, much),
				right: pulled(-1, much),
			}),
			inside: INSIDE,
		},
		dispose() {
			for (const one of [whole, ...halves]) one.dispose();
		},
	};
}
