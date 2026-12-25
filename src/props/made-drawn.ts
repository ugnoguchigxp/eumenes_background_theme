/** Draws a thing that a function makes (../things) for the stage: painted as those who hold it are, its lid on its joint. */
import { Group, Matrix4, Quaternion, Vector3 } from "three";
import type { Mesh } from "../algorithms/mesh";
import { type StuffName, stuffOf } from "../parts/household/kinds";
import type { Bulk, PropDrawn } from "../player/drawn";
import type { Part } from "../things/kit/thing";
import { celled } from "./cel";
import { floatsOf, heldOf, type Held, overOf, type Staged } from "./made";

type Rgb = readonly [number, number, number];
/** What shade makes of any stuff: a little towards the blue. */
const SHADE: Rgb = [0.6, 0.56, 0.6];
/** How much darker a thing is towards its foot. */
const FOOT = 0.84;

/** A stuff of the household without its pattern: one colour, and what it is lower down. */
function paintOf(stuff: StuffName) {
	const { colour } = stuffOf(stuff);
	const rgb = (k: number) => colour.map((c) => (c / 255) * k) as never as Rgb;
	return { from: rgb(1), to: rgb(FOOT), shade: SHADE };
}

/** Shapes of one colour as one, from the middle of the thing; `much` grows from its top to its foot. */
function joined(parts: readonly Part[], { placed, thing: { size } }: Held) {
	const many = parts.reduce((n, { shape }) => n + shape.position.length, 0);
	const faces = parts.reduce((n, { shape }) => n + shape.index.length, 0);
	const [position, normal] = [new Float32Array(many), new Float32Array(many)];
	const much = new Float32Array(many / 3);
	const index = new Uint32Array(faces);
	let [corner, face] = [0, 0];
	for (const { shape } of parts) {
		for (let i = 0; i < shape.index.length; i++)
			index[face++] = shape.index[i]! + corner;
		for (let i = 0; i < shape.position.length; i += 3) {
			const [x, y, z] = shape.position.subarray(i, i + 3) as never as Rgb;
			position.set(placed([x, y, z]), corner * 3);
			const [a, b, c] = shape.normal.subarray(i, i + 3) as never as Rgb;
			normal.set([-a, b, -c], corner * 3);
			much[corner++] = 1 - y / size[1];
		}
	}
	return {
		position,
		normal,
		index,
		extra: { much: { size: 1, data: much } },
	} satisfies Mesh;
}

/** All that has the same colour is drawn at once. */
function drawn(parts: readonly Part[], held: Held) {
	const kinds = Map.groupBy(parts, ({ stuff }) => stuffOf(stuff).colour.join());
	return celled(
		[...kinds.values()].map(
			(same) => [joined(same, held), paintOf(same[0]!.stuff)] as const,
		),
	);
}

/** What takes up its room from its foot up: as a roll along the longer of its sides. */
function bulkOf({ thing: { size }, middle }: Held): Bulk {
	const [wide, high, deep] = size;
	const round = Math.min(wide, high, deep) / 2;
	const [x, z] = [wide, deep].map((it) => Math.max(0, it / 2 - round));
	const y = round - middle;
	return x! > z!
		? { from: [-x!, y, 0], to: [x!, y, 0], round }
		: { from: [0, y, -z!], to: [0, y, z!], round };
}

/** What draws a thing, whatever is asked of it. */
export const drawnBy =
	(make: Staged) =>
	(asked?: Readonly<Record<string, unknown>>): PropDrawn => {
		const held = heldOf(make, asked);
		const { thing, grips, uses, middle, opens, placed } = held;
		const object = new Group();
		object.matrixAutoUpdate = false;
		const bulks = [bulkOf(held)];
		const own = {
			object,
			grips,
			...(uses && Object.keys(uses).length > 0 && { uses }),
			lies: middle,
			floats: floatsOf(held),
			bulks: () => bulks,
		};
		const moves = ({ on }: Part) =>
			on !== undefined && on === opens?.joint.name;
		const still = drawn(
			thing.parts.filter((part) => !moves(part)),
			held,
		);
		object.add(still.object);
		if (!opens) return { ...own, dispose: still.dispose };
		const lid = drawn(thing.parts.filter(moves), held);
		object.add(lid.object);
		const { at, turns } = opens.joint;
		const hinge = new Vector3(...placed(at));
		const line = new Vector3(-turns.about[0], turns.about[1], -turns.about[2]);
		const turn = new Quaternion();
		const back = new Matrix4().makeTranslation(hinge.clone().negate());
		return {
			...own,
			opens: {
				set(much, flat) {
					const more = flat ? Math.max(0, Math.PI - turns.most) : 0;
					const own = turns.most * much + more * overOf(much);
					turn.setFromAxisAngle(line, own);
					lid.object.matrix
						.makeRotationFromQuaternion(turn)
						.setPosition(hinge)
						.multiply(back);
					lid.object.matrixWorldNeedsUpdate = true;
				},
				grips: opens.grips,
				inside: opens.inside,
				floor: true,
			},
			dispose() {
				still.dispose();
				lid.dispose();
			},
		};
	};
