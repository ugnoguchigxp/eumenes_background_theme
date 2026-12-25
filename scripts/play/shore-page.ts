/** The page in which the river bank is looked at (../play/shore.ts): an old woman at the washing place, and a ball in the shallows. */
import {
	Mesh,
	MeshLambertMaterial,
	SphereGeometry,
	WebGLRenderer,
} from "three";
import type { Time } from "../../src/play";
import type { MakeStage } from "../../src/player/drawn";
import { riverBankWith } from "../../src/stages/river-bank";
import { riverBank } from "../../src/stages/river-bank/plan";
import type { Steps } from "../../src/stages/river-bank/actors";
import {
	actor,
	dresser,
	idle,
	pictures,
	readModel,
	settled,
} from "./acting/people";

const [WIDE, HIGH] = [1920, 1080];
export type Asked = {
	time: Time;
	shot: string;
	second?: number;
	/** Seen from elsewhere than the shot. */
	from?: { eye: Three; to: Three; fov: number };
	steps?: Partial<Steps>;
	/** Somewhere else to stand than at the washing place. */
	at?: readonly [number, number];
};
type Three = readonly [number, number, number];

const bytes = (text: string) =>
	Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const model = readModel(
	bytes(document.getElementById("people")!.textContent.trim()),
);
const renderer = new WebGLRenderer({
	antialias: false,
	preserveDrawingBuffer: true,
	powerPreference: "high-performance",
});
document.body.append(renderer.domElement);

const { rig, dress } = dresser(model);
const woman = actor(model, rig, pictures());
const dressed = dress(settled({ seed: 12, sex: -1, age: 72 }));
woman.show(dressed);
const stands = idle(
	{
		rig,
		joints: dressed.made.joints,
		sight: dressed.made.sight,
		age: 72,
	},
	dressed.fit,
);
const ACROSS = 0.35;
const ball = new Mesh(
	new SphereGeometry(ACROSS / 2, 48, 32),
	new MeshLambertMaterial({ color: 0xe3a98f }),
);

let now: { key: string; stage: ReturnType<MakeStage> } | undefined;
async function stageOf(steps: Partial<Steps> = {}) {
	const all = { cast: true, shaded: true, lines: true, ...steps };
	const key = JSON.stringify(all);
	if (now?.key === key) return now.stage;
	now?.stage.dispose();
	const stage = riverBankWith(renderer, { seed: 12 }, all);
	now = { key, stage };
	stage.actors.add(woman.group, ball);
	stage.resize(WIDE, HIGH, 1);
	pose(stage, riverBank.marks["washing-place"]!.at, 0);
	await stage.prepare();
	return stage;
}
function pose(
	stage: ReturnType<MakeStage>,
	[x, z]: readonly [number, number],
	second: number,
) {
	woman.group.position.set(x, stage.groundAt(x, z) + dressed.lift, z);
	woman.stand(stands.at(second % stands.seconds));
	const [bx, bz] = riverBank.marks.shallows!.spot;
	ball.position.set(bx, stage.waterAt(bx, bz) + ACROSS * 0.18, bz);
}
async function draw({ time, shot, second = 5, from, steps, at }: Asked) {
	const stage = await stageOf(steps);
	const seen = from ?? riverBank.shots[shot]!;
	pose(stage, at ?? riverBank.marks["washing-place"]!.at, second);
	const half = Math.tan((seen.fov * Math.PI) / 360);
	const dots = Math.max(1.6, Math.min(HIGH / 250, 1.3 + HIGH / 600));
	woman.line.value = (dots * 2 * half) / HIGH;
	stage.draw(seen, second, { time, weather: "clear" });
	return stage;
}
const gl = renderer.getContext();
const pixel = new Uint8Array(4);
const finish = () =>
	gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
function dots() {
	const all = new Uint8Array(WIDE * HIGH * 4);
	gl.readPixels(0, 0, WIDE, HIGH, gl.RGBA, gl.UNSIGNED_BYTE, all);
	return all;
}

const shore = {
	/** A picture, as the text of a WebP file. */
	async picture(asked: Asked) {
		await draw(asked);
		return renderer.domElement.toDataURL("image/webp", 0.92);
	},
	/** How many of a picture's values are other ones when its second is drawn again after another. */
	async again(asked: Asked) {
		await draw({ ...asked, second: 5 });
		const first = dots();
		await draw({ ...asked, second: 2 });
		const other = dots();
		await draw({ ...asked, second: 5 });
		const last = dots();
		let [same, moved, most] = [0, 0, 0];
		first.forEach((v, i) => {
			if (v !== last[i]) same++;
			if (v !== other[i]) moved++;
			most = Math.max(most, Math.abs(v - last[i]!));
		});
		return { differ: same, by: most, moved };
	},
	/** Milliseconds to a picture until the card is done with it: the middle one and the ninth of ten. */
	async takes(asked: Asked, pictures = 60) {
		await draw(asked);
		const all: number[] = [];
		for (let k = 0; k < pictures; k++) {
			const since = performance.now();
			await draw({ ...asked, second: 5 + k / 24 });
			finish();
			all.push(performance.now() - since);
		}
		all.sort((a, b) => a - b);
		return {
			middle: all[Math.floor(pictures / 2)]!,
			ninth: all[Math.floor(pictures * 0.9)]!,
			calls: renderer.info.render.calls,
		};
	},
	/** What has gone wrong on the card. */
	error: () => gl.getError(),
};
export type Shore = typeof shore;
declare global {
	interface Window {
		shore?: Shore;
	}
}
window.shore = shore;
