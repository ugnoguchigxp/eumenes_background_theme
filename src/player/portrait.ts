/** Finds the people and props an authored shot shows, over the duration of the cut. */
import { PerspectiveCamera, Vector3 } from "three";
import { eyesAt, sceneAt, type Subject, type Timetable } from "../play";
import type { Seen } from "./drawn";
import { WIDE, type Heights } from "./near";

export function inShot(
	table: Timetable,
	cut: Timetable["shots"][number],
	{ eye, to: target, fov }: Seen,
	{ eyes, groundAt }: Heights,
	props: ReadonlySet<string>,
): Subject | undefined {
	const from = cut.from;
	const to = Math.max(
		from,
		(table.shots.find(({ from: next }) => next > from)?.from ?? table.to) -
			1e-5,
	);
	const times = new Set([from, (from + to) / 2, to]);
	for (const event of table.events)
		for (const second of [event.from, (event.from + event.to) / 2, event.to])
			if (from < second && second < to) times.add(second);
	const camera = new PerspectiveCamera(fov, WIDE);
	camera.position.set(...eye);
	camera.lookAt(...target);
	camera.updateMatrixWorld();
	const visible = ([x, z]: readonly [number, number], height: number) => {
		const p = new Vector3(x, groundAt(x, z) + height, z).project(camera);
		return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1;
	};
	const heads: Subject["heads"][number][] = [];
	const low: Subject["low"][number][] = [];
	const visited = new Set<string>();
	for (const second of [...times].sort((a, b) => a - b)) {
		const scene = sceneAt(table, second);
		for (const [who, person] of scene.people) {
			const { at, gone, yaw } = person;
			const sits = person.sits?.high;
			const key = JSON.stringify([who, at, sits]);
			if (gone || visited.has(key) || !visible(at, eyesAt(eyes(who), sits)))
				continue;
			visited.add(key);
			heads.push({ who, at, yaw, ...(sits !== undefined && { sits }) });
		}
		for (const [id, thing] of scene.things) {
			if (!props.has(id) || !thing.at) continue;
			const { at, high = 0 } = thing;
			const key = JSON.stringify([id, at, high]);
			if (visited.has(key) || !visible(at, high)) continue;
			visited.add(key);
			low.push({ at, high });
		}
	}
	if (heads.length || low.length) return { heads, low };
}
