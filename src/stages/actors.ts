/**
 * Whoever and whatever the player puts on a stage, in that stage's own light. They bring three.js materials of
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
	type Object3D,
	PCFShadowMap,
	type Scene,
	SkinnedMesh,
	Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../parts/climate/atmosphere";
import { createShines, setShines, type Shine } from "../parts/shine";
import {
	createCueLight,
	setCueLight,
	type CueLight,
} from "../parts/stage-light";
import type { Standing } from "../player/drawn";
import { ABOVE_SHEET, createContact, type Ground } from "./contact";
import {
	fragmentHead,
	shadowed,
	sunned,
	type Surroundings,
	toned,
	vertexBody,
	vertexHead,
} from "./shade-glsl";

/** How much of the light they are given: each comes on top of the one before. */
export type Steps = {
	/** They throw their shadows on the ground. */
	cast: boolean;
	/** Trees and rocks throw theirs on them, and the air lies between. */
	shaded: boolean;
	/** The line round them goes with the light. */
	lines: boolean;
};

export type { Surroundings };
/** So much light of the land's (as the sun and the sky give it to a face turned to them at noon) shows a colour as it is. */
const EVEN = 0.615;
/** The way that light comes from on those whom the sun does not reach: from the sky, and from where one looks at a stage, for that is open. */
const OPEN = new Vector3(0, 0.8, 0.45);
/** Of the map of the shadows that they throw on each other: so many texels along a side, and so many that one is off what throws it. */
const FINE = 2048;
/** Metres from the ground to the top of somebody. */
const TALL = 1.7;
const OFF = 2.5;

type Hook = Material["onBeforeCompile"];
/** What the shader of all that is somebody's knows of their head. */
type HeadShown = {
	uStageHead: IUniform<Vector4>;
	uStageSkin: IUniform<number>;
};
export function createActors(
	renderer: WebGLRenderer,
	/** What they and their lamps are put into: a scene, or a group of one. */
	scene: Object3D,
	/** What throws shadows on the land (../parts/sun-shadows.ts). */
	casters: Scene,
	/** `uSunDir` and the values of the sun's shadows; `uFog` and `uFogDistance` where the air is to be seen. */
	shared: Record<string, IUniform>,
	steps: Steps,
	surroundings: Surroundings,
	ground: Ground,
) {
	const group = new Group();
	const air = new Group();
	const head = fragmentHead(surroundings);
	const shone = createShines();
	const cued = createCueLight();
	const own = {
		...surroundings.lamps?.uniforms,
		...shone,
		...cued,
		uSunDir: shared.uSunDir!,
		uFog: shared.uFog ?? { value: new Color(0, 0, 0) },
		uFogDistance: shared.uFogDistance ?? { value: 1e9 },
		uShadowMap: shared.uShadowMap!,
		uShadowMatrix: shared.uShadowMatrix!,
		uShadowStrength: shared.uShadowStrength!,
		uStageLit: { value: new Color(1, 1, 1) },
		uStageShade: { value: new Color(1, 1, 1) },
		uStageShaded: { value: steps.shaded ? 1 : 0 },
		uStageLine: { value: new Color(0, 0, 0) },
		uStageFloor: { value: new Color(...surroundings.floor) },
		uStageOpen: { value: new Vector3() },
	};
	const contact = createContact(scene, ground);
	/** Where the head of each one is, and how bright its skin. */
	const heads = new WeakMap<Object3D, HeadShown>();
	const headOf = (one: Object3D) => {
		const own = heads.get(one) ?? {
			uStageHead: { value: new Vector4() },
			uStageSkin: { value: 0 },
		};
		heads.set(one, own);
		return own;
	};
	// The lamps only say which faces are lit: their colours come with the land's (see `toned`). They are counted so
	// that a face turned to the sun has its own colour.
	const sun = new DirectionalLight(0xffffff, Math.PI);
	const sky = new AmbientLight(0xffffff, 0.45 * Math.PI);
	sun.castShadow = true;
	sun.shadow.mapSize.set(FINE, FINE);
	sun.shadow.bias = -0.0008;
	sun.shadow.radius = 1.5;
	scene.add(sun, sun.target, sky, group, air);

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
	function light(material: Material, shown: HeadShown) {
		if (before.has(material)) return;
		const { onBeforeCompile: hook, customProgramCacheKey: key } = material;
		before.set(material, { hook, key });
		material.addEventListener("dispose", gone);
		// (Said now: without a key of its own a material goes by its hook, and that is another from here on.)
		const known = `${key.call(material)}|${surroundings.name}`;
		const line = material.side === BackSide;
		material.customProgramCacheKey = () => known;
		material.onBeforeCompile = (shader, by) => {
			hook.call(material, shader, by);
			if (!shader.fragmentShader.includes("#include <colorspace_fragment>"))
				return;
			Object.assign(shader.uniforms, own, shown);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", vertexHead)
				.replace("#include <project_vertex>", vertexBody);
			const lit = shader.fragmentShader.includes(
				"#include <lights_fragment_end>",
			);
			shader.fragmentShader = sunned(shader.fragmentShader)
				.replace("#include <common>", head)
				.replace("#include <lights_fragment_end>", shadowed)
				.replace("#include <colorspace_fragment>", toned(lit, line));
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
					light(each, headOf(one));
			for (const mesh of all) mesh.renderOrder = ABOVE_SHEET;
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
			// (Three brings bones up to date once for each number of a picture, and the lamp's shadows of the picture
			// before have had this one's: the sun's map would show everybody as they stood then.)
			if (mesh instanceof SkinnedMesh) mesh.skeleton.update();
		}
	}

	const middle = new Vector3();
	const box = new Box3();
	/** Turns the lamp's own shadows, which are fine enough for a face, to where they all are. */
	function aim(way: Vector3) {
		box.makeEmpty();
		for (const one of group.children)
			if (one.visible) {
				box.expandByPoint(middle.setFromMatrixPosition(one.matrixWorld));
				// (Of a giant, up to where others end who stand there.)
				const more = one.matrixWorld.getMaxScaleOnAxis() - 1;
				if (more > 0.01) box.expandByPoint(middle.setY(middle.y + TALL * more));
			}
		if (box.isEmpty()) box.expandByPoint(middle.set(0, 0, 0));
		const half = box.getSize(middle).length() / 2 + 1.25;
		box.getCenter(middle);
		middle.y += 0.85;
		sun.target.position.copy(middle);
		sun.position.copy(middle).addScaledVector(way, half + 3);
		for (const one of [sun, sun.target]) one.updateMatrixWorld();
		const { camera } = sun.shadow;
		// (By how coarse the map is then: with less, what curves away from the sun is strewn with its own shadow.)
		sun.shadow.normalBias = (OFF * 2 * half) / FINE;
		if (camera.right === half) return;
		Object.assign(camera, { left: -half, right: half, top: half });
		Object.assign(camera, { bottom: -half, near: 0.5, far: 2 * half + 6 });
		camera.updateProjectionMatrix();
	}

	const tint = new Color();
	return {
		group,
		/** What is not lit, as flames are: see `StageDrawn`. */
		air,
		/** Before the land's shadows are drawn: they are lit as the land is. */
		update(
			day: Pick<Atmosphere, "sunStrength" | "sunColour" | "skyAmbient">,
			standing: readonly Standing[] = [],
			shines?: readonly Shine[],
			cue?: CueLight,
		) {
			setShines(shone, shines);
			setCueLight(cued, cue);
			group.updateMatrixWorld(true);
			throwShadows(gather());
			const way = own.uSunDir.value as Vector3;
			aim(way);
			// (Shade is brighter again on the side away from the sun: what the sun strikes round about shines on it.)
			own.uStageOpen.value
				.set(way.x, 0, way.z)
				.multiplyScalar(-0.55)
				.add(OPEN)
				.normalize();
			for (const one of group.children) headOf(one).uStageHead.value.w = 0;
			for (const { object, head } of standing) {
				if (!head) continue;
				const { uStageHead, uStageSkin } = headOf(object);
				uStageHead.value.set(...head.at, head.round);
				uStageSkin.value = head.skin;
			}
			contact.lay(standing.flatMap(({ bulks }) => bulks));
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
			contact.dispose();
			sun.dispose();
			for (const one of [group, air]) one.clear().removeFromParent();
		},
	};
}
