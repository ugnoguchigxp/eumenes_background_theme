import type { Surroundings } from "../../parts/buildings/glsl";
import { LAMPS } from "./halt";
import { BED_UNDER } from "./open-line";

/**
 * `platformLamps(place)`: what the lamps of a small station (./halt.ts) throw there at night. Needs `uNight`.
 * `uPlatformLamps`: where the first of them stands along the line, and how many there are.
 */
export const platformLampsGlsl = /* glsl */ `
uniform vec2 uPlatformLamps;
vec3 platformLamps(vec3 world) {
	if (uNight < 0.01 || uPlatformLamps.y < 1.5) return vec3(0.0);
	float k = clamp(floor((world.x - uPlatformLamps.x) / ${LAMPS.apart.toFixed(1)}), 0.0, uPlatformLamps.y - 2.0);
	float sum = 0.0;
	for (int i = 0; i < 2; i++) {
		vec3 way = vec3(uPlatformLamps.x + (k + float(i)) * ${LAMPS.apart.toFixed(1)}, ${LAMPS.up.toFixed(2)}, ${LAMPS.z.toFixed(2)}) - world;
		sum += 1.0 / (1.0 + 0.09 * dot(way, way));
	}
	return vec3(1.0, 0.83, 0.6) * uNight * sum;
}
`;
/** `wayToLamps(place)`: to where that comes from, the shorter the more sides it is on. After `platformLampsGlsl`. */
export const wayToLampsGlsl = /* glsl */ `
vec3 wayToLamps(vec3 world) {
	float k = clamp(floor((world.x - uPlatformLamps.x) / ${LAMPS.apart.toFixed(1)}), 0.0, max(uPlatformLamps.y - 2.0, 0.0));
	vec3 sum = vec3(0.0);
	float all = 0.0;
	for (int i = 0; i < 2; i++) {
		vec3 way = vec3(uPlatformLamps.x + (k + float(i)) * ${LAMPS.apart.toFixed(1)}, ${LAMPS.up.toFixed(2)}, ${LAMPS.z.toFixed(2)}) - world;
		float much = 1.0 / (1.0 + 0.09 * dot(way, way));
		sum += much * normalize(way);
		all += much;
	}
	return sum / all;
}
`;

/**
 * What the line adds to the town's light (../../parts/buildings/glsl.ts): the lamps of tunnels and under
 * station canopies, and the paving and the ceiling of a platform.
 */
export const alongTheLine: Surroundings = /* glsl */ `
uniform vec2 uStationSpan;
uniform vec2 uTunnelSpan;
uniform float uDistanceMod;
${platformLampsGlsl}
void sheltered(bool theme, vec3 world, vec3 n, vec3 own, inout float sun, inout vec3 ambient) {
	// Subtle extra upward bounce on downward station undersides so ceilings never crush to black.
	if (theme && n.y < -0.3) {
		ambient = max(ambient, mix(uGroundAmbient, uSkyAmbient, 0.45) * 1.15);
		// Soft warm-white bounce along the two canopy fluorescent rows (own.z near +1.2 and -1.8).
		float strip = exp(-pow(abs(own.z - 1.2) / 1.8, 2.0)) + exp(-pow(abs(own.z + 1.8) / 1.8, 2.0));
		ambient += vec3(0.24, 0.23, 0.20) * strip * (0.45 + 0.55 * uNight);
	}
	// Analytical occlusion & periodic practical lights inside tunnels and under station canopies.
	float worldAlong = world.x + uDistanceMod;
	float inStation = smoothstep(uStationSpan.x - 0.8, uStationSpan.x + 0.8, world.x)
		* (1.0 - smoothstep(uStationSpan.y - 0.8, uStationSpan.y + 0.8, world.x))
		* step(-9.9, world.z) * step(world.z, -1.3) * step(world.y, 12.55);
	float inTunnel = smoothstep(uTunnelSpan.x - 2.0, uTunnelSpan.x + 4.0, world.x)
		* (1.0 - smoothstep(uTunnelSpan.y - 4.0, uTunnelSpan.y + 2.0, world.x))
		* step(-5.5, world.z) * step(world.z, -3.5);
	if (inStation > 0.01) {
		sun *= 1.0 - 0.65 * inStation;
		float bay = abs(fract(worldAlong / 9.0) - 0.5) * 9.0;
		float pool = exp(-bay * bay * 0.16) * smoothstep(7.8, 11.8, world.y);
		ambient += vec3(0.32, 0.30, 0.27) * pool * inStation * (0.14 + 0.86 * uNight);
	}
	if (inTunnel > 0.01) {
		sun *= 1.0 - inTunnel;
		ambient *= mix(1.0, 0.18, inTunnel);
		float lampDx = abs(fract((worldAlong - 3.0) / 12.0) - 0.5) * 12.0;
		float lampDy = world.y - 10.7;
		float lampPool = exp(-(lampDx * lampDx * 0.12 + lampDy * lampDy * 0.14));
		ambient += vec3(0.75, 0.58, 0.38) * lampPool * inTunnel * 0.65;
	}
	ambient += platformLamps(world) * (0.55 + 0.45 * n.y) * 1.1;
}
void surfaced(bool theme, vec3 world, vec3 n, vec3 base, inout vec3 colour) {
	if (!theme) return;
	float detailS = 1.0 - smoothstep(0.06, 0.22, max(length(fwidth(world.xz)), 1e-4));
	if (n.y > 0.5 && world.y < ${BED_UNDER.toFixed(2)}) {
		// The bed under the rails: broken stone, each a tone of its own, dark between two of them.
		vec2 at = world.xz / 0.075;
		vec2 cell = floor(at);
		float near = 9.0;
		float next = 9.0;
		float tone = 0.5;
		for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
			vec2 one = cell + vec2(float(i), float(j));
			vec2 off = one + 0.15 + 0.7 * vec2(hash(vec3(one, 5.0)), hash(vec3(one, 6.0))) - at;
			float far = dot(off, off);
			if (far < near) { next = near; near = far; tone = hash(vec3(one, 7.0)); }
			else next = min(next, far);
		}
		float gap = smoothstep(0.02, 0.35, sqrt(next) - sqrt(near));
		float fine = 1.0 - smoothstep(0.03, 0.09, max(length(fwidth(world.xz)), 1e-4));
		colour *= mix(0.7, (0.42 + 0.58 * gap) * (0.72 + 0.56 * tone), fine) * (0.92 + 0.16 * solidNoise(world.xz * 0.8));
	} else if (n.y > 0.5 && world.y < 10.2) {
		if (base.r > 0.65 && base.b < 0.45) {
			// Yellow tactile paving blocks (点字ブロック): 0.3m tiles with raised studs or guide bars.
			vec2 tUv = fract(world.xz / 0.30);
			float tJoint = 1.0 - smoothstep(0.0, 0.05, min(min(tUv.x, 1.0 - tUv.x), min(tUv.y, 1.0 - tUv.y)));
			bool guideLine = world.z < -4.5;
			float relief = guideLine
				? smoothstep(0.09, 0.16, abs(fract(world.z / 0.075) - 0.5)) * step(0.1, tUv.x) * step(tUv.x, 0.9)
				: (1.0 - smoothstep(0.12, 0.22, length(fract(tUv * 5.0) - 0.5))) * step(0.08, tUv.x) * step(tUv.x, 0.92) * step(0.08, tUv.y) * step(tUv.y, 0.92);
			colour *= mix(1.0, (0.94 + 0.13 * relief) * (1.0 - 0.14 * tJoint), detailS);
		} else {
			// Subtle 0.6m × 0.6m anti-slip platform terrazzo paving tiles.
			vec2 pCell = floor(world.xz / 0.60);
			vec2 pUv = fract(world.xz / 0.60);
			float pJoint = 1.0 - smoothstep(0.0, 0.03, min(min(pUv.x, 1.0 - pUv.x), min(pUv.y, 1.0 - pUv.y)));
			float pVar = (hash(vec3(pCell, 13.0)) - 0.5) * 0.06;
			float grit = (solidNoise(world.xz * 7.5) - 0.5) * 0.035;
			colour *= mix(1.0, (1.0 + pVar + grit) * (1.0 - 0.10 * pJoint), detailS);
		}
	} else if (n.y < -0.5 && world.y > 11.5) {
		// Ribbed metal-deck / acoustic ceiling panels under the canopy.
		float rib = 0.5 + 0.5 * sin(world.x * 19.63);
		float panelJoint = 1.0 - smoothstep(0.0, 0.02, min(fract(world.x / 2.5), 1.0 - fract(world.x / 2.5)));
		float seamZ = 1.0 - smoothstep(0.0, 0.02, min(fract(world.z / 2.4), 1.0 - fract(world.z / 2.4)));
		colour *= mix(1.0, (0.92 + 0.11 * rib) * (1.0 - 0.14 * max(panelJoint, seamZ)), detailS);
	}
}
`;
