/** What of a thing on a stage is otherwise in its second state: what is in a cup, a flame, water that runs, a door that is open. */
import { Color, Group, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from "three";
import { mix, type V } from "../algorithms/vector";
import { type StuffName, stuffOf } from "../parts/household/kinds";
import type { Fills } from "../things/kit/thing";

/** What gives light has no side that lies in shade, nor has water that light goes through. */
export const isLit = (stuff: StuffName) =>
	stuff === "flame" || stuff === "glow" || stuff === "water";
export const colourOf = (stuff: StuffName) =>
	stuffOf(stuff).colour.map((c) => c / 255) as never as V;

/** Turns something about a joint of a thing, both from the middle of that. */
export function turning(at: V, about: V) {
	const [hinge, axis] = [new Vector3(...at), new Vector3(...about)];
	const back = new Matrix4().makeTranslation(hinge.clone().negate());
	const turn = new Quaternion();
	return (matrix: Matrix4, much: number) =>
		matrix
			.makeRotationFromQuaternion(turn.setFromAxisAngle(axis, much))
			.setPosition(hinge)
			.multiply(back);
}

/** Of how many corners what is in a cup is round. */
const ROUND = 28;
/** How high what is in a thing stands, and how far out it goes there; so little that there is hardly any is not seen. */
export function filled({ inside }: Fills, much: number) {
	const [low, top] = [inside[0]![1], inside.at(-1)![1]];
	const up = mix(low, top, much);
	const i = Math.max(
		1,
		inside.findIndex(([, high]) => high >= up - 1e-9),
	);
	const [a, b] = [inside[i - 1]!, inside[i]!];
	const part = b[1] > a[1] ? (up - a[1]) / (b[1] - a[1]) : 1;
	return { up, out: mix(a[0], b[0], part) };
}

/** What is in a thing: from above, its top is all there is to be seen of it. `middle`: how high the middle of the thing is. */
export function content(fills: Fills, middle: number) {
	const position = new Float32Array((ROUND + 1) * 3);
	const index: number[] = [];
	for (let i = 0; i < ROUND; i++) {
		const turn = (i / ROUND) * Math.PI * 2;
		position.set([Math.cos(turn), 0, Math.sin(turn)], (i + 1) * 3);
		index.push(0, ((i + 1) % ROUND) + 1, i + 1);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setIndex(index);
	const colour = colourOf(fills.stuff);
	const material = new MeshBasicMaterial({
		color: new Color().setRGB(...colour, "srgb").multiplyScalar(0.92),
	});
	const object = new Mesh(geometry, material);
	object.matrixAutoUpdate = false;
	const top = (much: number) => filled(fills, much).up - middle;
	return {
		object,
		colour,
		top,
		set(much: number) {
			object.visible = much > 0.02;
			const { up, out } = filled(fills, much);
			object.matrix.makeScale(out, 1, out).setPosition(0, up - middle, 0);
			object.matrixWorldNeedsUpdate = true;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		},
	};
}

/** How far down it goes in how many steps, how many corners it has round it, and how thick it is above and below. */
const STEPS = 10;
const SIDES = 8;
const THICK = [0.0042, 0.0026] as const;
/** What runs from the mouth of a thing, a line that falls: it goes a little on as it came out, and then straight down. */
export function stream(from: V, way: V) {
	const position = new BufferAttribute(
		new Float32Array((STEPS + 1) * SIDES * 3),
		3,
	);
	const index: number[] = [];
	for (let i = 0; i < STEPS; i++)
		for (let k = 0; k < SIDES; k++) {
			const [a, b] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)];
			index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", position);
	geometry.setIndex(index);
	const material = new MeshBasicMaterial();
	const mesh = new Mesh(geometry, material);
	const object = new Group();
	object.add(mesh);
	// (It is somewhere else each time, and hardly as large as what it runs from.)
	mesh.frustumCulled = false;
	object.visible = false;
	const [a, ahead] = [new Vector3(...from), new Vector3(...way)];
	const [b, bend, at, last] = Array.from(
		{ length: 4 },
		() => new Vector3(),
	) as [Vector3, Vector3, Vector3, Vector3];
	return {
		object,
		set(to?: V, colour?: V) {
			object.visible = to !== undefined;
			if (!to) return;
			material.color.setRGB(...(colour ?? [1, 1, 1]), "srgb");
			b.set(...to);
			const far = a.distanceTo(b);
			const down = b
				.clone()
				.sub(a)
				.divideScalar(far || 1);
			// (By any two ways that are square to it, for it is round.)
			const side = new Vector3(0, 0, 1).cross(down);
			if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
			side.normalize();
			const over = down.clone().cross(side);
			bend.copy(a).addScaledVector(ahead, far * 0.16);
			for (let i = 0; i <= STEPS; i++) {
				const t = i / STEPS;
				at.copy(a).lerp(bend, t);
				last.copy(bend).lerp(b, t);
				at.lerp(last, t);
				const thick = mix(...THICK, Math.min(1, t * 1.6));
				for (let k = 0; k < SIDES; k++) {
					const turn = (k / SIDES) * Math.PI * 2;
					last
						.copy(at)
						.addScaledVector(side, thick * Math.cos(turn))
						.addScaledVector(over, thick * Math.sin(turn));
					position.setXYZ(i * SIDES + k, last.x, last.y, last.z);
				}
			}
			position.needsUpdate = true;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		},
	};
}
