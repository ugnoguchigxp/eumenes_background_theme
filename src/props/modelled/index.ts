/** Draws a prop that was modelled in Blender: painted as those who hold it are, its lid on its joint. */
import {
	Color,
	DataTexture,
	Group,
	LinearFilter,
	LinearMipmapLinearFilter,
	Matrix4,
	SRGBColorSpace,
	Vector3,
} from "three";
import { about, add, sub, type V } from "../../algorithms/vector";
import type { Bulk, Grip, Grips, PropDrawn } from "../../player/drawn";
import { celledPieces } from "../cel";
import { followed } from "../made";
import { grinding } from "./grinding";
import { liveryOf, type Picture } from "./livery";
import { fetched, type FileName, type Piece } from "./load";
import { isRolling, rolling, type Rolling } from "./rolling";
import { playing } from "./playing";
import { isRunning, running } from "./running";
import { fileOf, type Model, type ModelName, models } from "./plans";

type Asked = Readonly<Record<string, unknown>>;

const mirrored = ({ palm: [x, y, z], into: [a, b, c] }: Grip): Grip => ({
	palm: [-x, y, z],
	into: [-a, b, c],
});
const pair = (left: Grip): Grips => ({ left, right: mirrored(left) });

/** What takes up its room from its foot up, from its middle: as a roll along the longer of its sides. */
function bulksOf({ size: [wide, high, deep], raised, bulks }: Model): Bulk[] {
	const down = ([x, y, z]: V): V => [x, y - high / 2, z];
	if (bulks)
		return bulks.map(({ from, to, round }) => ({
			from: down(from),
			to: down(to),
			round,
		}));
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

/** At what part of its fall something comes to the ground, and how high it hops again, of what it hopped first. */
const LANDS = 0.7;
const AGAIN = 0.24;
const arc = (t: number) => 4 * t * (1 - t);
/** Where a piece is that has fallen so far, the line that it turns about going through `at`. */
function fallen(
	{ about, most, by, hops }: NonNullable<Model["falls"]>,
	much: number,
	at: V,
) {
	const hop =
		much < LANDS
			? arc(much / LANDS)
			: AGAIN * arc((much - LANDS) / (1 - LANDS));
	const to = new Vector3(...at)
		.addScaledVector(new Vector3(...by), much)
		.add(new Vector3(0, hops * hop, 0));
	return new Matrix4()
		.makeRotationAxis(new Vector3(...about).normalize(), most * much)
		.setPosition(to)
		.multiply(new Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
}

function textureOf({ data, width, height }: Picture) {
	const texture = new DataTexture(data, width, height);
	texture.colorSpace = SRGBColorSpace;
	texture.magFilter = LinearFilter;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.generateMipmaps = true;
	// (Most of it is seen at a slant.)
	texture.anisotropy = 8;
	texture.needsUpdate = true;
	return texture;
}
/** The same pieces, painted: a picture on what has a place on one, and a colour on what has not. */
function paintedBy(pieces: readonly Piece[], asked: Asked): Piece[] {
	const { pictures, colours } = liveryOf(asked);
	return pieces.map((piece) => {
		const { stuff } = piece;
		const picture = pictures[stuff as keyof typeof pictures];
		if (picture)
			return {
				...piece,
				colour: new Color(1, 1, 1),
				map: textureOf(picture),
				printed: true,
			};
		const rgb = colours[stuff as keyof typeof colours];
		return rgb
			? { ...piece, colour: new Color().setRGB(...rgb, "srgb") }
			: piece;
	});
}

export const drawnModel =
	(name: ModelName) =>
	(asked: Asked = {}): PropDrawn => {
		const model: Model = models[name];
		const { size, grip, opens, falls, fold, rolls, of } = model;
		const middle: V = [0, size[1] / 2, 0];
		const object = new Group();
		object.matrixAutoUpdate = false;
		const lid = new Group();
		lid.matrixAutoUpdate = false;
		object.add(lid);
		let gone = false;
		const all: { dispose(): void }[] = [];
		const parts: Rolling | undefined = rolls && rolling(rolls, middle);
		if (parts) object.add(parts.object);
		const word = String((of && asked[of.name]) ?? of?.usual ?? "");
		const runs = model.runs?.[word];
		const run = runs && running(runs, lid, middle);
		if (run) object.add(run.object);
		const plays = model.plays?.[word];
		const play = plays && playing(plays, middle);
		if (play) object.add(play.object);
		if (play && model.looksBack) play.object.rotation.y = Math.PI;
		const grinds = runs?.grinds && grinding(runs, runs.grinds, middle);
		const loads = fetched(fileOf(name, asked) as FileName).then((plain) => {
			const pieces = model.paints ? paintedBy(plain, asked) : plain;
			for (const { geometry } of pieces)
				geometry.translate(-middle[0], -middle[1], -middle[2]);
			const put = (own: Piece[], to: Group) => {
				const drawn = celledPieces(own);
				all.push(drawn);
				to.add(drawn.object);
			};
			const goes = (it: Piece) =>
				(!!parts && isRolling(it.part)) ||
				(!!run && isRunning(it.part)) ||
				!!play?.groups.has(it.part);
			for (const moves of [false, true])
				put(
					pieces.filter((it) => it.lid === moves && !goes(it)),
					moves ? lid : object,
				);
			for (const [name, group] of Object.entries(parts?.groups ?? {}))
				put(
					pieces.filter((it) => it.part === name),
					group,
				);
			for (const it of pieces)
				if (run && isRunning(it.part)) put([it], run.groupOf(it.part));
			for (const [name, group] of play?.groups ?? [])
				put(
					pieces.filter((it) => it.part === name),
					group,
				);
			if (gone) for (const each of all) each.dispose();
		});
		const ready = parts
			? Promise.all([loads, parts.ready]).then(() => {})
			: loads;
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
			...(parts && { rolls: parts.set }),
			...(run && {
				runs(seconds) {
					run.set(seconds);
					grinds?.set(seconds);
				},
			}),
			...(grinds && { sparks: grinds }),
			...(play && { runs: play.set }),
			...(model.raised && { raised: true }),
			...(model.wears && { wears: { on: model.wears } }),
			dispose() {
				gone = true;
				parts?.dispose();
				grinds?.dispose();
				for (const each of all) each.dispose();
			},
		};
		if (falls) {
			const { at, inside = middle } = falls;
			return {
				...own,
				opens: {
					set(much) {
						lid.matrix.copy(fallen(falls, much, sub(at, middle)));
						lid.matrixWorldNeedsUpdate = true;
					},
					// (Nobody's hands open it.)
					grips: () => own.grips as Grips,
					inside: sub(inside, middle),
					floor: true,
				},
			};
		}
		const joint = fold ?? opens;
		if (!joint) return own;
		const { at, most, edge } = joint;
		const hinge = sub(at, middle);
		const back = new Matrix4().makeTranslation(-hinge[0], -hinge[1], -hinge[2]);
		const turns = (much: number) => {
			lid.matrix
				.makeRotationX(most * much)
				.setPosition(...hinge)
				.multiply(back);
			lid.matrixWorldNeedsUpdate = true;
		};
		if (!opens)
			return {
				...own,
				turns,
				works(much) {
					const turn = (it: V) => about([1, 0, 0], most * much, it);
					return {
						palm: add(hinge, turn(sub(edge, at))),
						into: [1, 0, 0],
						along: turn([0, 1, 0]),
						tips: true,
					};
				},
			};
		return {
			...own,
			opens: {
				set: turns,
				grips(much) {
					const turn = (it: V) => about([1, 0, 0], most * followed(much), it);
					return pair({
						palm: add(hinge, turn(sub(edge, at))),
						// (Against its edge and a little toward each other: so no wrist has to turn far.)
						into: turn([-0.8, 0, 0.6]),
					});
				},
				inside: sub(opens.inside, middle),
				floor: true,
			},
		};
	};
/** All of them, by their names. */
export const modelled = Object.fromEntries(
	(Object.keys(models) as ModelName[]).map((name) => [name, drawnModel(name)]),
);
