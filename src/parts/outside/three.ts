/** The view through every opening, sharing the room's camera, depth and noise. */
import {
	BoxGeometry,
	Color,
	ConeGeometry,
	CylinderGeometry,
	DataTexture,
	ExtrudeGeometry,
	IcosahedronGeometry,
	InstancedBufferAttribute,
	InstancedMesh,
	type IUniform,
	LinearFilter,
	Object3D,
	RedFormat,
	ShaderMaterial,
	Shape,
	Vector2,
	Vector3,
} from "three";
import type { OutsidePlan } from "../../algorithms/outside";
import { smooth, type V } from "../../algorithms/vector";
import type { Atmosphere } from "../climate/atmosphere";
import { createClimateUniforms } from "../climate/three";
import { looks, piecesOf } from "./sites";
import { skyOf } from "./sky";
import { fragment, vertex } from "./surfaces";

/** Contact shade in the nearest 128 metres. The map stays with the land when the view is turned. */
function shadeOf({ sites }: OutsidePlan) {
	const size = 512;
	const data = new Uint8Array(size * size);
	for (const { x, z, wide, deep, high, kind } of sites) {
		if (Math.hypot(x, z) > 70 || kind === "bank") continue;
		const tree = kind === "tree" || kind === "pine";
		const reach = Math.max(wide, deep, high * 0.64) * 3.2;
		const cx = size / 2 + x * 4;
		const cz = size / 2 + z * 4;
		for (
			let j = Math.max(0, Math.floor(cz - reach));
			j < Math.min(size, cz + reach);
			j++
		) {
			for (
				let i = Math.max(0, Math.floor(cx - reach));
				i < Math.min(size, cx + reach);
				i++
			) {
				const dist = ((i - cx) ** 2 + (j - cz) ** 2) / (reach * reach);
				if (dist > 1) continue;
				const dim =
					(1 - dist) ** 2 * (tree ? 0.36 + 0.47 * Math.exp(-dist * 24) : 0.8);
				const k = j * size + i;
				data[k] = Math.max(data[k]!, Math.round(255 * dim));
			}
		}
	}
	const map = new DataTexture(data, size, size, RedFormat);
	map.minFilter = map.magFilter = LinearFilter;
	map.needsUpdate = true;
	return map;
}
const shapes = {
	box: () => new BoxGeometry(),
	round: () => new IcosahedronGeometry(0.5, 1),
	trunk: () => new CylinderGeometry(0.21, 0.5, 1, 6),
	cone: () => new ConeGeometry(0.5, 1, 9),
	gable: () => {
		const end = new Shape();
		end.moveTo(-0.5, -0.5);
		end.lineTo(0, 0.5);
		end.lineTo(0.5, -0.5);
		return new ExtrudeGeometry(end, {
			depth: 1,
			bevelEnabled: false,
		}).translate(0, 0, -0.5);
	},
};

export function createOutside(
	plan: OutsidePlan,
	[x, , z]: V,
	paved: boolean,
	shown: string,
) {
	const { turn, level, seed } = plan;
	const centre = new Vector3(x, -level, z);
	const climate = createClimateUniforms();
	const { uNight, uCloud, uLeaf, uEvergreen, uBare, uBlossom, uAutumn } =
		climate.uniforms;
	const uniforms = {
		uContact: { value: null as DataTexture | null },
		uNight,
		uCloud,
		uLeaf,
		uEvergreen,
		uBare,
		uBlossom,
		uAutumn,
		uDaylight: { value: new Vector3() },
		uBeam: { value: new Vector3() },
		uBeamDir: { value: new Vector3() },
		uCentre: { value: centre },
		uHeading: { value: new Vector2(Math.cos(turn), Math.sin(turn)) },
		uSeed: { value: ((seed * 0.61803399) % 1) * 16 },
		uSnowLine: { value: 0 },
		uDusk: { value: 0 },
		uMist: { value: 0 },
		uWaves: { value: 0 },
		uApron: { value: paved ? 11 : 5 },
	};
	return {
		sky: skyOf(plan, paved, shown),
		uniforms,
		set(light: Atmosphere, second: number) {
			climate.set(light, second);
			const {
				sun,
				sunStrength,
				sunColour,
				skyAmbient,
				night,
				cloud,
				fog,
				wet,
				waves,
				elevation,
			} = light;
			uniforms.uDaylight.value
				.set(...skyAmbient)
				.multiplyScalar(1.41 - 0.94 * night);
			uniforms.uBeam.value.set(...sunColour).multiplyScalar(sunStrength * 0.92);
			uniforms.uBeamDir.value.set(...sun);
			uniforms.uSnowLine.value = light.snowLine;
			uniforms.uMist.value = fog * fog * 0.98 + wet * 0.043;
			uniforms.uWaves.value = waves;
			uniforms.uDusk.value =
				(1 - smooth(5, 22, elevation)) * (1 - night) * (1 - cloud * 0.85);
		},
		build(shared: Record<string, IUniform>) {
			if (plan.outside !== "space") uniforms.uContact.value = shadeOf(plan);
			const batches = piecesOf(plan.sites);
			const material = new ShaderMaterial({
				uniforms: shared,
				vertexShader: vertex,
				fragmentShader: fragment(shown),
			});
			const temp = new Object3D();
			const colour = new Color();
			const meshes: InstancedMesh[] = [];
			for (const shape of Object.keys(shapes) as (keyof typeof shapes)[]) {
				const parts = batches[shape];
				if (!parts.length) continue;
				const geometry = shapes[shape]();
				const mesh = new InstancedMesh(geometry, material, parts.length);
				const kind = new Float32Array(parts.length * 2);
				for (const [
					i,
					{ at, size, tilt, look, colour: rgb, own },
				] of parts.entries()) {
					temp.position.set(...at);
					temp.scale.set(...size);
					temp.rotation.set(...tilt, "YZX");
					temp.updateMatrix();
					mesh.setMatrixAt(i, temp.matrix);
					mesh.setColorAt(i, colour.setHex(rgb));
					kind.set([looks[look], own], 2 * i);
				}
				geometry.setAttribute("aKind", new InstancedBufferAttribute(kind, 2));
				mesh.position.copy(centre);
				mesh.rotation.y = turn;
				mesh.frustumCulled = false;
				mesh.renderOrder = 1;
				meshes.push(mesh);
				if (plan.outside === "pond") {
					const reflected = mesh.clone();
					reflected.scale.y = -1;
					meshes.push(reflected);
				}
			}
			return {
				meshes,
				dispose() {
					uniforms.uContact.value?.dispose();
					for (const geometry of new Set(meshes.map((mesh) => mesh.geometry)))
						geometry.dispose();
					for (const mesh of meshes) mesh.dispose();
					material.dispose();
				},
			};
		},
	};
}
