/** A hole in the ground, as it is dug: ./shape.ts says where all of it is. */
import { BufferAttribute, type BufferGeometry, Color, type Mesh } from "three";
import { mended, understood } from "../../algorithms/values";
import type { PropDrawn } from "../../player/drawn";
import { celled } from "../cel";
import { asks, SIZE } from "./plan";
import { dugAt, facesOf, shaping } from "./shape";

/** Metres from its middle to the middle of either hand that would be on it, if there were any. */
const EDGE = 0.4;

export function createDughole(
	asked: Readonly<Record<string, unknown>> = {},
): PropDrawn {
	const { ground } = understood(asks, mended(asks, asked));
	const index = facesOf();
	const many = 1 + index.reduce((most, i) => Math.max(most, i), 0);
	const empty = (each: number) => new Float32Array(many * each);
	const shape = { position: empty(3), colour: empty(4) };
	const shaped = shaping(ground);
	const { object, dispose } = celled([
		[
			{
				position: shape.position,
				normal: empty(3),
				index,
				extra: { much: { size: 1, data: empty(1) } },
			},
			// (It has no line round it, and in snow hardly a shade: it goes over into the ground.)
			{
				from: [1, 1, 1],
				to: [1, 1, 1],
				shade: ground === "snow" ? [0.87, 0.85, 0.86] : [0.66, 0.63, 0.7],
				thin: true,
				covers: 1,
			},
		],
	]);
	const { geometry } = object.children[0] as Mesh<BufferGeometry>;
	const painted = new BufferAttribute(empty(4), 4);
	geometry.setAttribute("color", painted);
	const mixed = new Color();
	/** Seconds since it began to come open. */
	let seconds = -Infinity;
	const set = (open: number) => {
		shaped(dugAt(seconds, open), shape);
		for (let i = 0; i < many; i++) {
			const [r, g, b, covers] = shape.colour.subarray(i * 4, i * 4 + 4);
			mixed.setRGB(r!, g!, b!, "srgb");
			painted.setXYZW(i, mixed.r, mixed.g, mixed.b, covers!);
		}
		painted.needsUpdate = true;
		geometry.getAttribute("position").needsUpdate = true;
		geometry.computeVertexNormals();
		geometry.computeBoundingSphere();
	};
	set(0);
	return {
		object,
		grips: {},
		uses: { dig: { at: [0, 0, 0] } },
		lies: 0,
		floats: 0,
		runs(own) {
			seconds = own;
		},
		opens: {
			set,
			// (Nobody's hands open it.)
			grips: () => ({
				left: { palm: [EDGE, 0, 0], into: [-1, 0, 0] },
				right: { palm: [-EDGE, 0, 0], into: [1, 0, 0] },
			}),
			inside: [0, 0.02, 0],
			floor: true,
		},
		bulks: (open) => {
			const round = 0.02 + 0.08 * open;
			const far = SIZE[0] / 2 - 0.2;
			return [{ from: [-far, 0, 0], to: [far, 0, 0], round }];
		},
		dispose,
	};
}
