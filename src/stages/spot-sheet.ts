/**
 * Ground-projected pool of light drawn under a spotlight or radiant subject.
 * Follows the same ground height and tabletops (`tops`) as `./contact.ts`.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	Mesh,
	type Object3D,
	ShaderMaterial,
} from "three";
import type { SpotPool } from "../parts/stage-light";
import { ABOVE_SHEET, type Ground } from "./contact";

const FIELDS = 8;
const CORNERS = (FIELDS + 1) ** 2;
const SHEET = ABOVE_SHEET - 1;

const vertexShader = /* glsl */ `
attribute vec4 aPool;
attribute vec4 aTop;
attribute vec3 aCol;
varying vec3 vAt;
varying vec4 vPool;
varying vec4 vTop;
varying vec3 vCol;
void main() {
	vAt = position;
	vPool = aPool;
	vTop = aTop;
	vCol = aCol;
	vec4 seen = modelViewMatrix * vec4(position, 1.0);
	seen.xyz *= 1.0 - 0.028 / max(length(seen.xyz), 0.1);
	gl_Position = projectionMatrix * seen;
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vAt;
varying vec4 vPool;
varying vec4 vTop;
varying vec3 vCol;
void main() {
	if (vAt.x < vTop.x || vAt.x > vTop.y || vAt.z < vTop.z || vAt.z > vTop.w) discard;
	float r = length(vAt.xz - vPool.xz) / max(vPool.w, 0.05);
	if (r > 1.0) discard;
	float core = 1.0 - smoothstep(0.68, 1.0, r);
	float rim = exp(-pow((r - 0.86) / 0.12, 2.0)) * 0.25;
	gl_FragColor = vec4(vCol * (core * 0.72 + rim), 1.0);
}
`;

export function createSpotSheet(
	into: Object3D,
	{ groundAt, tops = [] }: Pick<Ground, "groundAt" | "tops">,
) {
	const material = new ShaderMaterial({
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
	});
	const geometry = new BufferGeometry();
	for (const [name, size] of [
		["position", 3],
		["aPool", 4],
		["aTop", 4],
		["aCol", 3],
	] as const) {
		geometry.setAttribute(
			name,
			new BufferAttribute(new Float32Array(CORNERS * size), size),
		);
	}
	const index: number[] = [];
	for (let i = 0; i < FIELDS; i++) {
		for (let j = 0; j < FIELDS; j++) {
			const a = i * (FIELDS + 1) + j;
			const b = a + FIELDS + 1;
			index.push(a, b, a + 1, a + 1, b, b + 1);
		}
	}
	geometry.setIndex(index);
	geometry.setDrawRange(0, 0);

	const mesh = new Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.matrixAutoUpdate = false;
	mesh.renderOrder = SHEET;
	into.add(mesh);

	return {
		lay(spot?: SpotPool) {
			if (!spot || spot.strength <= 0.001 || spot.radius <= 0.05) {
				geometry.setDrawRange(0, 0);
				return;
			}
			const {
				at: [cx, cy, cz],
				radius,
				colour,
				strength,
			} = spot;
			const top = tops.find(
				({ high, left, right, back, front }) =>
					cy >= high - 0.1 &&
					cx > left &&
					cx < right &&
					cz > back &&
					cz < front,
			);
			const position = geometry.getAttribute("position") as BufferAttribute;
			const aPool = geometry.getAttribute("aPool") as BufferAttribute;
			const aTop = geometry.getAttribute("aTop") as BufferAttribute;
			const aCol = geometry.getAttribute("aCol") as BufferAttribute;
			const [x0, x1] = [cx - radius, cx + radius];
			const [z0, z1] = [cz - radius, cz + radius];
			const [cr, cg, cb] = colour.map((c) => c * strength) as [
				number,
				number,
				number,
			];
			for (let i = 0; i <= FIELDS; i++) {
				for (let j = 0; j <= FIELDS; j++) {
					const c = i * (FIELDS + 1) + j;
					const x = x0 + ((x1 - x0) * j) / FIELDS;
					const z = z0 + ((z1 - z0) * i) / FIELDS;
					const y = top?.high ?? groundAt(x, z);
					position.setXYZ(c, x, y, z);
					aPool.setXYZW(c, cx, y, cz, radius);
					if (top) aTop.setXYZW(c, top.left, top.right, top.back, top.front);
					else aTop.setXYZW(c, -1e6, 1e6, -1e6, 1e6);
					aCol.setXYZ(c, cr, cg, cb);
				}
			}
			for (const attr of [position, aPool, aTop, aCol]) attr.needsUpdate = true;
			geometry.setDrawRange(0, FIELDS * FIELDS * 6);
		},
		dispose() {
			mesh.removeFromParent();
			geometry.dispose();
			material.dispose();
		},
	};
}
