/** Draws a prop that was modelled in Blender: painted as those who hold it are, its lid on its joint. */
import { Group, Matrix4 } from "three";
import { about, add, sub, type V } from "../../algorithms/vector";
import type { Bulk, Grip, Grips, PropDrawn } from "../../player/drawn";
import { celledPieces } from "../cel";
import { followed } from "../made";
import { fetched, type FileName } from "./load";
import { fileOf, type Model, type ModelName, models } from "./plans";

type Asked = Readonly<Record<string, unknown>>;

const mirrored = ({ palm: [x, y, z], into: [a, b, c] }: Grip): Grip => ({
	palm: [-x, y, z],
	into: [-a, b, c],
});
const pair = (left: Grip): Grips => ({ left, right: mirrored(left) });

/** What takes up its room from its foot up, from its middle: as a roll along the longer of its sides. */
function bulksOf({ size: [wide, high, deep], raised }: Model): Bulk[] {
	const round = Math.min(wide, deep) / 2;
	const x = Math.max(0, wide / 2 - round);
	const roll = (y: number, r = round): Bulk => ({
		from: [-x, y - high / 2, 0],
		to: [x, y - high / 2, 0],
		round: r,
	});
	// (One on a stand is narrower down there, and wide again at the top.)
	return raised
		? [roll(high - round), roll(round * 0.7, round * 0.7)]
		: [roll(Math.min(round, high / 2))];
}

export const drawnModel =
	(name: ModelName) =>
	(asked: Asked = {}): PropDrawn => {
		const model: Model = models[name];
		const { size, grip, opens } = model;
		const middle: V = [0, size[1] / 2, 0];
		const object = new Group();
		object.matrixAutoUpdate = false;
		const lid = new Group();
		lid.matrixAutoUpdate = false;
		object.add(lid);
		let gone = false;
		const all: { dispose(): void }[] = [];
		const ready = fetched(fileOf(name, asked) as FileName).then((pieces) => {
			for (const moves of [false, true]) {
				const own = pieces.filter((it) => it.lid === moves);
				for (const { geometry } of own)
					geometry.translate(-middle[0], -middle[1], -middle[2]);
				const drawn = celledPieces(own);
				all.push(drawn);
				(moves ? lid : object).add(drawn.object);
			}
			if (gone) for (const each of all) each.dispose();
		});
		// (Whoever waits for it is told if it fails; that nobody waits is no error.)
		ready.catch(() => {});
		const bulks = bulksOf(model);
		const palm: V = grip?.palm ?? [size[0] / 2, size[1] / 2, 0];
		const own: PropDrawn = {
			object,
			ready,
			grips: {
				...pair({ palm: sub(palm, middle), into: grip?.into ?? [-1, 0, 0] }),
				thick: Math.max(0.12, size[2] / 2 + 0.01),
			},
			lies: middle[1],
			floats: 0,
			bulks: () => bulks,
			...(model.raised && { raised: true }),
			...(model.wears && { wears: { on: model.wears } }),
			dispose() {
				gone = true;
				for (const each of all) each.dispose();
			},
		};
		if (!opens) return own;
		const { at, most, edge, inside } = opens;
		const hinge = sub(at, middle);
		const back = new Matrix4().makeTranslation(-hinge[0], -hinge[1], -hinge[2]);
		return {
			...own,
			opens: {
				set(much) {
					lid.matrix
						.makeRotationX(most * much)
						.setPosition(...hinge)
						.multiply(back);
					lid.matrixWorldNeedsUpdate = true;
				},
				grips(much) {
					const turn = (it: V) => about([1, 0, 0], most * followed(much), it);
					return pair({
						palm: add(hinge, turn(sub(edge, at))),
						// (Against its edge and a little toward each other: so no wrist has to turn far.)
						into: turn([-0.8, 0, 0.6]),
					});
				},
				inside: sub(inside, middle),
				floor: true,
			},
		};
	};
/** All of them, by their names. */
export const modelled = Object.fromEntries(
	(Object.keys(models) as ModelName[]).map((name) => [name, drawnModel(name)]),
);
