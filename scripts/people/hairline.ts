/**
 * Where on a head hair grows: one rule for what is painted (./paint.ts) and what stands (./hair.ts).
 * Places are those of the standing body (`rest`), in millimetres.
 */
export const baldness = ["none", "receding", "crown", "horseshoe"] as const;
export interface Hairline {
	/** The line over the brow: up or down, -1 to 1. */
	line: number;
	/** How deep it runs back at the temples, 0 to 1. */
	recess: number;
	bald: (typeof baldness)[number];
}
/** The line's height goes down by so much between two angles from the front, seen from above. */
const steps: [from: number, to: number, by: number][] = [
	[0, 30, 2.5],
	[30, 52, -21.5],
	[50, 72, -31],
	[72, 100, -3],
	[100, 118, -30],
	[116, 150, -36],
];
const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
/** How many millimetres within the hair a place is; below 0 it is bare. The ears are not left out. */
export function within(x: number, y: number, z: number, how: Hairline) {
	const angle = (Math.atan2(Math.abs(x), z - 35) * 180) / Math.PI;
	const back = how.bald === "receding" || how.bald === "horseshoe" ? 1 : 0;
	let edge =
		1659 +
		how.line * 7 * (1 - smooth(40, 70, angle)) +
		back * 16 * (1 - smooth(45, 75, angle));
	for (const [from, to, by] of steps) edge += by * smooth(from, to, angle);
	edge += (how.recess * 20 + back * 16) * Math.exp(-(((angle - 38) / 14) ** 2));
	let far = y - edge;
	if (how.bald === "crown")
		far = Math.min(far, Math.hypot(x, y - 1702, z + 8) - 46);
	if (how.bald === "horseshoe")
		far = Math.min(far, 1664 - y - 46 * (1 - smooth(44, 100, angle)));
	return far;
}
/** The same for a shader; `how` is what `asVector` gives. */
export const withinGlsl = /* glsl */ `
float within(vec3 p, vec4 how) {
	float angle = degrees(atan(abs(p.x), p.z - 35.));
	float back = step(.5, how.z) * (1. - step(1.5, how.z)) + step(2.5, how.z);
	float edge = 1659. + how.x * 7. * (1. - smoothstep(40., 70., angle)) + back * 16. * (1. - smoothstep(45., 75., angle));
	${steps.map(([a, b, by]) => `edge += ${by.toFixed(1)} * smoothstep(${a.toFixed(1)}, ${b.toFixed(1)}, angle);`).join(" ")}
	edge += (how.y * 20. + back * 16.) * exp(-pow((angle - 38.) / 14., 2.));
	float far = p.y - edge;
	if (abs(how.z - 2.) < .5) far = min(far, length(p - vec3(0., 1702., -8.)) - 46.);
	if (how.z > 2.5) far = min(far, 1664. - p.y - 46. * (1. - smoothstep(44., 100., angle)));
	return far;
}`;
export const asVector = (how: Hairline): [number, number, number, number] => [
	how.line,
	how.recess,
	baldness.indexOf(how.bald),
	0,
];
