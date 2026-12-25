import {
	Group,
	Mesh,
	MeshStandardMaterial,
	BoxGeometry,
	type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export const paneX = 0.39;

export function carriage() {
	const inside = new Group();
	const wall = new Group();
	const box = (
		parent: Object3D,
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		color: number,
		r = 0,
	) => {
		const mesh = new Mesh(
			r ? new RoundedBoxGeometry(w, h, d, 3, r) : new BoxGeometry(w, h, d),
			new MeshStandardMaterial({ color }),
		);
		mesh.position.set(x, y, z);
		parent.add(mesh);
		return mesh;
	};
	for (const z of [0, -1.1, -2.2]) {
		for (const x of [0, -0.55]) {
			const seat = new Group();
			inside.add(seat);
			seat.position.set(x, 0, z);
			const teal = 0x305456;
			box(seat, 0, 0.386, 0, 0.53, 0.108, 0.48, teal, 0.04);
			box(seat, 0, 0.827, -0.237, 0.53, 0.96, 0.14, teal, 0.065).rotation.x =
				-0.105;
			box(seat, 0, 1.188, -0.276, 0.49, 0.265, 0.16, 0x416867, 0.07);
			box(seat, 0, 1.216, -0.267, 0.33, 0.225, 0.166, 0xd7cbaf, 0.032);
			for (const y of [1.122, 1.13])
				box(seat, 0, y, -0.1835, 0.275, 0.002, 0.0015, 0xb8a983);
			for (const sign of [-1, 1]) {
				box(
					seat,
					sign * 0.229,
					0.834,
					-0.18,
					0.078,
					0.796,
					0.105,
					0x365f60,
					0.038,
				).rotation.x = -0.105;
				box(
					seat,
					sign * 0.194,
					0.833,
					-0.135,
					0.004,
					0.72,
					0.006,
					0xb89d70,
				).rotation.x = -0.105;
			}
			box(seat, 0.268, 0.615, 0.043, 0.057, 0.052, 0.436, 0x634033, 0.023);
			box(seat, 0.268, 0.47, -0.12, 0.039, 0.296, 0.052, 0x887568);
		}
		const post = z - 0.538;
		box(wall, 0.425, 1.17, post, 0.122, 1.18, 0.104, 0x94735a, 0.015);
		for (const d of [-1, 1]) {
			box(
				wall,
				0.406,
				1.17,
				post + 0.055 * d,
				0.066,
				1.1,
				0.028,
				0x342e31,
				0.01,
			);
			box(
				wall,
				0.357,
				1.17,
				post + 0.044 * d,
				0.018,
				1.12,
				0.012,
				0xc0a47b,
				0.004,
			);
		}
	}
	for (const [x, y, w, h, color] of [
		[0.42, 0.345, 0.12, 0.69, 0x9a6543],
		[0.37, 0.713, 0.208, 0.058, 0x684535],
		[0.38, 0.75, 0.092, 0.025, 0xc0a77b],
		[0.4, 0.771, 0.061, 0.025, 0x252a2d],
		[0.4, 1.607, 0.061, 0.025, 0x292832],
		[0.38, 1.648, 0.16, 0.056, 0x93674a],
		[0.412, 1.95, 0.12, 0.57, 0xc1ab89],
	] as const)
		box(wall, x, y, 0, w, h, 7, color, 0.008);
	box(inside, -1, 1, -3, 3, 3, 0.03, 0x6d5141);
	box(inside, -1, 0, 0, 3, 0.02, 7, 0x433931);
	return {
		inside,
		wall,
		dispose() {
			for (const group of [inside, wall])
				group.traverse((item) => {
					if (item instanceof Mesh) {
						item.geometry.dispose();
						item.material.dispose();
					}
				});
		},
	};
}
