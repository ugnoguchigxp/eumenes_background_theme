/** Rock of one kind (../../../src/parts/rocks/glsl.ts). */
import { rockGlsl } from "../../../src/parts/rocks/glsl";
import type { RockName } from "../../../src/parts/rocks/kinds";
import type { Skin } from "../skin";

const varyings = /* glsl */ `
varying vec3 vWorld;
varying vec3 vPlain;
varying vec4 vRock;
`;
/** What of the light finds its way into a hollow of the shape: on a picture that is laid side by side there is no room for that, so it is laid over it. */
const HOLLOW = 0.45;
/** The palest rock there is (../../../src/parts/rocks/scatter.ts). What is laid over a picture can only darken it, so the picture is as pale as that. */
const PALEST = 1.1;
/** What is laid over the pictures at a corner that knows `aRock` (../../../src/parts/rocks/three.ts), as one sees it. */
export const shadeOf = (shade: number, open: number) =>
	(shade / PALEST) * (HOLLOW + (1 - HOLLOW) * open);

export const rock = (kind: RockName): Skin => ({
	vertexHead: `attribute vec4 aRock;\n${varyings}`,
	vertexBody: "vWorld = position; vPlain = normal; vRock = aRock;",
	fragmentHead: /* glsl */ `
${varyings}
${rockGlsl(kind)}
Skin skinned() {
	float pixel = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	Rock rock = rockAt(vWorld, normalize(vPlain), vRock.x, floor(vRock.z + 0.5), 1.0, pixel);
	rock.colour *= vRock.y * mix(${HOLLOW.toFixed(2)}, 1.0, vRock.w);
	return Skin(rock.colour, rock.normal, rock.open, rock.rough, 0.0, vec3(0.0), 1.0);
}
`,
	uniforms: () => ({}),
	flat: { corner: (_, y) => ({ aRock: [y, PALEST, 3, 1] }) },
});
