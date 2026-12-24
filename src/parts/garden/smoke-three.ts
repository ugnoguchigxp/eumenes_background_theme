import {
	Group,
	type IUniform,
	Mesh,
	PlaneGeometry,
	ShaderMaterial,
	Vector2,
} from "three";
import type { V } from "../vector";

/** Metres: how high the smoke is still seen, how wide its card is, and from how far off. */
const HIGH = 3.2;
const WIDE = 1.9;
const REACH = 70;

const vertex = /* glsl */ `
varying vec2 vAt;
varying vec3 vWorld;
void main() {
	vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	vec2 away = normalize(foot.xz - cameraPosition.xz + 1e-4);
	vAt = vec2(position.x, position.y + 0.5);
	vWorld = foot + vec3(-away.y * vAt.x * ${WIDE.toFixed(1)}, vAt.y * ${HIGH.toFixed(1)}, away.x * vAt.x * ${WIDE.toFixed(1)});
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const fragment = (light: string) => /* glsl */ `
${light}
uniform vec2 uDrift;
varying vec2 vAt;
varying vec3 vWorld;
/** Threads of smoke that rise side by side, wind about one another and fray. */
void main() {
	float up = vAt.y;
	float sum = 0.0;
	for (int k = 0; k < 3; k++) {
		float own = float(k) * 7.3;
		float swings = noise2(vec2(up * 2.6 - uClock * 0.34 + own, own)) - 0.5;
		float curls = noise2(vec2(up * 7.0 - uClock * 0.8 + own, own + 3.0)) - 0.5;
		float x = vAt.x - (float(k) - 1.0) * 0.045 * (1.0 - up) - up * (0.42 * swings + 0.1 * curls) - uDrift.x * up * up;
		float wide = 0.012 + 0.13 * up * up + 0.05 * up;
		float thread = exp(-x * x / (wide * wide));
		// (The wider, the thinner.)
		sum += thread * 0.024 / (wide + 0.012) * (0.55 + 0.9 * noise2(vec2(up * 5.0 - uClock * 0.55 + own, x * 9.0)));
	}
	sum *= smoothstep(0.0, 0.02, up) * smoothstep(1.0, 0.3, up) * smoothstep(0.5, 0.34, abs(vAt.x)) * uDrift.y;
	if (sum < 0.004) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	float shade = shadowAt(vWorld, vec3(0.0, 1.0, 0.0));
	vec3 all = litWith(vec3(0.0, 1.0, 0.0), shade);
	// (With the sun behind it, it shines.)
	all += uSunColour * uSunStrength * 0.5 * pow(max(dot(-view, uSunDir), 0.0), 3.0) * (1.0 - shade * uShadowStrength);
	gl_FragColor = vec4(fogged(vec3(0.62, 0.635, 0.66) * all, dist, view), min(0.5, 0.62 * sum) * smoothstep(${REACH.toFixed(1)}, ${(REACH - 15).toFixed(1)}, dist));
}
`;

/** The smoke of what burns in a garden's censers: `group` goes into its scene; `base`: where on the land that has its origin. */
export function createSmoke({
	uniforms: shared,
	light,
	base,
}: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: { x: number; y: number };
}) {
	const uniforms = { ...shared, uDrift: { value: new Vector2(0, 1) } };
	const card = new PlaneGeometry(1, 1, 1, 1);
	const material = new ShaderMaterial({
		uniforms,
		vertexShader: vertex,
		fragmentShader: fragment(light),
		transparent: true,
		depthWrite: false,
	});
	const group = new Group();
	const all = new Map<Mesh, V>();
	const settle = (mesh: Mesh, [x, y, z]: V) =>
		mesh.position.set(x - base.x, y, z - base.y);
	return {
		group,
		/** Has some rise there on the land; answers how to put it out. */
		rise(at: V) {
			const mesh = new Mesh(card, material);
			mesh.frustumCulled = false;
			mesh.renderOrder = 20;
			all.set(mesh, at);
			settle(mesh, at);
			group.add(mesh);
			return () => {
				all.delete(mesh);
				group.remove(mesh);
			};
		},
		rebase() {
			for (const [mesh, at] of all) settle(mesh, at);
		},
		/** Before each picture. Rain and a strong wind leave little of it. */
		light({ wind, rain }: { wind: number; rain: number }) {
			uniforms.uDrift.value.set(
				Math.min(0.32, 0.05 + 0.03 * wind),
				(1 - 0.8 * rain) * (1 - 0.6 * Math.min(1, wind / 12)),
			);
		},
		dispose() {
			group.clear();
			all.clear();
			card.dispose();
			material.dispose();
		},
	};
}
