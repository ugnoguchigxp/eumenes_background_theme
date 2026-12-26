import type { Surroundings } from "../../parts/buildings/glsl";

/** What the line adds to the town's light (../../parts/buildings/glsl.ts): the lamps of tunnels. */
export const tunnelLight: Surroundings = /* glsl */ `
uniform vec2 uTunnelSpan;
uniform float uDistanceMod;
void sheltered(vec3 world, inout float sun, inout vec3 ambient) {
	float worldAlong = world.x + uDistanceMod;
	float inTunnel = smoothstep(uTunnelSpan.x - 2.0, uTunnelSpan.x + 4.0, world.x)
		* (1.0 - smoothstep(uTunnelSpan.y - 4.0, uTunnelSpan.y + 2.0, world.x))
		* step(-5.5, world.z) * step(world.z, -3.5);
	if (inTunnel > 0.01) {
		sun *= 1.0 - inTunnel;
		ambient *= mix(1.0, 0.18, inTunnel);
		float lampDx = abs(fract((worldAlong - 3.0) / 12.0) - 0.5) * 12.0;
		float lampDy = world.y - 10.7;
		float lampPool = exp(-(lampDx * lampDx * 0.12 + lampDy * lampDy * 0.14));
		ambient += vec3(0.75, 0.58, 0.38) * lampPool * inTunnel * 0.65;
	}
}
`;
