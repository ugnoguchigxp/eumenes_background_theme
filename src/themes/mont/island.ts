import {
	BufferAttribute,
	BufferGeometry,
	DoubleSide,
	Group,
	Mesh,
	MeshBasicMaterial,
	ShaderMaterial,
	Vector3,
	type Box3,
	type Scene,
} from "three";
import { islandFragment, islandVertex, levelVertex, WATER } from "./glsl";
import { PLAIN, STREET, type Along, type Shape, type Stuff } from "./load";
import type { createSight } from "./sight";

type Level = Mesh<BufferGeometry, ShaderMaterial>;
type Seen = ReturnType<ReturnType<typeof createSight>["groupsAt"]>;
type Uniforms = Record<string, { value: unknown }>;

/** Half the side of the square that the island's file has the bay in, and how high its edge lies all round (scripts/mont/land.py). */
export const BAY = { half: 1536, level: 3.6 } as const;
/** Metres to the sky's edge. */
export const FAR = 9000;
/** Light comes through these, or from them. */
const clear: readonly Stuff[] = ["glass", "lamp"];
/** These lie on a wall, so close that from the bridge a card cannot tell which is nearer: they have to come after it. */
const laid: readonly Stuff[] = ["opening", "glass", "lamp"];
/** Where a stuff's turn to be drawn begins: before the trees and the sky, and the land after all that stands on it. */
const turnOf = (stuff: string) =>
	stuff === "land" ? -4.3 : laid.some((one) => one === stuff) ? -4.6 : -5;

/** A square, for the sea over the bay. */
function square(r: number) {
	const geometry = new BufferGeometry();
	const corners = [-r, 0, -r, r, 0, -r, r, 0, r, -r, 0, r];
	geometry.setAttribute(
		"position",
		new BufferAttribute(Float32Array.from(corners), 3),
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	return geometry;
}
/** A square ring of level sand round the bay, a little under its edge, so that no gap is seen. */
function farSand() {
	const [near, far, y] = [BAY.half - 4, FAR, BAY.level - 0.05];
	const corners = [near, far].flatMap((r) =>
		[
			[-r, -r],
			[r, -r],
			[r, r],
			[-r, r],
		].flatMap(([x, z]) => [x!, y, z!]),
	);
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(Float32Array.from(corners), 3),
	);
	geometry.setIndex(
		[0, 1, 2, 3].flatMap((k) => {
			const next = (k + 1) % 4;
			return [k, next, 4 + next, k, 4 + next, 4 + k];
		}),
	);
	return geometry;
}

/** The island, the bridge and the bay, and the abbey's rooms once they are there. What casts shadows of it goes into `casters`. */
export function createIsland(
	{ groups, outsides }: Pick<Along, "groups" | "outsides">,
	uniforms: Uniforms,
	casters: Scene,
) {
	const all = new Group();
	const cast = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false });
	const materials = new Map<string, ShaderMaterial>();
	const drawn: {
		mesh: Mesh;
		caster: Mesh;
		/** Where it lies, and the middle of that. */
		box: Box3;
		middle: Vector3;
		group: string;
		casts: boolean;
		file: { ready: boolean };
	}[] = [];
	const geometries: BufferGeometry[] = [];
	const made = (stuff: Stuff, inside: boolean) => {
		const name = `${stuff} ${inside}`;
		let material = materials.get(name);
		if (!material) {
			material = new ShaderMaterial({
				uniforms,
				vertexShader: islandVertex(stuff, inside),
				fragmentShader: islandFragment(stuff, inside),
				side: DoubleSide,
			});
			materials.set(name, material);
		}
		return material;
	};
	const isOutside = (group: string) =>
		group === "" || group === STREET || outsides.includes(group);
	// (Beyond the bay's edge the sand itself looks like the sea, where that stands higher.)
	const [ring, sea] = (["land", "sea"] as const).map((what) => {
		const mesh = new Mesh(
			what === "sea" ? square(BAY.half) : farSand(),
			new ShaderMaterial({
				uniforms,
				vertexShader: levelVertex(what === "sea"),
				fragmentShader: islandFragment(what),
				side: DoubleSide,
			}),
		);
		// (Its places say nothing of how high the sea stands.)
		mesh.frustumCulled = what === "land";
		all.add(mesh);
		return mesh;
	}) as [Level, Level];
	let shown = "";
	return {
		group: all,
		/** The middle of it all, for the shadows' map. */
		middle: new Vector3(-25, 40, 5),
		/** One file's shapes come to it, to be seen from the first `show` on after what it returns is called. */
		add(shapes: readonly Shape[]) {
			const file = { ready: false };
			for (const { stuff, group, geometry, matrix } of shapes) {
				const mesh = new Mesh(geometry, made(stuff, !isOutside(group)));
				mesh.name = stuff;
				const caster = new Mesh(geometry, cast);
				for (const one of [mesh, caster]) {
					one.matrixAutoUpdate = false;
					one.matrix.copy(matrix);
				}
				all.add(mesh);
				casters.add(caster);
				geometries.push(geometry);
				mesh.visible = caster.visible = false;
				geometry.computeBoundingBox();
				const box = geometry.boundingBox!.clone().applyMatrix4(matrix);
				drawn.push({
					mesh,
					caster,
					box,
					middle: box.getCenter(new Vector3()),
					group,
					file,
					casts: !clear.includes(stuff),
				});
			}
			return () => {
				file.ready = true;
				shown = "";
			};
		},
		/** The sea stands so high now, in metres. */
		flood(tide: number) {
			sea.visible = ring.visible && tide > WATER;
		},
		/**
		 * Shows what is seen from a place, by the bits of its groups, and hides what is gone. `deep`: what is gone
		 * still keeps the sun away. Returns whether other things cast shadows now.
		 */
		show({ seen, gone, deep }: Seen) {
			const now = `${seen} ${gone} ${deep}`;
			if (now === shown) return false;
			shown = now;
			const has = (bits: number, group: string) =>
				Math.floor(bits / 2 ** groups.indexOf(group)) % 2 === 1;
			const street = drawn.some(
				({ group, file }) => group === STREET && file.ready,
			);
			let changed = false;
			for (const { mesh, caster, group, casts, file } of drawn) {
				if (!file.ready) continue;
				const outside = isOutside(group);
				// (The plain street stands there as long as there is no other.)
				const away = group === PLAIN ? street : outside && has(gone, group);
				const inSight =
					!away &&
					(!groups.includes(group) || group === PLAIN || has(seen, group));
				mesh.visible = inSight;
				const casting =
					casts &&
					(outside ? !away || (deep && group !== PLAIN) : inSight && !deep);
				if (casting !== caster.visible) {
					caster.visible = casting;
					changed = true;
				}
			}
			ring.visible = has(seen, "");
			return changed;
		},
		/**
		 * Has what is near drawn before what is far, so that little is lit that something else then hides.
		 */
		nearFirst(eye: Vector3) {
			for (const { mesh, box, middle } of drawn) {
				const far = box.distanceToPoint(eye) + middle.distanceTo(eye) / 100;
				mesh.renderOrder = turnOf(mesh.name) + (0.3 * far) / (far + 100);
			}
		},
		dispose() {
			for (const { geometry, material } of [ring, sea]) {
				geometry.dispose();
				material.dispose();
			}
			cast.dispose();
			for (const material of materials.values()) material.dispose();
			for (const geometry of geometries) geometry.dispose();
		},
	};
}
