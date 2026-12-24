/** What the light of a room's windows and of its lamp does not reach: a map of depths from each place that it comes from. */
import {
	DepthFormat,
	DepthTexture,
	DoubleSide,
	LessEqualCompare,
	LinearFilter,
	Matrix4,
	OrthographicCamera,
	PerspectiveCamera,
	RedFormat,
	Scene,
	ShaderMaterial,
	UnsignedShortType,
	Vector3,
	WebGLRenderTarget,
	type Camera,
	type Object3D,
	type WebGLRenderer,
} from "three";
import type { RoomPlan } from "./house";
import { MM } from "./kinds";
import { END, START } from "./layout";
import type { Key } from "./lights";
import { TILES } from "./rays-glsl";
import { casterFragment, casterVertex } from "./room-glsl";

/** Texels along each side of a map, on a card that takes them. */
const TILE = 768;
/** What has to be in them: metres to either side of the way, down and up, and on along it. */
const [ASIDE, DOWN, UP] = [30, -1, 20];

export function createMaps({ capabilities }: WebGLRenderer) {
	const tile = Math.min(
		TILE,
		Math.floor(capabilities.maxTextureSize / TILES.across),
	);
	const wide = TILES.across * tile;
	const high = TILES.up * tile;
	const depthTexture = new DepthTexture(wide, high);
	depthTexture.format = DepthFormat;
	depthTexture.type = UnsignedShortType;
	depthTexture.compareFunction = LessEqualCompare;
	depthTexture.minFilter = LinearFilter;
	depthTexture.magFilter = LinearFilter;
	const target = new WebGLRenderTarget(wide, high, {
		depthTexture,
		format: RedFormat,
	});
	target.scissorTest = true;
	return {
		texture: depthTexture,
		target,
		tile,
		dispose() {
			target.dispose();
			depthTexture.dispose();
		},
	};
}
export type Maps = ReturnType<typeof createMaps>;

/** What throws shadows is drawn with this, from both its sides. */
export const casterLook = (uniforms: Record<string, { value: unknown }>) =>
	new ShaderMaterial({
		uniforms,
		vertexShader: casterVertex,
		fragmentShader: casterFragment,
		side: DoubleSide,
		polygonOffset: true,
		polygonOffsetFactor: 1.6,
		polygonOffsetUnits: 3,
	});

const corners = [-1, 1].flatMap((x) =>
	[DOWN, UP].flatMap((y) =>
		[START, END].map((z) => new Vector3(x * ASIDE, y, -z * MM)),
	),
);
const middle = new Vector3(0, 3, (-(START + END) / 2) * MM);

/** The eyes that look out of a window at what stands in the room. */
function eyeOf({ at, into }: Key, open: boolean): Camera {
	if (open) {
		const camera = new OrthographicCamera(-52, 52, 52, -52, 1, 260);
		camera.up.set(
			0,
			Math.abs(at[1]) > 0.95 ? 0 : 1,
			Math.abs(at[1]) > 0.95 ? 1 : 0,
		);
		camera.position
			.set(...at)
			.multiplyScalar(130)
			.add(middle);
		camera.lookAt(middle);
		return camera;
	}
	const camera = new PerspectiveCamera();
	camera.position.set(...at);
	const forward = new Vector3();
	const d = new Vector3();
	// (Close by, what is under the window lies all round: it looks more straight into the room there.)
	forward.copy(middle).sub(camera.position).normalize();
	forward.addScaledVector(new Vector3(...into), 0.35).normalize();
	let widest = 1;
	for (const corner of corners) {
		const c = d.copy(corner).sub(camera.position).normalize().dot(forward);
		widest = Math.min(widest, c);
	}
	camera.fov =
		(Math.min(1.13, Math.acos(Math.max(widest, 0))) * 2 * 180) / Math.PI;
	camera.near = 1.2;
	camera.far = 240;
	camera.updateProjectionMatrix();
	camera.lookAt(d.copy(camera.position).add(forward));
	return camera;
}
function lampEye(plan: RoomPlan) {
	const { layout, mirrored } = plan;
	const { at, wide } = layout.lamp;
	const camera = new PerspectiveCamera(146, 1, 1, 240);
	camera.position.set(
		(mirrored ? -1 : 1) * at[0] * MM,
		at[2] * MM,
		-at[1] * MM,
	);
	// (Its own shade is not in the way.)
	camera.near = Math.max(1, wide * MM * 0.62);
	camera.updateProjectionMatrix();
	camera.up.set(0, 0, -1);
	camera.lookAt(camera.position.x, camera.position.y - 1, camera.position.z);
	return camera;
}

/** Draws the maps of a room, one eye after another. */
export function mapped(
	renderer: WebGLRenderer,
	maps: Maps,
	plan: RoomPlan,
	keys: readonly Key[],
	casters: readonly Object3D[],
) {
	const scene = new Scene();
	const views = [
		...keys.map((key, i) => ({
			camera: eyeOf(key, !!plan.layout.open),
			tile: [i % 4, Math.floor(i / 4), 1] as const,
		})),
		{ camera: lampEye(plan), tile: [4, 0, 2] as const },
	].map(({ camera, tile: [x, y, size] }) => {
		camera.updateMatrixWorld();
		const map = new Matrix4()
			.makeTranslation(x / TILES.across, y / TILES.up, 0)
			.multiply(
				new Matrix4().makeScale(size / TILES.across, size / TILES.up, 1),
			)
			.multiply(
				new Matrix4()
					.makeTranslation(0.5, 0.5, 0.5)
					.multiply(new Matrix4().makeScale(0.5, 0.5, 0.5)),
			)
			.multiply(camera.projectionMatrix)
			.multiply(camera.matrixWorldInverse);
		return { camera, map, tile: [x, y, size] as const };
	});
	let next = 0;
	return {
		/** From a place in the room to one on its map. */
		keys: views.slice(0, -1).map(({ map }) => map),
		lamp: views.at(-1)!.map,
		get done() {
			return next >= views.length;
		},
		/** Draws so many more of them. */
		go(count: number) {
			if (next >= views.length) return;
			const before = renderer.getRenderTarget();
			const { autoClear } = renderer;
			scene.add(...casters);
			renderer.autoClear = true;
			for (const { camera, tile } of views.slice(next, next + count)) {
				const [x, y, size] = tile.map((n) => n * maps.tile) as [
					number,
					number,
					number,
				];
				maps.target.viewport.set(x, y, size, size);
				maps.target.scissor.set(x, y, size, size);
				renderer.setRenderTarget(maps.target);
				renderer.render(scene, camera);
			}
			scene.clear();
			renderer.autoClear = autoClear;
			renderer.setRenderTarget(before);
			next += count;
		},
		again() {
			next = 0;
		},
	};
}
export type Mapped = ReturnType<typeof mapped>;
