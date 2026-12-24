/**
 * What a thing looks like without any light on it, as a shader here draws it: near by, dry. Each kind of
 * thing that a part has a shader for has its own under ./skins, taken from that shader and not written again.
 */
import type { IUniform, WebGLRenderer } from "three";

export type Skin = {
	/** For the head of a vertex shader, and for its `main`: it hands on `vWorld`, and `vPlain`, the way the face looks. */
	vertexHead: string;
	vertexBody: string;
	/** For the head of a fragment shader, after `skinGlsl`. `Skin skinned()` answers for the place that is being drawn. */
	fragmentHead: string;
	/** What it reads: asked for once. */
	uniforms: (renderer: WebGLRenderer) => Record<string, IUniform>;
	/** The whole of the part's own shader in white light, near by however far the eye is; */
	whole?: string;
	/** and `vec3 wholeOf(vec3 colour, vec3 made, vec3 glow)`, what that makes of a place on the pictures: for them to be held against it. */
	wholeOf?: string;
	/** What it takes for a picture that is laid side by side (`tile` in ./bake-page.ts). */
	flat?: {
		/** What a corner of a flat piece knows, `x` metres to the right and `y` up on the picture. */
		corner?: (x: number, y: number) => Record<string, readonly number[]>;
		/** It lies on the ground, up on the picture being -z; else it stands. */
		lies?: boolean;
		/** It fits on to itself on every side as it is. */
		fits?: boolean;
	};
};

export const skinGlsl = /* glsl */ `
struct Skin {
	/** As it is to be seen; it is not the linear one. */
	vec3 colour;
	vec3 normal;
	/** How much of the light round about gets there. */
	float open;
	float rough;
	float metal;
	/** What it gives off by itself. */
	vec3 glow;
	/** How much of it there is: less than a half, with what is laid over the pictures, is cut away. */
	float there;
};
`;
