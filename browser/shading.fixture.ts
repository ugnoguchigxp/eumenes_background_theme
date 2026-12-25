/**
 * How whoever is on a stage is shaded, in numbers: how bright faces are in a shot, what light a grey ball takes that is
 * painted as people are, and how dark the ground is round somebody's feet. (It goes on from what ./stages.fixture.ts plays.)
 */
import {
	DirectionalLight,
	Mesh,
	type MeshBasicMaterial,
	type Object3D,
	PerspectiveCamera,
	Vector3,
} from "three";
import { sheet } from "../src/props/sheet";
import { celled } from "../src/props/cel";
import type { StageDrawn, Standing } from "../src/player/drawn";
import type { Hour, Time } from "../src/play";
import { pixels, played } from "./stages.fixture";

type V = readonly [number, number, number];
type Drawing = Parameters<StageDrawn["draw"]>;
/** What each stage was last asked to draw. */
const asked = new WeakMap<StageDrawn, Drawing>();
function stageNow() {
	const { stage, show, renderer } = played();
	if (!asked.has(stage)) {
		const { draw } = stage;
		stage.draw = (...all) => {
			asked.set(stage, all);
			draw(...all);
		};
	}
	return { stage, show, size: renderer.domElement };
}
const brightAt = (all: Uint8Array, i: number) =>
	0.21 * all[i]! + 0.72 * all[i + 1]! + 0.07 * all[i + 2]!;

/** The pixel that a place falls on as it is seen from there; the lowest row comes first. */
function lens([{ eye, to, fov }]: Drawing | [Drawing[0]]) {
	const { width, height } = stageNow().size;
	const camera = new PerspectiveCamera(fov, width / height);
	camera.position.set(...eye);
	camera.lookAt(...to);
	camera.updateMatrixWorld();
	return (at: Vector3) => {
		const { x, y } = at.clone().project(camera);
		return [((x + 1) / 2) * width, ((y + 1) / 2) * height] as const;
	};
}
/** How bright each pixel round one is. */
function spots(all: Uint8Array, [x, y]: readonly [number, number], r: number) {
	const { width, height } = stageNow().size;
	const out: number[] = [];
	for (let j = Math.ceil(y - r); j <= y + r; j++)
		for (let i = Math.ceil(x - r); i <= x + r; i++) {
			if (i < 0 || j < 0 || i >= width || j >= height) continue;
			if (Math.hypot(i - x, j - y) > r) continue;
			out.push(brightAt(all, (j * width + i) * 4));
		}
	return out;
}
const mean = (all: readonly number[]) =>
	all.reduce((sum, one) => sum + one, 0) / all.length;
function placeOf(object: Object3D, name: string) {
	const found = object.getObjectByName(name);
	return found && new Vector3().setFromMatrixPosition(found.matrixWorld);
}

const clear = (time: Time): Hour => ({ time, weather: "clear" });
/** Has the colours of all that is there so many times brighter; what it returns takes that back. */
function painted(of: Object3D, much: number) {
	const known = new Set<MeshBasicMaterial>();
	of.traverse((it) => {
		if (it instanceof Mesh)
			for (const one of [it.material as MeshBasicMaterial].flat())
				// (What glows about somebody has no colour of its own.)
				if (one.color) known.add(one);
	});
	for (const { color } of known) color.multiplyScalar(much);
	return () => {
		for (const { color } of known) color.multiplyScalar(1 / much);
	};
}

/** Has it shaded otherwise by the stage that it is on by now: with `to` in the place of `from`. */
function changed(of: Object3D, [from, to]: readonly [string, string]) {
	of.traverse((it) => {
		if (!(it instanceof Mesh)) return;
		const material = it.material as MeshBasicMaterial;
		const { onBeforeCompile: hook } = material;
		const key = `${material.customProgramCacheKey()}|${to}`;
		material.customProgramCacheKey = () => key;
		material.onBeforeCompile = (shader, by) => {
			hook.call(material, shader, by);
			if (!shader.fragmentShader.includes(from))
				throw new Error(`it is not shaded with ${from}`);
			shader.fragmentShader = shader.fragmentShader.replace(from, to);
		};
		material.needsUpdate = true;
	});
}

const GREY = 0.72;
/** A ball that is painted as what people hold is. */
function greyBall(r: number) {
	const turn = (t: number, a: number): V => [
		Math.sin(t) * Math.sin(a),
		Math.cos(t),
		Math.sin(t) * Math.cos(a),
	];
	const rows = Array.from({ length: 65 }, (_, i) =>
		Array.from({ length: 129 }, (_, j) => {
			const out = turn((i * Math.PI) / 64, (j * Math.PI) / 64);
			return { at: out.map((k) => k * r) as never as V, out, much: 0 };
		}),
	);
	const grey = [GREY, GREY, GREY] as const;
	return celled([
		[sheet(rows), { from: grey, to: grey, shade: [0.6, 0.6, 0.6] }],
	]);
}

export const shading = {
	/** Where each one stands. */
	stand: () =>
		stageNow().stage.actors.children.map(
			({ position }) => position.toArray() as never as V,
		),
	/** Of each face that is turned to the eye in a shot, and is in it: how bright its skin is under the eyes, and at the least in the brighter fifth there. */
	faces(time: number, shot: string) {
		const { stage, show } = stageNow();
		show.view.choose(shot);
		show.draw(show.tables()[time]!.from + 1);
		const all = pixels();
		const seen = asked.get(stage)!;
		const on = lens(seen);
		return stage.actors.children.flatMap((one, who) => {
			const [left, right, head] = ["left_eye", "right_eye", "head"].map(
				(name) => placeOf(one, name),
			);
			if (!left || !right || !head) return [];
			const middle = left.clone().add(right).divideScalar(2);
			const ahead = middle.clone().sub(head).setY(0).normalize();
			const to = new Vector3(...seen[0].eye).sub(middle).normalize();
			if (ahead.dot(to) < 0.6) return [];
			// (Under the eyes: no hair hangs there.)
			const under = middle.clone();
			under.y -= 0.42 * left.distanceTo(right);
			const [at, edge] = [on(under), on(left)];
			const r = Math.max(1.5, Math.abs(edge[0] - at[0]) * 0.8);
			const skin = spots(all, at, r).toSorted((a, b) => a - b);
			if (!skin.length) return [];
			const top = skin[Math.floor(0.8 * skin.length)]!;
			return [{ who, bright: mean(skin), top, at, r }];
		});
	},
	/** How bright and how red, for how blue, each of them is down the front of the throat, from the chin to the hollow between the collarbones. */
	throats(time: Time) {
		const { stage, show, size } = stageNow();
		show.draw(show.tables()[0]!.from + 1);
		const [, second, , standing] = asked.get(stage)!;
		return stage.actors.children.flatMap((one) => {
			const [left, right, head, neck] = [
				"left_eye",
				"right_eye",
				"head",
				"neck",
			].map((name) => placeOf(one, name));
			if (!left || !right || !head || !neck) return [];
			const eyes = left.clone().add(right).divideScalar(2);
			const ahead = eyes.clone().sub(head).setY(0).normalize();
			const to = neck.clone().lerp(head, 0.5);
			const { x, y, z } = to.clone().addScaledVector(ahead, 0.8);
			const seen = {
				eye: [x, y - 0.1, z],
				to: [to.x, to.y, to.z],
				fov: 16,
			} as const;
			stage.draw(seen, second, clear(time), standing);
			const [all, on] = [pixels(), lens([seen])];
			const down = Array.from({ length: 16 }, (_, i) => {
				const at = neck.clone().lerp(head, 1.2 - i * 0.07);
				const [x, y] = on(at.addScaledVector(ahead, 0.05));
				const k = (Math.round(y) * size.width + Math.round(x)) * 4;
				return {
					bright: mean(spots(all, [x, y], 6)),
					red: all[k]! / all[k + 2]!,
				};
			});
			return [down];
		});
	},
	/** The light that a ball there takes, by the way that its faces look: brightness 0 to 255. `head`: it is somebody's; `but`: with that part of the shader otherwise. */
	ball(
		time: Time,
		at: V,
		{
			r = 0.12,
			from = [0, 0.25, 1] as V,
			head = false,
			but,
		}: {
			r?: number;
			from?: V;
			head?: boolean;
			but?: readonly [string, string];
		} = {},
	) {
		const { stage } = stageNow();
		const ball = greyBall(r);
		ball.object.matrix.setPosition(...at);
		const others = [...stage.actors.children];
		stage.actors.clear();
		stage.actors.add(ball.object);
		const long = Math.hypot(...from);
		const way = from.map((k) => k / long) as never as V;
		const eye = at.map((k, i) => k + way[i]! * r * 11) as never as V;
		const seen = { eye, to: at, fov: 14 };
		const standing: Standing = {
			object: ball.object,
			bulks: [],
			...(head && { head: { at, round: r * 1.2, skin: GREY } }),
		};
		stage.draw(seen, 1, clear(time), [standing]);
		if (but) {
			changed(ball.object, but);
			stage.draw(seen, 1, clear(time), [standing]);
		}
		const all = pixels();
		const on = lens([seen]);
		const out: { way: V; bright: number }[] = [];
		for (let i = 1; i < 24; i++)
			for (let j = 0; j < 48; j++) {
				const [t, a] = [(i * Math.PI) / 24, (j * Math.PI) / 24];
				const n = new Vector3(
					Math.sin(t) * Math.sin(a),
					Math.cos(t),
					Math.sin(t) * Math.cos(a),
				);
				if (n.dot(new Vector3(...way)) < 0.35) continue;
				const place = n
					.clone()
					.multiplyScalar(r)
					.add(new Vector3(...at));
				out.push({
					way: n.toArray(),
					bright: mean(spots(all, on(place), 1.5)),
				});
			}
		stage.actors.clear();
		stage.actors.add(...others);
		ball.dispose();
		return out;
	},
	/** How much darker the top of something is, that lies on the ground there and is as thin as paper, for the shade under it. */
	lying(time: Time, [x, , z]: V) {
		const { stage } = stageNow();
		const r = 0.15;
		const ball = greyBall(r);
		const at: V = [x, stage.groundAt(x, z) + 0.004, z];
		ball.object.matrix.makeScale(1, 0.02, 1).setPosition(...at);
		const others = [...stage.actors.children];
		stage.actors.clear();
		stage.actors.add(ball.object);
		const seen = {
			eye: [x, at[1] + 1.2, z + 1.6] as V,
			to: at,
			fov: 14,
		};
		const on = lens([seen]);
		const [without, dark] = [[], [{ from: at, to: at, round: 0.02 }]].map(
			(bulks) => {
				stage.draw(seen, 1, clear(time), [{ object: ball.object, bulks }]);
				const all = pixels();
				return Array.from({ length: 81 }, (_, i) => {
					const [a, b] = [(i % 9) - 4, Math.floor(i / 9) - 4];
					if (Math.hypot(a, b) > 4) return 1;
					const place = new Vector3(x + a * 0.03, at[1], z + b * 0.03);
					return mean(spots(all, on(place), 1.5));
				});
			},
		) as [number[], number[]];
		stage.actors.clear();
		stage.actors.add(...others);
		ball.dispose();
		return Math.max(...without.map((was, i) => 1 - dark[i]! / was));
	},
	/** How bright some places of the stage are, seen from in front of them with nobody there. */
	places(time: Time, eye: V, to: V, at: readonly V[]) {
		const { stage } = stageNow();
		const seen = { eye, to, fov: 40 };
		stage.actors.visible = false;
		stage.draw(seen, 1, clear(time), []);
		const all = pixels();
		stage.actors.visible = true;
		const on = lens([seen]);
		return at.map((one) => mean(spots(all, on(new Vector3(...one)), 3)));
	},
	/** Of the shadows that people throw on themselves and on each other: how many pixels they take in a shot, and how many are strewn about by themselves, dark or bright. */
	specks(time: number, shot: string) {
		const { stage, show } = stageNow();
		show.view.choose(shot);
		let sun: DirectionalLight | undefined;
		stage.actors.parent!.traverse((it) => {
			if (it instanceof DirectionalLight) sun = it;
		});
		const picture = (shade: number) => {
			sun!.shadow.intensity = shade;
			show.draw(show.tables()[time]!.from + 1);
			return pixels();
		};
		const [without, dark] = [picture(0), picture(1)];
		const { width, height } = stageNow().size;
		const kept = new Uint8Array(width * height);
		for (let i = 0; i < kept.length; i++)
			if (brightAt(without, i * 4) - brightAt(dark, i * 4) > 5) kept[i] = 1;
		// (Alone: at most two of the eight round it are as it is. A row of such is the edge of something thin, a swarm is not.)
		const alone: number[] = [];
		const swarm = new Uint8Array(width * height);
		for (let j = 5; j < height - 5; j++)
			for (let i = 5; i < width - 5; i++) {
				const k = j * width + i;
				let like = -1;
				for (const y of [-width, 0, width])
					for (const x of [-1, 0, 1]) if (kept[k + y + x] === kept[k]) like++;
				if (like > 2) continue;
				alone.push(k);
				for (let y = -5; y <= 5; y++)
					for (let x = -5; x <= 5; x++) swarm[k + y * width + x]!++;
			}
		return {
			shade: kept.reduce((sum, one) => sum + one, 0),
			strewn: alone.filter((k) => swarm[k]! > 14).length,
		};
	},
	/**
	 * How much darker the ground is round the feet of the `who`-th than it would be if they kept no light from it, by how
	 * far it is from a shoe: 0.2 is a fifth. `side`: on which of eight. Nothing of what somebody hides is counted.
	 */
	feet(time: number, who: number) {
		const { stage, show } = stageNow();
		show.draw(show.tables()[time]!.from + 1);
		const [, second, hour, standing = []] = asked.get(stage)!;
		const one = stage.actors.children[who]!;
		const feet = ["left", "right"].map(
			(side) =>
				[
					placeOf(one, `${side}_foot`)!,
					placeOf(one, `${side}_toe_base`)!,
				] as const,
		);
		const middle = feet[0]![0].clone().add(feet[1]![0]).divideScalar(2);
		const ground = stage.groundAt(middle.x, middle.z);
		const seen = {
			eye: [middle.x, ground + 2.4, middle.z + 1.6] as V,
			to: [middle.x, ground, middle.z + 0.15] as V,
			fov: 40,
		};
		const picture = (of: readonly Standing[]) => {
			stage.draw(seen, second, hour, of);
			return pixels();
		};
		// (Its own feet only: somebody else may stand near.)
		const dark = picture(
			standing.map((it) => (it.object === one ? it : { ...it, bulks: [] })),
		);
		const without = picture(standing.map((it) => ({ ...it, bulks: [] })));
		// (Whatever is another colour then is somebody.)
		const back = painted(stage.actors, 8);
		const other = picture(standing.map((it) => ({ ...it, bulks: [] })));
		back();
		const on = lens([seen]);
		const { width } = stageNow().size;
		const out: { off: number; side: number; dark: number }[] = [];
		for (let a = -1.1; a <= 1.1; a += 0.02)
			for (let b = -0.7; b <= 0.9; b += 0.02) {
				const [x, z] = [middle.x + a, middle.z + b];
				const at = new Vector3(x, stage.groundAt(x, z), z);
				const [i, j] = on(at).map(Math.round) as [number, number];
				const k = (j * width + i) * 4;
				if (Math.abs(brightAt(without, k) - brightAt(other, k)) > 2) continue;
				// (A shoe is some 9 cm wide, and goes 6 cm beyond the bones at either end.)
				const off = Math.min(
					...feet.map(([heel, toe]) => {
						const line = toe.clone().sub(heel).setY(0);
						const long = line.length();
						const to = new Vector3(x, heel.y, z).sub(heel).setY(0);
						const t = Math.min(
							long + 0.05,
							Math.max(-0.03, to.dot(line) / long),
						);
						return to.sub(line.multiplyScalar(t / long)).length() - 0.05;
					}),
				);
				if (off < 0) continue;
				const was = brightAt(without, k);
				if (was < 8) continue;
				const side = Math.floor((Math.atan2(b, a) / Math.PI + 1) * 3.999);
				out.push({ off, side, dark: 1 - brightAt(dark, k) / was });
			}
		return out;
	},
};
declare global {
	interface Window {
		shading: typeof shading;
	}
}
window.shading = shading;
