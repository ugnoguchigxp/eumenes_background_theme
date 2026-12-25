/** How a thing is painted that people hold: in two steps and with a line round it, as they are themselves. */
import {
	BackSide,
	BufferAttribute,
	BufferGeometry,
	Color,
	DoubleSide,
	FrontSide,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
} from "three";
import type { Mesh as Shape } from "../algorithms/mesh";

/** As a page writes colours. */
type Rgb = readonly [number, number, number];
type Paint = {
	/** Its colour where `much` of the shape is 0, and where it is 1. */
	from: Rgb;
	to: Rgb;
	/** What shade makes of it. */
	shade: Rgb;
	/** It is seen from both sides, and has no line round it but its own edge. */
	thin?: boolean;
};

/** How far from the lamp a face may be turned before it lies in shade, and how soft the edge is. */
const AT = 0.24;
const SOFT = 0.03;
/** How wide the line is, as a part of how far away it is seen from. */
const LINE = 0.0011;

function geometryOf({ position, normal, index, extra }: Shape, paint: Paint) {
	const geometry = new BufferGeometry();
	const much = extra.much!.data;
	const colours = new Float32Array(position.length);
	const [from, to] = [paint.from, paint.to].map((rgb) =>
		new Color().setRGB(...rgb, "srgb"),
	) as [Color, Color];
	const mixed = new Color();
	much.forEach((t, i) =>
		mixed
			.copy(from)
			.lerp(to, t)
			.toArray(colours, i * 3),
	);
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 3));
	geometry.setAttribute("color", new BufferAttribute(colours, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

function painted({ shade, thin }: Paint) {
	const material = new MeshLambertMaterial({
		vertexColors: true,
		side: thin ? DoubleSide : FrontSide,
	});
	const tone = { value: new Color(...shade) };
	material.onBeforeCompile = (shader) => {
		shader.uniforms.celTone = tone;
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nuniform vec3 celTone;")
			.replace(
				"#include <opaque_fragment>",
				/* glsl */ `{
					vec3 base = max(diffuseColor.rgb, vec3(1e-3));
					float l = dot(reflectedLight.directDiffuse / base, vec3(0.33333));
					float lit = smoothstep(${AT - SOFT}, ${AT + SOFT}, l);
					outgoingLight = base * mix(celTone, vec3(1.0), lit);
				}
				#include <opaque_fragment>`,
			);
	};
	return material;
}
/** The shell behind a shape that shows as the line round it. */
function lined() {
	const material = new MeshBasicMaterial({
		vertexColors: true,
		side: BackSide,
	});
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader.replace(
			"#include <project_vertex>",
			/* glsl */ `{
				vec4 seen = modelViewMatrix * vec4(transformed, 1.0);
				transformed += normalize(normal) * ${LINE} * -seen.z;
			}
			#include <project_vertex>`,
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			"outgoingLight = mix(outgoingLight * 0.1, vec3(0.024, 0.012, 0.009), 0.5);\n#include <opaque_fragment>",
		);
	};
	return material;
}

/** All of a thing, its middle at the group's own; whoever has it sets the group's matrix. */
export function celled(parts: readonly (readonly [Shape, Paint])[]) {
	const object = new Group();
	object.matrixAutoUpdate = false;
	const line = lined();
	const gone: { dispose(): void }[] = [line];
	for (const [shape, paint] of parts) {
		const geometry = geometryOf(shape, paint);
		const material = painted(paint);
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = mesh.receiveShadow = true;
		object.add(mesh);
		if (!paint.thin) object.add(new Mesh(geometry, line));
		gone.push(geometry, material);
	}
	return {
		object,
		dispose() {
			for (const each of gone) each.dispose();
		},
	};
}
