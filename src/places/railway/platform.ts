/** A line as a place that one stays in (../place.ts): beside the rails, or on a platform, and looking over the side of -z. */
import { Matrix4, PerspectiveCamera, Vector3, type WebGLRenderer } from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { calm, type Finish } from "../../parts/post";
import type { TreeStock } from "../../parts/trees/stock";
import type { Pose } from "../../parts/walking/walker";
import { type Dry, roofOver } from "../../parts/weather/three";
import { shelterOf } from "./halt";
import type { Route } from "./route";
import { createRailway } from "./scene";
import { trainShadowMap } from "./shadows";

/**
 * How far to either side the land is made, for each metre back: as far as one sees who looks along the line. It is made
 * once for whichever way one looks, or a change of shots would have to wait for it.
 */
const WIDEST = 3.15;

/** (Under the benches and along the foot of what is built it is dark: people stand in it.) */
const finish: Finish = {
	...calm,
	shade: { strength: 0.6, wide: 0.6, reach: 45, even: true },
};

export function createPlatform(
	renderer: WebGLRenderer,
	route: Route,
	trees: TreeStock,
) {
	const camera = new PerspectiveCamera(40, 1, 0.2, 12000);
	camera.rotation.order = "YXZ";
	// (People stand in it, and one sees their shadows from near by.)
	const shadow = {
		...trainShadowMap,
		size: 4096,
		soft: 0.05,
		lift: 0.02,
		bias: 0.02,
	};
	const railway = createRailway(renderer, route, trees, {
		glass: false,
		foams: false,
		shadow,
		finish,
	});
	const { range, skyline } = railway.mountains;
	const forward = new Vector3();
	const turned = new Matrix4();
	let origin = 0;
	let dry: Dry | undefined;
	let whole = false;
	return {
		people: railway.people,
		/** (Across the line all places count from the line itself.) */
		settle(x: number, z: number) {
			if (z) throw new RangeError("a line's places count from the line");
			origin = x;
			const [stop] = route.between(x - 1, x + 1);
			dry = stop?.halt && shelterOf(route.seed, stop);
		},
		lens(degrees: number) {
			camera.fov = degrees;
			camera.updateProjectionMatrix();
		},
		resize(w: number, h: number, pixels: number) {
			const [width, height] = [w, h].map((n) => Math.max(1, Math.round(n)));
			renderer.setPixelRatio(pixels);
			renderer.setSize(width!, height!, false);
			camera.aspect = width! / height!;
			camera.updateProjectionMatrix();
			railway.resize(width!, height!, pixels);
		},
		get ready() {
			return whole;
		},
		/** Has the mountains made, those far off too: one picture is then like the next. (The far ones can be done without.) */
		raise(done: () => void, failed: (reason?: unknown) => void) {
			const all = () => {
				whole = true;
				done();
			};
			range.make(
				() => skyline.make(all, all),
				() => failed(new Error("the mountains could not be made")),
			);
		},
		draw(pose: Pose, clock: number, light: Atmosphere, still: boolean) {
			const { eye, yaw, pitch, roll, speed } = pose;
			const from = [eye[0] - origin, eye[1], eye[2]] as const;
			camera.position.set(...from);
			// three.js looks down −z; a pose's yaw turns from +x towards +z.
			camera.rotation.set(pitch, -yaw - Math.PI / 2, roll);
			camera.updateMatrixWorld();
			camera.getWorldDirection(forward);
			railway.ray
				.copy(camera.projectionMatrixInverse)
				.premultiply(turned.extractRotation(camera.matrixWorld));
			const half = Math.atan(
				Math.tan((camera.fov * Math.PI) / 360) * camera.aspect,
			);
			railway.draw(
				{
					origin,
					eye: from,
					camera,
					spread: WIDEST,
					forward: [forward.x, forward.z],
					half,
					speed,
					stays: { roof: dry && roofOver(dry, eye) },
				},
				clock,
				light,
				still,
				0,
			);
		},
		dispose: railway.dispose,
	};
}
