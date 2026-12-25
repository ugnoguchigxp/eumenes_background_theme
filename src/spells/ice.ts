import { DoubleSide, Matrix4, Vector3 } from "three";
import { randomOf } from "../algorithms/random";
import { clamp, scale, smooth, type V } from "../algorithms/vector";
import { LOW, lowGlsl } from "./kit/dust";
import { nowGlsl, visionNoise } from "./kit/glsl";
import { spell } from "./kit/spell";
import { geometryOf, order, standing } from "./kit/tools";
import { plans } from "./plans";

/** Seconds that a crystal takes to grow, and when they go again. */
const GROWS = 0.16;
const GOES = [1.75, 2.15] as const;
/** The most crystals there may be. */
const MANY = 34;

const vertex = /* glsl */ `
varying vec3 vPlace;
varying vec3 vFaces;
varying float vUp;
void main() {
	vUp = position.y;
	vec4 at = modelMatrix * vec4(position, 1.0);
	vPlace = at.xyz;
	vFaces = mat3(modelMatrix) * normal;
	gl_Position = projectionMatrix * viewMatrix * at;
}
`;
const fragment = /* glsl */ `
varying vec3 vPlace;
varying vec3 vFaces;
varying float vUp;
${visionNoise}
${nowGlsl}
const vec3 LAMP = vec3(-0.303, 0.808, -0.505);
void main() {
	vec3 way = normalize(vPlace - cameraPosition);
	vec3 n = normalize(vFaces);
	if (dot(n, way) > 0.0) n = -n;
	float mirrors = 0.04 + 0.96 * pow(1.0 - max(dot(-way, n), 0.0), 3.0);
	vec3 back = reflect(way, n);
	vec3 seen = mix(uSky * 0.4, uSky * 1.7, smoothstep(-0.2, 0.7, back.y));
	// Cracks and clouds within it, seen where the light is bent to.
	vec3 q = vPlace + refract(way, n, 0.76) * 0.09;
	float crack = smoothstep(0.07, 0.0, abs(vFbm(q * 9.0) - 0.5));
	float white = smoothstep(0.45, 0.75, vFbm(q * 14.0 + 5.0));
	vec3 body = uSky * mix(vec3(0.56, 0.68, 0.72), vec3(0.88, 0.94, 0.96), clamp(crack * 0.7 + white * 0.5 + 0.25 * vUp, 0.0, 1.0));
	float cover = clamp(0.5 + 0.35 * crack + 0.25 * white, 0.0, 0.92);
	float lit = 1.15 + 0.6 * max(dot(n, LAMP), 0.0);
	float glint = pow(max(dot(back, LAMP), 0.0), 40.0);
	gl_FragColor = vec4(min(body * cover * lit * (1.0 - mirrors) + seen * mirrors + glint * 0.8, 1.0), clamp(cover + mirrors, 0.0, 1.0));
}
`;

/** A pointed column of six sides, one high and about two across, none quite like another. */
function crystal(seed: number) {
	const chance = randomOf(seed, 61);
	const rim = Array.from({ length: 6 }, (_, i) => {
		const turn = (i / 6) * Math.PI * 2 + (chance() - 0.5) * 0.35;
		const out = 0.8 + 0.3 * chance();
		return [Math.cos(turn) * out, 0.6 + 0.25 * chance(), Math.sin(turn) * out];
	}) as [number, number, number][];
	const tip = new Vector3((chance() - 0.5) * 0.7, 1, (chance() - 0.5) * 0.7);
	const [position, normal] = [[] as number[], [] as number[]];
	const face = (...corners: [Vector3, Vector3, Vector3]) => {
		const [a, b, c] = corners;
		const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
		for (const p of corners) {
			position.push(...p.toArray());
			// (It is drawn out many times its width: its sides look aside, and hardly up.)
			normal.push(n.x, n.y * 0.15, n.z);
		}
	};
	rim.forEach(([x, high, z], i) => {
		const [x2, high2, z2] = rim[(i + 1) % 6]!;
		const low = [new Vector3(x, 0, z), new Vector3(x2, 0, z2)] as const;
		const up = [
			new Vector3(x * 0.85, high, z * 0.85),
			new Vector3(x2 * 0.85, high2, z2 * 0.85),
		] as const;
		face(low[0], up[0], low[1]);
		face(low[1], up[0], up[1]);
		face(up[0], tip, up[1]);
	});
	return geometryOf(position, undefined, { normal: [3, normal] });
}

export const ice = spell(plans.ice, (tools) => {
	const { asked, size, to, held, ground, foot, way, sky, seed, chance } = tools;
	const put = (k: number, shown: Parameters<typeof tools.mesh>[1]["shown"]) => {
		const mesh = tools.mesh(crystal(seed * 64 + k), {
			vertex,
			fragment,
			at: order.solid,
			// (Its far sides are seen through the near ones, but not those of the next.)
			more: { side: DoubleSide, depthWrite: true },
			shown,
		});
		mesh.matrixAutoUpdate = false;
		return mesh;
	};

	const lance = put(63, ({ gather, after }) => gather > 0 && after <= 0);
	const ahead = new Vector3(...way);
	const aside = new Vector3(0, 1, 0).cross(ahead);
	if (aside.lengthSq() < 1e-6) aside.set(1, 0, 0);
	aside.normalize();
	const pointed = new Matrix4().makeBasis(
		aside,
		ahead,
		aside.clone().cross(ahead),
	);
	// (On a palm it is shorter: it would hide the face over it.)
	const long = (held ? 0.6 : 1) * size;
	tools.each(({ gather, at }) => {
		const grown = long * smooth(0, 0.95, gather) + 1e-4;
		lance.matrix
			.copy(pointed)
			.scale(new Vector3(0.05 * grown, 0.7 * grown, 0.05 * grown))
			.setPosition(new Vector3(...at).addScaledVector(ahead, -0.35 * grown));
		lance.matrixWorldNeedsUpdate = true;
	});

	const many = Math.round(MANY * asked.spikes);
	for (let k = 0; k < many; k++) {
		// Highest in the middle, but for the place where somebody stands.
		const out = Math.sqrt((k + 0.5) / many);
		const [turn, r] = [k * 2.399, (0.3 + 0.55 * out) * size];
		const [x, z] = [
			to[0] + Math.cos(turn) * r,
			to[2] + Math.sin(turn) * r * 0.85,
		];
		const high = size * (0.95 - 0.7 * out) * (0.6 + 0.7 * chance());
		const wide = high * 0.13;
		const stood = new Matrix4()
			.makeRotationX(Math.sin(turn) * 0.45)
			.multiply(new Matrix4().makeRotationZ(-Math.cos(turn) * 0.45))
			.multiply(new Matrix4().makeRotationY(chance() * 6));
		const y = ground(x, z) - 0.03;
		const late = 0.02 + 0.09 * out;
		const mesh = put(k, ({ after }) => after > late && after < GOES[1]);
		tools.each(({ after }) => {
			const grown = 1 - (1 - clamp((after - late) / GROWS)) ** 3;
			const left = 1 - smooth(...GOES, after);
			mesh.matrix
				.makeTranslation(x, y, z)
				.multiply(stood)
				.scale(
					new Vector3(
						wide * (0.4 + 0.6 * left),
						Math.max(high * grown * left, 1e-4),
						wide * (0.4 + 0.6 * left),
					),
				);
			mesh.matrixWorldNeedsUpdate = true;
		});
	}
	tools.bits({
		many: 90,
		since: ({ after }) => after,
		from: to,
		aside: 2.6 * size,
		up: 2.4 * size,
		falls: 8,
		wide: 0.014,
		lasts: 1.1,
		colour: scale([sky[0] * 1.35, sky[1] * 1.4, sky[2] * 1.42], 1) as V,
		glows: 0.3,
	});
	tools.stain(
		[0.82 * sky[0], 0.92 * sky[1], 0.96 * sky[2]],
		1.7 * size,
		({ after }) => ({
			much: after > 0 ? 0.75 * (1 - smooth(1.6, 2.2, after)) : 0,
			wide: 1.5 * size * smooth(0, 0.6, after),
		}),
		"much = smoothstep(wide, wide * 0.4, length(on) + 1.2 * abs(vFbm(vec3(on * 6.0, 2.0)) - 0.5)) * (0.55 + 0.45 * vFbm(vec3(on * 22.0, 4.0)));",
	);
	const cold = [0.88 * sky[0], 0.95 * sky[1], 0.98 * sky[2]] as const;
	tools.cloud(
		lowGlsl(cold, 1.6, 0.7, [1.2, 2.1]),
		20,
		({ after }) =>
			after > 0 ? standing(foot, 1.5 * size, 0.7 * size) : undefined,
		LOW,
	);
	tools.gives(({ gather, after, at }) => ({
		at: after > 0 ? to : at,
		colour: scale(
			[0.75, 0.92, 1],
			(after > 0 ? 0.1 * (1 - smooth(1, 2, after)) : 0.05 * gather) * size,
		),
		dark: 0,
	}));
});
