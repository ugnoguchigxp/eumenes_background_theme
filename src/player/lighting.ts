/**
 * Dramatic stage lighting rendered in `stage.air`: spotlight cone, subjective radiant halo and rising motes,
 * and cool gloom haze. Everything is computed purely from `second`, camera framing, and target position.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	CylinderGeometry,
	DoubleSide,
	Group,
	MathUtils,
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	Points,
	ShaderMaterial,
	Vector3,
} from "three";
import type {
	CueLight,
	PostGrade,
	SpotPool,
	StageCue,
} from "../parts/stage-light";
import type { LightNow } from "../play";
import type { Seen } from "./drawn";

const SPOT_COL = [0.97, 0.93, 0.84] as const;
const SHOCK_COL = [0.82, 0.84, 0.9] as const;
/** (Faint, for nearly all of it is fill: a light from one side, and most of all from above, sets hair aglow.) */
const GLOOM_COL = [0.106, 0.113, 0.12] as const;
const RADIANT_COL = [1.0, 0.9, 0.7] as const;

const MOTE_COUNT = 36;
const vTarget = new Vector3();
const vHead = new Vector3();
const vEye = new Vector3();
const vBack = new Vector3();
const vDir = new Vector3();
const vNdc = new Vector3();
const vPart = new Vector3();
const projCam = new PerspectiveCamera();

const coneVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
	vUv = uv;
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	vViewPos = -mv.xyz;
	vNormalView = normalize(normalMatrix * normal);
	gl_Position = projectionMatrix * mv;
}
`;

const coneFragment = /* glsl */ `
uniform vec3 uColour;
uniform float uStrength;
uniform float uClock;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
	if (uStrength <= 0.001) discard;
	float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.15);
	float vert = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
	float streak = 0.8 + 0.2 * sin(vUv.x * 37.699 + uClock * 0.45);
	float alpha = edge * vert * streak * uStrength;
	gl_FragColor = vec4(uColour * alpha, alpha);
}
`;

const haloVertex = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const haloFragment = /* glsl */ `
uniform vec3 uColour;
uniform float uStrength;
uniform float uClock;
varying vec2 vUv;
void main() {
	if (uStrength <= 0.001) discard;
	vec2 p = (vUv - 0.5) * 2.0;
	float r = length(p);
	if (r > 1.0) discard;
	float a = atan(p.y, p.x);
	// Soft rotating anime rays behind the subject's shoulders and head.
	float rayA = 0.5 + 0.5 * sin(a * 10.0 + uClock * 0.55);
	float rayB = 0.5 + 0.5 * sin(a * 16.0 - uClock * 0.35 + 1.2);
	float rays = mix(0.28, 1.0, pow(0.6 * rayA + 0.4 * rayB, 1.8));
	float core = exp(-r * r * 5.0) * 0.85;
	float aura = smoothstep(1.0, 0.12, r) * rays * 0.58;
	float ring = exp(-pow((r - 0.62) / 0.045, 2.0)) * 0.22;
	float val = (core + aura + ring) * uStrength;
	gl_FragColor = vec4(uColour * val, val);
}
`;

const moteVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uClock;
uniform float uStrength;
uniform float uHeight;
varying float vAlpha;
void main() {
	float t = fract(aSeed.w + uClock * (0.14 + 0.12 * aSeed.z));
	float angle = aSeed.x + uClock * (0.28 + 0.2 * aSeed.y);
	float rad = 0.24 + 0.68 * aSeed.y;
	vec3 pos = vec3(cos(angle) * rad, t * uHeight, sin(angle) * rad);
	float twinkle = 0.45 + 0.55 * sin(uClock * (4.0 + 3.0 * aSeed.z) + aSeed.x * 3.0);
	vAlpha = smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.72, t) * twinkle * uStrength;
	vec4 mv = modelViewMatrix * vec4(pos, 1.0);
	gl_PointSize = clamp((24.0 + 26.0 * aSeed.z) / max(-mv.z, 0.6), 4.0, 34.0);
	gl_Position = projectionMatrix * mv;
}
`;

const moteFragment = /* glsl */ `
uniform vec3 uColour;
varying float vAlpha;
void main() {
	if (vAlpha <= 0.005) discard;
	vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
	// Soft 4-point diamond sparkle.
	float d = p.x + p.y;
	float star = smoothstep(1.0, 0.08, d) + exp(-(p.x * p.x * 16.0 + p.y * p.y * 2.0)) * 0.4 + exp(-(p.y * p.y * 16.0 + p.x * p.x * 2.0)) * 0.4;
	float val = clamp(star, 0.0, 1.4) * vAlpha;
	gl_FragColor = vec4(uColour * val, val);
}
`;

function clamp(n: number, lo: number, hi: number) {
	return Math.min(hi, Math.max(lo, n));
}

function aimAs({ eye, to, fov }: Seen, aspect: number) {
	projCam.fov = fov;
	projCam.aspect = aspect;
	projCam.near = 0.1;
	projCam.far = 500;
	projCam.position.set(...eye);
	projCam.lookAt(...to);
	projCam.updateMatrixWorld();
	projCam.updateProjectionMatrix();
}

function projectToScreen(
	world: Vector3,
	seen: Seen,
	aspect: number,
): { x: number; y: number; inView: boolean } {
	aimAs(seen, aspect);
	vNdc.copy(world).project(projCam);
	const inView =
		vNdc.z >= -1 &&
		vNdc.z <= 1 &&
		Math.abs(vNdc.x) <= 1.06 &&
		Math.abs(vNdc.y) <= 1.06;
	return {
		x: clamp((vNdc.x + 1) * 0.5, 0.08, 0.92),
		y: clamp((vNdc.y + 1) * 0.5, 0.08, 0.92),
		inView,
	};
}

/** How far out of the picture, as a part of half of it, whoever a light is for has to be for none of it to be left. */
const GONE = 0.3;
/**
 * How much of a light is seen that is for somebody: all where any of them is in the picture, none in one of somebody
 * else. It goes by degrees, so that whoever walks out of the picture does not take it along at a blow.
 */
function inPicture(
	foot: readonly [number, number, number],
	head: readonly [number, number, number],
	seen: Seen,
	aspect: number,
): number {
	aimAs(seen, aspect);
	let most = 0;
	for (const part of [0, 0.35, 0.7, 1]) {
		vNdc
			.set(...foot)
			.lerp(vPart.set(...head), part)
			.project(projCam);
		if (Math.abs(vNdc.z) > 1) continue;
		const off = Math.max(Math.abs(vNdc.x), Math.abs(vNdc.y)) - 1;
		most = Math.max(most, 1 - MathUtils.smoothstep(off, 0, GONE));
	}
	return most;
}

/**
 * As if a cloud went over: all is a little darker and paler, and whoever it is for (`vHead`, on their feet at `vTarget`,
 * seen from `vEye`) stays about as they were.
 */
function gloomCue(
	active: number,
	forOne: boolean,
	screen: { x: number; y: number },
): { light?: CueLight; grade: PostGrade } {
	const grade: PostGrade = {
		active,
		exposure: 0.8,
		saturation: 0.8,
		contrast: 1,
		tint: [0.94, 0.98, 1.04],
		vignette: [forOne ? screen.x : 0.5, forOne ? screen.y : 0.5, 0.26],
	};
	if (!forOne) return { grade };
	vDir.copy(vEye).sub(vHead).normalize();
	return {
		grade,
		light: {
			at: [vHead.x + vDir.x * 2, vHead.y + 0.6, vHead.z + vDir.z * 2],
			dir: [-vDir.x, -0.3, -vDir.z],
			colour: GLOOM_COL,
			active,
			dim: 0,
			rim: 0,
			cone: [-1, -1],
			fill: 2,
			faceFloor: 0.32,
			target: [vHead.x, (vTarget.y + vHead.y) / 2, vHead.z, 1.8],
		},
	};
}

export type LightingRig = {
	object: Group;
	update(
		light: LightNow | undefined,
		seen: Seen,
		aspect: number,
		second: number,
		locate: (id: string) =>
			| {
					foot: readonly [number, number, number];
					head: readonly [number, number, number];
			  }
			| undefined,
	): StageCue | undefined;
	dispose(): void;
};

/** Creates the reusable air-layer lighting meshes for one scene. */
export function createLightingRig(indoor = false): LightingRig {
	const group = new Group();
	group.renderOrder = 10;

	const coneHeight = indoor ? 3.0 : 4.2;
	const coneGeo = new CylinderGeometry(0.16, 1.02, coneHeight, 28, 1, true);
	coneGeo.translate(0, coneHeight * 0.5, 0);
	const coneMat = new ShaderMaterial({
		vertexShader: coneVertex,
		fragmentShader: coneFragment,
		uniforms: {
			uColour: { value: new Vector3(...SPOT_COL) },
			uStrength: { value: 0 },
			uClock: { value: 0 },
		},
		transparent: true,
		depthWrite: false,
		side: DoubleSide,
		blending: AdditiveBlending,
	});
	const cone = new Mesh(coneGeo, coneMat);
	cone.visible = false;
	cone.frustumCulled = false;

	const haloGeo = new PlaneGeometry(2.5, 2.5);
	const haloMat = new ShaderMaterial({
		vertexShader: haloVertex,
		fragmentShader: haloFragment,
		uniforms: {
			uColour: { value: new Vector3(...RADIANT_COL) },
			uStrength: { value: 0 },
			uClock: { value: 0 },
		},
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
	});
	const halo = new Mesh(haloGeo, haloMat);
	halo.visible = false;
	halo.frustumCulled = false;

	const moteGeo = new BufferGeometry();
	const pos = new Float32Array(MOTE_COUNT * 3);
	const seeds = new Float32Array(MOTE_COUNT * 4);
	for (let i = 0; i < MOTE_COUNT; i++) {
		// Deterministic quasi-random distribution using golden angle.
		const f = (i + 0.5) / MOTE_COUNT;
		seeds.set(
			[i * 2.3999632, (i * 0.6180339) % 1, (i * 0.7548776) % 1, f],
			i * 4,
		);
	}
	moteGeo.setAttribute("position", new BufferAttribute(pos, 3));
	moteGeo.setAttribute("aSeed", new BufferAttribute(seeds, 4));
	const moteMat = new ShaderMaterial({
		vertexShader: moteVertex,
		fragmentShader: moteFragment,
		uniforms: {
			uColour: { value: new Vector3(...RADIANT_COL) },
			uStrength: { value: 0 },
			uClock: { value: 0 },
			uHeight: { value: 2.3 },
		},
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
	});
	const motes = new Points(moteGeo, moteMat);
	motes.visible = false;
	motes.frustumCulled = false;

	group.add(cone, halo, motes);

	const hideAll = () => {
		cone.visible = false;
		halo.visible = false;
		motes.visible = false;
		coneMat.uniforms.uStrength!.value = 0;
		haloMat.uniforms.uStrength!.value = 0;
		moteMat.uniforms.uStrength!.value = 0;
	};

	return {
		object: group,
		update(light, seen, aspect, second, locate): StageCue | undefined {
			hideAll();
			if (!light) return undefined;

			coneMat.uniforms.uClock!.value = second;
			haloMat.uniforms.uClock!.value = second;
			moteMat.uniforms.uClock!.value = second;

			let activeHow = light.how;
			let activeMuch = light.much;
			let shock = light.pulse?.much ?? 0;
			// What is for somebody goes with the pictures of them: a cut to somebody else is a cut to the natural light.
			if (light.on !== undefined && activeHow !== "radiant") {
				const its = locate(light.on);
				activeMuch *= its ? inPicture(its.foot, its.head, seen, aspect) : 0;
				if (activeMuch <= 0.001) activeHow = undefined;
			}
			if (light.pulse?.on !== undefined) {
				const its = locate(light.pulse.on);
				if (its) shock *= inPicture(its.foot, its.head, seen, aspect);
			}
			const targetId = light.on ?? light.pulse?.on;
			const found = targetId !== undefined ? locate(targetId) : undefined;
			const defaultFoot = found?.foot ?? seen.to;
			const defaultHead =
				found?.head ?? ([seen.to[0], seen.to[1] + 1.35, seen.to[2]] as const);
			vTarget.set(...defaultFoot);
			vHead.set(...defaultHead);
			vEye.set(...seen.eye);

			const screen = projectToScreen(vHead, seen, aspect);

			// Subjective POV: radiant shines ONLY while the beloved target is framed in the shot.
			if (activeHow === "radiant" && light.pov && (!found || !screen.inView)) {
				activeHow = undefined;
				activeMuch = 0;
			}

			if (!activeHow && shock <= 0.001) return undefined;

			let cueLight: CueLight | undefined;
			let spot: SpotPool | undefined;
			let grade: PostGrade | undefined;

			if (activeHow === "spotlight" && activeMuch > 0.001) {
				const topY = vTarget.y + coneHeight;
				cone.position.set(vTarget.x, vTarget.y, vTarget.z);
				cone.visible = true;
				coneMat.uniforms.uColour!.value.set(...SPOT_COL);
				coneMat.uniforms.uStrength!.value = 0.36 * activeMuch;
				cueLight = {
					at: [vTarget.x, topY, vTarget.z],
					dir: [0, -1, 0],
					colour: SPOT_COL,
					active: activeMuch,
					dim: 0.36,
					rim: 0.45,
					cone: [Math.cos(0.32), Math.cos(0.52)],
					fill: 0.05,
					faceFloor: 0.24,
				};
				spot = {
					at: [vTarget.x, vTarget.y, vTarget.z],
					radius: 1.12,
					colour: SPOT_COL,
					strength: 0.68 * activeMuch,
				};
				grade = {
					active: activeMuch,
					exposure: 0.64,
					saturation: 0.86,
					contrast: 1.08,
					tint: [1.0, 0.98, 0.94],
					vignette: [screen.x, screen.y, 0.68],
				};
			} else if (activeHow === "gloom" && activeMuch > 0.001) {
				({ light: cueLight, grade } = gloomCue(
					activeMuch,
					light.on !== undefined,
					screen,
				));
			} else if (activeHow === "radiant" && activeMuch > 0.001) {
				// Place the halo slightly behind the subject away from camera so it never covers their face.
				vBack.copy(vHead).sub(vEye).normalize();
				halo.position.copy(vHead).addScaledVector(vBack, 0.42);
				halo.lookAt(vEye);
				halo.visible = true;
				haloMat.uniforms.uStrength!.value = 0.72 * activeMuch;

				motes.position.set(vTarget.x, vTarget.y + 0.1, vTarget.z);
				motes.visible = true;
				moteMat.uniforms.uStrength!.value = 1.0 * activeMuch;

				// Backlight originates behind the subject toward the camera.
				vDir.copy(vEye).sub(vHead).normalize();
				cueLight = {
					at: [vHead.x - vDir.x * 2.4, vHead.y + 0.9, vHead.z - vDir.z * 2.4],
					dir: [vDir.x, -0.32, vDir.z],
					colour: RADIANT_COL,
					active: activeMuch,
					dim: 0.08,
					rim: 0.95,
					cone: [-1, -1],
					fill: 0.24,
					faceFloor: 0.34,
					target: [vHead.x, vHead.y - 0.3, vHead.z, 0.95],
				};
				spot = {
					at: [vTarget.x, vTarget.y, vTarget.z],
					radius: 0.96,
					colour: RADIANT_COL,
					strength: 0.26 * activeMuch,
				};
				grade = {
					active: activeMuch,
					exposure: 1.03,
					saturation: 1.06,
					contrast: 1.02,
					tint: [1.04, 1.0, 0.93],
					vignette: [screen.x, screen.y, 0.18],
					bloom: (indoor ? 0.28 : 0.42) * activeMuch,
					bloomThreshold: indoor ? 0.68 : 0.58,
				};
			}

			// Layer momentary shock pulse safely without whiteout or strobing.
			if (shock > 0.001) {
				const shockFound = light.pulse?.on ? locate(light.pulse.on) : found;
				const sx = shockFound?.head[0] ?? vHead.x;
				const sy = shockFound?.head[1] ?? vHead.y;
				const sz = shockFound?.head[2] ?? vHead.z;
				const base = grade ?? {
					active: 0,
					exposure: 1,
					saturation: 1,
					contrast: 1,
					tint: [1, 1, 1] as const,
					vignette: [screen.x, screen.y, 0] as const,
				};
				const s = shock;
				grade = {
					active: clamp(Math.max(base.active, s), 0, 1),
					exposure: clamp(
						base.exposure + (1.08 - base.exposure) * s,
						0.4,
						1.12,
					),
					saturation: clamp(base.saturation * (1 - 0.06 * s), 0.4, 1.2),
					contrast: clamp(base.contrast + 0.16 * s, 0.85, 1.22),
					tint: [
						base.tint[0] + (1.0 - base.tint[0]) * s * 0.5,
						base.tint[1] + (1.0 - base.tint[1]) * s * 0.5,
						base.tint[2] + (1.03 - base.tint[2]) * s * 0.5,
					],
					vignette: [
						base.vignette[0],
						base.vignette[1],
						Math.max(base.vignette[2], 0.26 * s),
					],
					...(base.bloom !== undefined && { bloom: base.bloom }),
					...(base.bloomThreshold !== undefined && {
						bloomThreshold: base.bloomThreshold,
					}),
				};
				if (!cueLight) {
					vDir.copy(vEye).sub(vHead).normalize();
					cueLight = {
						at: [sx + vDir.x * 2.0, sy + 1.4, sz + vDir.z * 2.0],
						dir: [-vDir.x, -0.55, -vDir.z],
						colour: [
							SHOCK_COL[0] * 0.36,
							SHOCK_COL[1] * 0.36,
							SHOCK_COL[2] * 0.36,
						],
						active: s,
						dim: 0.14,
						rim: 0.42,
						cone: [-1, -1],
						fill: 0.06,
						faceFloor: 0.28,
					};
				}
			}

			return {
				...(cueLight && { light: cueLight }),
				...(spot && { spot }),
				...(grade && { grade }),
			};
		},
		dispose() {
			coneGeo.dispose();
			coneMat.dispose();
			haloGeo.dispose();
			haloMat.dispose();
			moteGeo.dispose();
			moteMat.dispose();
			group.clear().removeFromParent();
		},
	};
}
