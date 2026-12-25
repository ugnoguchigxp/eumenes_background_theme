/**
 * Whoever and whatever the player puts on the stage, in the stage's own light. They bring three.js materials of
 * their own, some with shaders changed further (people are drawn as on a cel): all that is told to them here comes
 * from outside, and is taken back when the stage goes. How they look in themselves stays as it is.
 */
import {
	AmbientLight,
	BackSide,
	Box3,
	Color,
	DirectionalLight,
	DoubleSide,
	Group,
	type IUniform,
	type Material,
	Mesh,
	MeshBasicMaterial,
	PCFShadowMap,
	type Scene,
	SkinnedMesh,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { shadowGlsl } from "../../parts/sun-shadows";
import { shadowMap } from "./shaders";

/** How much of the light they are given: each comes on top of the one before. */
export type Steps = {
	/** They throw their shadows on the ground. */
	cast: boolean;
	/** Trees and rocks throw theirs on them, and the air lies between. */
	shaded: boolean;
	/** The line round them goes with the light. */
	lines: boolean;
};

/** Metres towards the sun from a place on somebody to where it is asked whether it lies in a shadow: beyond their own body, which throws a finer one by itself. */
const BEYOND = 2.2;
/** So much light of the land's (as the sun and the sky give it to a face turned to them at noon) shows a colour as it is. */
const EVEN = 0.615;

const vertexHead = "varying vec3 vStage;\n#include <common>";
const vertexBody = /* glsl */ `#include <project_vertex>
vStage = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);`;
const fragmentHead = /* glsl */ `varying vec3 vStage;
uniform vec3 uSunDir;
uniform vec3 uStageLit;
uniform vec3 uStageShade;
uniform vec3 uFog;
uniform float uFogDistance;
uniform float uStageShaded;
uniform vec3 uStageLine;
${shadowGlsl(shadowMap, 5)}
float stageShadow() {
	return uStageShaded * uShadowStrength * shadowAt(vStage + uSunDir * ${BEYOND.toFixed(1)}, uSunDir);
}
#include <common>`;
const shadowed = /* glsl */ `{
	float open = 1.0 - stageShadow();
	reflectedLight.directDiffuse *= open;
	reflectedLight.directSpecular *= open;
}
#include <lights_fragment_end>`;
/**
 * Everything on the stage is reckoned as it shows on a screen (../../parts/climate/glsl.ts), three.js's own
 * materials as light: here one goes over into the other. A face in the light takes the sun's colour, one in shade
 * the sky's.
 */
const toned = (lamps: boolean, line: boolean) => /* glsl */ `{
	vec3 shown = sRGBTransferOETF(vec4(clamp(gl_FragColor.rgb, 0.0, 4.0), 1.0)).rgb;
	${
		lamps
			? "float open = smoothstep(0.5, 0.95, dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / max(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 1e-3));"
			: `float dark = stageShadow();
	float open = 0.75 * (1.0 - dark);
	shown *= 1.0 - 0.28 * dark;`
	}
	${line ? "shown = mix(shown, uStageLine, uStageLine.r > 0.0 ? 0.16 : 0.0);" : ""}
	shown *= mix(uStageShade, uStageLit, open);
	float air = uStageShaded * (1.0 - exp(-pow(distance(cameraPosition, vStage) / uFogDistance, 1.15)));
	gl_FragColor.rgb = mix(shown, uFog, air);
}`;

type Hook = Material["onBeforeCompile"];

export function createActors(
	renderer: WebGLRenderer,
	scene: Scene,
	/** What throws shadows on the land (../../parts/sun-shadows.ts). */
	casters: Scene,
	shared: Record<string, IUniform>,
	steps: Steps,
) {
	const group = new Group();
	const own = {
		uSunDir: shared.uSunDir!,
		uFog: shared.uFog!,
		uFogDistance: shared.uFogDistance!,
		uShadowMap: shared.uShadowMap!,
		uShadowMatrix: shared.uShadowMatrix!,
		uShadowStrength: shared.uShadowStrength!,
		uStageLit: { value: new Color(1, 1, 1) },
		uStageShade: { value: new Color(1, 1, 1) },
		uStageShaded: { value: steps.shaded ? 1 : 0 },
		uStageLine: { value: new Color(0, 0, 0) },
	};
	// The lamps only say which faces are lit: their colours come with the land's (see `toned`). They are counted so
	// that a face turned to the sun has its own colour.
	const sun = new DirectionalLight(0xffffff, Math.PI);
	const sky = new AmbientLight(0xffffff, 0.45 * Math.PI);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.bias = -0.0008;
	sun.shadow.normalBias = 0.004;
	sun.shadow.radius = 1.5;
	scene.add(sun, sun.target, sky, group);

	/** What each material was before it came on the stage. */
	const before = new Map<
		Material,
		{ hook: Hook; key: Material["customProgramCacheKey"] }
	>();
	/** Has a material as it was, and knows no more of it. */
	function forget(material: Material) {
		const { hook, key } = before.get(material)!;
		material.removeEventListener("dispose", gone);
		material.onBeforeCompile = hook;
		material.customProgramCacheKey = key;
		before.delete(material);
	}
	const gone = ({ target }: { target: Material }) => forget(target);
	function light(material: Material) {
		if (before.has(material)) return;
		const { onBeforeCompile: hook, customProgramCacheKey: key } = material;
		before.set(material, { hook, key });
		material.addEventListener("dispose", gone);
		// (Said now: without a key of its own a material goes by its hook, and that is another from here on.)
		const known = `${key.call(material)}|river-bank`;
		const line = material.side === BackSide;
		material.customProgramCacheKey = () => known;
		material.onBeforeCompile = (shader, by) => {
			hook.call(material, shader, by);
			if (!shader.fragmentShader.includes("#include <colorspace_fragment>"))
				return;
			Object.assign(shader.uniforms, own);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", vertexHead)
				.replace("#include <project_vertex>", vertexBody);
			const lamps = shader.fragmentShader.includes(
				"#include <lights_fragment_end>",
			);
			shader.fragmentShader = shader.fragmentShader
				.replace("#include <common>", fragmentHead)
				.replace("#include <lights_fragment_end>", shadowed)
				.replace("#include <colorspace_fragment>", toned(lamps, line));
		};
		material.needsUpdate = true;
	}

	const dark = new MeshBasicMaterial({ side: DoubleSide });
	/** What stands in for each mesh where the land's shadows are drawn. */
	const shapes = new Map<Mesh, Mesh>();
	/** What is lit anew, and which of it throws shadows. A thing none of whose parts says so throws one with all of them. */
	function gather() {
		const meshes = new Set<Mesh>();
		for (const one of group.children) {
			const all: Mesh[] = [];
			one.traverseVisible((node) => {
				if (node instanceof Mesh) all.push(node);
			});
			for (const { material } of all)
				for (const each of [material as Material | Material[]].flat())
					light(each);
			if (!all.some(({ castShadow }) => castShadow))
				for (const mesh of all) mesh.castShadow = mesh.receiveShadow = true;
			for (const mesh of all) if (mesh.castShadow) meshes.add(mesh);
		}
		return meshes;
	}
	function throwShadows(meshes: ReadonlySet<Mesh>) {
		for (const [mesh, shape] of shapes)
			if (!meshes.has(mesh)) {
				shape.removeFromParent();
				shapes.delete(mesh);
			}
		if (!steps.cast) return;
		for (const mesh of meshes) {
			let shape = shapes.get(mesh);
			if (!shape) {
				if (mesh instanceof SkinnedMesh) {
					const skinned = new SkinnedMesh(mesh.geometry, dark);
					skinned.bind(mesh.skeleton, mesh.bindMatrix);
					shape = skinned;
				} else shape = new Mesh(mesh.geometry, dark);
				shape.matrixAutoUpdate = shape.matrixWorldAutoUpdate = false;
				shape.frustumCulled = false;
				shapes.set(mesh, shape);
				casters.add(shape);
			}
			shape.geometry = mesh.geometry;
			shape.morphTargetInfluences = mesh.morphTargetInfluences;
			shape.matrixWorld.copy(mesh.matrixWorld);
		}
	}

	const middle = new Vector3();
	const box = new Box3();
	/** Turns the lamp's own shadows, which are fine enough for a face, to where they all are. */
	function aim(way: Vector3) {
		box.makeEmpty();
		for (const one of group.children)
			if (one.visible)
				box.expandByPoint(middle.setFromMatrixPosition(one.matrixWorld));
		if (box.isEmpty()) box.expandByPoint(middle.set(0, 0, 0));
		const half = box.getSize(middle).length() / 2 + 1.25;
		box.getCenter(middle);
		middle.y += 0.85;
		sun.target.position.copy(middle);
		sun.position.copy(middle).addScaledVector(way, half + 3);
		for (const one of [sun, sun.target]) one.updateMatrixWorld();
		const { camera } = sun.shadow;
		if (camera.right === half) return;
		Object.assign(camera, { left: -half, right: half, top: half });
		Object.assign(camera, { bottom: -half, near: 0.5, far: 2 * half + 6 });
		camera.updateProjectionMatrix();
	}

	const tint = new Color();
	return {
		group,
		/** Before the land's shadows are drawn: they are lit as the land is. */
		update(day: Atmosphere) {
			group.updateMatrixWorld(true);
			throwShadows(gather());
			aim(own.uSunDir.value as Vector3);
			// (Without the sun there is no edge of light on anybody.)
			sun.intensity = Math.PI * Math.min(1, day.sunStrength / 0.35);
			// (Said each time: there may be another stage by the side of this one.)
			Object.assign(renderer.shadowMap, {
				enabled: true,
				type: PCFShadowMap,
				autoUpdate: false,
				needsUpdate: true,
			});
			const [ambient, lit] = [day.skyAmbient, own.uStageLit.value];
			lit
				.setRGB(...day.sunColour)
				.multiplyScalar(day.sunStrength)
				.add(tint.setRGB(...ambient))
				.multiplyScalar(EVEN);
			// Their own shade is as deep as they are drawn with; it only leans to the sky's colour.
			const much = (ambient[0] + ambient[1] + ambient[2]) / 3;
			const bright = (lit.r + lit.g + lit.b) / 3;
			own.uStageShade.value
				.setRGB(...ambient)
				.multiplyScalar(1 / much)
				.lerp(tint.setRGB(1, 1, 1), 0.45)
				.multiplyScalar(0.94 * bright);
			if (steps.lines)
				own.uStageLine.value.setRGB(0.42, 0.37, 0.34).multiply(lit);
		},
		dispose() {
			// (The card lets go of each one's program, which has this stage's values: another stage says its own.)
			for (const material of before.keys()) material.dispose();
			for (const shape of shapes.values()) shape.removeFromParent();
			shapes.clear();
			dark.dispose();
			sun.dispose();
			group.clear();
			group.removeFromParent();
		},
	};
}
