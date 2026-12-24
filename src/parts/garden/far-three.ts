import {
	BufferGeometry,
	Float32BufferAttribute,
	type IUniform,
	Mesh,
	ShaderMaterial,
	type Vector3,
} from "three";
import { mix } from "../vector";

/** Which way the mountain lies (0: along x, as the gardens' way goes on the whole), and how far to its sides one sees it. */
const MOUNTAIN = { heading: 0.24, wide: 0.95 } as const;
/** Metres off that it is drawn at, and that its colours are seen through. */
const OFF = 900;
const AIR = 1250;
/** For each metre off: a little under the horizon, and what its outline never goes over at `x` (`outline` in the shader). */
const LOW = -0.012;
const over = (x: number) =>
	Math.max(
		0.09,
		Math.min(
			0.23,
			0.236 * Math.max(0, 1 - (Math.abs(x) - 0.03) / 0.8) ** 1.75,
		) +
			0.0315 * Math.exp(-(((x + 0.34) / 0.17) ** 2)) +
			0.012,
	);

const vertex = /* glsl */ `
varying vec2 vAt;
varying vec3 vWorld;
attribute vec2 aAt;
void main() {
	vAt = aAt;
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const fragment = (light: string) => /* glsl */ `
${light}
varying vec2 vAt;
varying vec3 vWorld;
float folds(vec2 p) {
	float sum = 0.0;
	float size = 0.5;
	for (int k = 0; k < 4; k++) {
		sum += size * (1.0 - abs(2.0 * noise2(p) - 1.0));
		p = mat2(1.7, 1.2, -1.2, 1.7) * p + 3.7;
		size *= 0.5;
	}
	return sum;
}
/** How high its outline is there: one broad cone, steeper to its top, with a shoulder. */
float outline(float x) {
	float off = abs(x + 0.02 * sin(x * 9.0));
	float cone = 0.236 * pow(max(0.0, 1.0 - off / 0.8), 1.75);
	float flat_ = 0.212 + 0.006 * noise2(vec2(x * 60.0, 3.0));
	float beside = (x + 0.34) / 0.17;
	float shoulder = 0.105 * exp(-beside * beside);
	return min(cone, flat_) + 0.3 * shoulder + 0.012 * (folds(vec2(x * 13.0, 1.0)) - 0.5);
}
float woods(float x) {
	// (To its sides it comes down to the land.)
	return (0.034 + 0.034 * noise2(vec2(x * 4.6 + 2.0, 7.0)) + 0.012 * noise2(vec2(x * 19.0, 9.0))) * smoothstep(${MOUNTAIN.wide.toFixed(2)}, ${(MOUNTAIN.wide - 0.45).toFixed(2)}, abs(x)) + 0.002 * noise2(vec2(x * 150.0, 4.0));
}
void main() {
	vec3 view = normalize(cameraPosition - vWorld);
	float x = vAt.x;
	float up = vAt.y;
	float px = max(fwidth(up), 1e-5);
	float top = outline(x);
	float near = woods(x);
	float shows = smoothstep(-px, px, max(top, near) - up);
	if (shows < 0.01) discard;
	// It is drained by gullies that run down from its top, the wider the lower.
	float down = clamp((top - up) / 0.24, 0.0, 1.0);
	float gully = folds(vec2(x / (0.16 + down) * 5.5, down * 1.3));
	float lean = folds(vec2((x + 0.006) / (0.16 + down) * 5.5, down * 1.3)) - gully;
	// (The sun's side of each fold, and of the whole, is the brighter.)
	float side = dot(normalize(uSunDir.xz + 1e-4), vec2(${(-Math.sin(MOUNTAIN.heading)).toFixed(4)}, ${Math.cos(MOUNTAIN.heading).toFixed(4)}));
	float lit = clamp(0.62 + side * (0.4 * smoothstep(-0.2, 0.2, x) - 0.2 - 3.4 * lean), 0.15, 1.1);
	vec3 bright = uSunColour * uSunStrength * (0.3 + 0.7 * max(uSunDir.y, 0.0)) * 0.8 * lit + mix(vec3(dot(uSkyAmbient, vec3(0.3, 0.59, 0.11))), uSkyAmbient, 0.45) * 0.8;
	float line = 0.128 + 0.05 * (gully - 0.5) + 0.025 * (noise2(vec2(x * 24.0, up * 60.0)) - 0.5) - 0.1 * uCover;
	float snow = smoothstep(-0.012, 0.016, up - line) * (1.0 - 0.45 * smoothstep(0.62, 0.86, gully));
	vec3 rock = mix(vec3(0.2, 0.225, 0.235), vec3(0.3, 0.31, 0.31), gully);
	vec3 colour = mix(rock, vec3(0.88, 0.88, 0.89), snow) * bright;
	colour = fogged(colour, ${AIR.toFixed(1)}, view);
	vec3 trees = mix(vec3(0.085, 0.125, 0.09), vec3(0.14, 0.18, 0.115), noise2(vec2(x * 70.0, up * 190.0) + 0.7 * noise2(vec2(x * 160.0, up * 420.0))));
	trees = fogged(mix(trees, vec3(0.6, 0.62, 0.65), 0.6 * uCover) * bright, ${(AIR * 0.6).toFixed(1)}, view);
	colour = mix(trees, colour, smoothstep(-px, px, up - near));
	gl_FragColor = vec4(colour, shows);
}
`;

/** A mountain with snow on it, far off behind the gardens: `mesh` goes into the scene, and stays round the eye. */
export function createFar({
	uniforms,
	light,
}: {
	uniforms: Record<string, IUniform>;
	light: string;
}) {
	const [many, position, at, index] = [
		48,
		[] as number[],
		[] as number[],
		[] as number[],
	];
	for (let k = 0; k <= many; k++) {
		const x = mix(-MOUNTAIN.wide, MOUNTAIN.wide, k / many);
		const a = MOUNTAIN.heading + x;
		for (const up of [LOW, over(x)]) {
			position.push(OFF * Math.cos(a), OFF * up, OFF * Math.sin(a));
			at.push(x, up);
		}
		if (k) index.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k - 1, 2 * k, 2 * k + 1);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("aAt", new Float32BufferAttribute(at, 2));
	geometry.setIndex(index);
	const material = new ShaderMaterial({
		uniforms,
		vertexShader: vertex,
		fragmentShader: fragment(light),
		transparent: true,
		depthWrite: false,
	});
	const mesh = new Mesh(geometry, material);
	// Over the sky and its stars (../sky).
	mesh.renderOrder = 11.5;
	mesh.frustumCulled = false;
	return {
		mesh,
		light(eye: Vector3) {
			mesh.position.copy(eye);
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		},
	};
}
