import { elementBase } from "./base-glsl";
import { darkGlsl } from "./dark-glsl";
import { earthGlsl } from "./earth-glsl";
import { flameGlsl } from "./flame-glsl";
import type { Element } from "./kinds";
import { lightGlsl } from "./light-glsl";
import { thunderGlsl } from "./thunder-glsl";
import { waterGlsl } from "./water-glsl";
import { windGlsl } from "./wind-glsl";

/**
 * Each with what its three things are (`Grain.much`) where nothing goes on. `itself`: what more there is of it on a thing
 * that is drawn itself, whose colour has come to be `c`, and which looks to the eye by `nv`, 0 to 1. Round a picture's
 * things the air shows what those lack.
 */
const own: Record<Element, { glsl: string; rest: string; itself?: string }> = {
	flame: { glsl: flameGlsl, rest: "vec3(0.0, 0.0, 0.45)" },
	water: { glsl: waterGlsl, rest: "vec3(0.0)" },
	earth: { glsl: earthGlsl, rest: "vec3(1.0, 0.5, 0.0)" },
	wind: {
		glsl: windGlsl,
		rest: "vec3(0.0, 0.5, 0.0)",
		itself: "c = windThreads(c, b.at, eBlows(b.up), foot, time, 1.0 - b.calm);",
	},
	thunder: { glsl: thunderGlsl, rest: "vec3(0.0)" },
	dark: { glsl: darkGlsl, rest: "vec3(0.0)" },
	light: {
		glsl: lightGlsl,
		rest: "vec3(0.45, 0.0, 0.0)",
		itself: "c = lightWithin(c, nv, g.much.x, 1.0 - 0.6 * b.calm);",
	},
};
/** An element by itself: what all of them share (./base-glsl.ts), and its own `<name>Grain` and `<name>Lit`. */
export const elementGlsl = (element: Element) =>
	elementBase + own[element].glsl;

/**
 * The same, with `<name>On` besides: for a thing that is drawn itself, and not for a finished picture. It asks for the
 * place of the pixel's neighbours, so it has to be called for every pixel of a face.
 */
export const elementSurface = (element: Element) => /* glsl */ `
${elementGlsl(element)}
struct Body {
	/** Where it is on the thing, along its own axes, in metres and \`often\` as many times. */
	vec3 at;
	float often;
	/** Along the same axes: the way its face looks (or nothing, for a face that has to say so itself), and up. */
	vec3 facing;
	vec3 up;
	/** Before the eye, in metres: the place, the way the face looks, and up. */
	vec3 seen;
	vec3 looks;
	vec3 above;
	/** How much of what goes on over it is left out, 0 to 1. */
	float calm;
};
vec3 ${element}On(Body b, float time, vec3 shown) {
	vec3 ax = dFdx(b.at), ay = dFdy(b.at), sx = dFdx(b.seen), sy = dFdy(b.seen);
	vec3 facing = b.facing;
	if (dot(facing, facing) < 1e-8) facing = cross(ax, ay);
	if (dot(facing, facing) == 0.0) facing = b.up;
	float across = length(ax), down = length(ay);
	float foot = max(sqrt(across * down), 0.3 * max(across, down));
	Grain g = ${element}Grain(Place(b.at, eUnit(facing), b.up, eBlows(b.up), foot, time));
	g.slope *= 1.0 - b.calm;
	g.much = mix(g.much, ${own[element].rest}, b.calm);
	// The slope is known along the thing's own axes; how those run over the picture turns it to the eye's, whatever
	// bones or a normal map have done.
	vec3 r1 = cross(sy, b.looks), r2 = cross(b.looks, sx);
	float det = dot(sx, r1);
	vec3 bent = (dot(g.slope, ax) * r1 + dot(g.slope, ay) * r2) / b.often;
	float nv = clamp(dot(eUnit(b.looks), eUnit(-b.seen)), 0.0, 1.0);
	vec3 c = ${element}Lit(g, Seeing(eUnit(abs(det) * b.looks - sign(det) * bent), b.looks, eUnit(-b.seen), b.above, 0.0), shown, shown);
	${own[element].itself ?? ""}
	return clamp(c, 0.0, 1.0);
}
`;
