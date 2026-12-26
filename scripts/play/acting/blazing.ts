/**
 * Eyes that blaze: a light in each, and a flame that licks up from it. They are to be seen through a veil as well: so
 * they are drawn after it, and as if they were a little nearer to whoever looks than they are.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	type Group,
	Mesh,
	ShaderMaterial,
} from "three";
import { gently } from "../../../src/algorithms/vector";
import type { PersonNow } from "../../../src/play";
import type { Built } from "./built";
import { sides } from "./people";

/** Metres to either side of an eye, below it and above it, in which there is something of its fire. */
const [ASIDE, BELOW, ABOVE] = [0.05, 0.045, 0.075];
/** Metres that they are nearer than they are: more than cloth hangs off a face, and less than a head is thick. */
const NEARER = 0.075;
/** Metres that an eye is before the joint that it turns about. */
const BEFORE = 0.012;

const vertexShader = `
attribute vec3 way;
uniform float uSeed;
varying vec2 vAt;
varying float vFacing;
varying float vOwn;
void main() {
	vAt = way.xy;
	vOwn = way.z + uSeed;
	vec4 eye = modelViewMatrix * vec4(position, 1.);
	vFacing = smoothstep(-.1, .4, normalize(mat3(modelViewMatrix) * vec3(0., 0., 1.)).z);
	// (A giant's are as many times as large.)
	eye.xy += way.xy * length(modelMatrix[1].xyz);
	gl_Position = projectionMatrix * eye;
	eye.z += ${NEARER};
	vec4 near = projectionMatrix * eye;
	gl_Position.z = near.z / near.w * gl_Position.w;
}`;
const fragmentShader = `
uniform float uMuch;
uniform float uSecond;
varying vec2 vAt;
varying float vFacing;
varying float vOwn;
/** Metres to the edge of a tongue of fire so high, less than 0 in it. */
float tongue(vec2 at, float high, float wide, float own) {
	float up = at.y / high;
	float sway = .006 * sin(at.y * 130. - uSecond * 13. + own * 5.) * max(up, 0.);
	return abs(at.x + sway) - wide * pow(max(0., 1. - max(up, 0.)), .75) + step(1., up) + step(at.y, -.006);
}
void main() {
	float t = uSecond;
	float beat = .5 + .3 * sin(t * 11. + vOwn * 3.) + .2 * sin(t * 17.3 + vOwn);
	float high = (.034 + .016 * beat) * uMuch;
	float outer = smoothstep(.0014, -.0014, tongue(vAt, high, .0125, vOwn));
	float inner = smoothstep(.0014, -.0014, tongue(vAt, high * .58, .0075, vOwn + .4));
	float heart = smoothstep(.0095, .0065, length(vAt * vec2(.85, 1.25)));
	float round = dot(vAt, vAt);
	float glow = exp(-round / .00042) * (.5 + .12 * beat);
	vec3 fire = glow * vec3(.82, .43, .2) + outer * vec3(.62, .3, .12) + inner * vec3(.3, .26, .12) + heart * vec3(.62, .58, .44);
	gl_FragColor = vec4(fire * uMuch * vFacing, 1.);
}`;

/** For somebody whose bones are in this group. */
export function blazing(group: Group, { rig, joints, seed }: Built) {
	const head = group.getObjectByName("head")!;
	const at = (name: string) => rig.names.indexOf(name) * 3;
	const [position, way, index]: number[][] = [[], [], []];
	for (const [i, { side }] of sides.entries()) {
		const eye = [0, 1, 2].map(
			(k) => joints[at(`${side}_eye`) + k]! - joints[at("head") + k]!,
		);
		eye[2]! += BEFORE;
		for (const [x, y] of [
			[-ASIDE, -BELOW],
			[ASIDE, -BELOW],
			[ASIDE, ABOVE],
			[-ASIDE, ABOVE],
		] as const) {
			position!.push(...eye);
			way!.push(x, y, i);
		}
		index!.push(...[0, 1, 2, 0, 2, 3].map((it) => it + i * 4));
	}
	const geometry = new BufferGeometry();
	const put = (name: string, all: number[]) =>
		geometry.setAttribute(name, new BufferAttribute(Float32Array.from(all), 3));
	put("position", position!);
	put("way", way!);
	geometry.setIndex(index!);
	const uniforms = {
		uMuch: { value: 0 },
		uSecond: { value: 0 },
		uSeed: { value: seed % 7 },
	};
	const mesh = new Mesh(
		geometry,
		new ShaderMaterial({
			uniforms,
			vertexShader,
			fragmentShader,
			blending: AdditiveBlending,
			transparent: true,
			depthWrite: false,
		}),
	);
	mesh.frustumCulled = false;
	mesh.castShadow = false;
	mesh.renderOrder = 5;
	head.add(mesh);
	return ({ feels }: PersonNow, second: number) => {
		const how = gently(feels?.how ?? 0);
		const much =
			feels?.mood === "blazing"
				? how
				: feels?.before === "blazing"
					? 1 - how
					: 0;
		mesh.visible = much > 0.01;
		uniforms.uMuch.value = much;
		uniforms.uSecond.value = second;
	};
}
