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
	const empty = () => new Float32Array(many * 3);
	const shape = { position: empty(), colour: empty() };
	const shaped = shaping(ground);
	const { object, dispose } = celled([
		[
			{
				position: shape.position,
				normal: empty(),
				index,
				extra: { much: { size: 1, data: new Float32Array(many) } },
			},
			// (It has no line round it: it goes over into the ground.)
			{ from: [1, 1, 1], to: [1, 1, 1], shade: [0.66, 0.63, 0.7], thin: true },
		],
	]);
	const { geometry } = object.children[0] as Mesh<BufferGeometry>;
	const painted = geometry.getAttribute("color") as BufferAttribute;
	const mixed = new Color();
	/** Seconds since it began to come open. */
	let seconds = -Infinity;
	const set = (open: number) => {
		shaped(dugAt(seconds, open), shape);
		for (let i = 0; i < many; i++) {
			const [r, g, b] = shape.colour.subarray(i * 3, i * 3 + 3);
			mixed.setRGB(r!, g!, b!, "srgb").toArray(painted.array, i * 3);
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
