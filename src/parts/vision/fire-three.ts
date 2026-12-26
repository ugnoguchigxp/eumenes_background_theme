import {
	HalfFloatType,
	LinearFilter,
	Matrix3,
	RGBAFormat,
	Vector2,
	Vector3,
	WebGLRenderTarget,
	type Texture,
	type WebGLRenderer,
} from "three";
import { onlyPrepares } from "../compile-ahead";
import { createBoards } from "./boards";
import {
	airedTo,
	blows,
	broughtBack,
	fireDraws,
	firePictures,
	fireSizes,
	fireSteps,
	fuelWays,
	goesIn,
	metreIn,
	spreadPicture,
	type Sight,
} from "./fire";

const head = "varying vec2 vUv;\n";
const foot = "void main() {\n\tgl_FragColor = vision(vUv);\n}\n";
const cold = "void main() {\n\tgl_FragColor = vec4(0.0);\n}\n";

const kept = ([width, height]: readonly [number, number]) =>
	new WebGLRenderTarget(width, height, {
		type: HalfFloatType,
		format: RGBAFormat,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
		depthBuffer: false,
	});

/** Flames as high as they are in the world, uMetre being what a metre is where they burn. */
const measured = "#define FIRE_REACH(near) clamp(uMetre * 0.26, 0.03, 0.45)\n";

/**
 * The fire of one picture (./fire.ts), kept from one frame to the next. `own`: of one thing by itself,
 * whose flames are as high as goes with it, and not higher the farther off they are.
 */
export function createFire(renderer: WebGLRenderer, own = false) {
	const reach = own ? measured : "";
	const uniforms = {
		uAir: { value: null as Texture | null },
		uHeat: { value: null as Texture | null },
		uFuel: { value: null as Texture | null },
		uAirTexel: { value: new Vector2(1, 1) },
		uHeatTexel: { value: new Vector2(1, 1) },
		uAspect: { value: 1 },
		uSince: { value: 0 },
		uMoment: { value: 0 },
		uBack: { value: new Matrix3() },
		uShift: { value: new Vector3() },
		uMetre: { value: 1 },
		uGoes: { value: new Vector3(0, 1, 0) },
		uAired: { value: new Vector3() },
		uStride: { value: 1 },
		uWay: { value: new Vector2() },
	};
	const boards = createBoards(renderer, uniforms);
	type Pair = [WebGLRenderTarget, WebGLRenderTarget];
	let made: { air: Pair; heat: Pair; fuel: Pair } | undefined;
	let last:
		{ clock: number; sight: Sight; aired: readonly number[] } | undefined;
	function rest() {
		for (const one of made ? [...made.air, ...made.heat, ...made.fuel] : [])
			one.dispose();
		made = last = undefined;
	}
	function picturesOf(width: number, height: number) {
		const { air, heat } = fireSizes(width, height);
		if (made?.heat[0].width === heat[0] && made.heat[0].height === heat[1])
			return made;
		rest();
		uniforms.uAirTexel.value.set(1 / air[0], 1 / air[1]);
		uniforms.uHeatTexel.value.set(1 / heat[0], 1 / heat[1]);
		return (made = {
			air: [kept(air), kept(air)],
			heat: [kept(heat), kept(heat)],
			fuel: [kept(heat), kept(heat)],
		});
	}

	return {
		/** To be among those of whatever shows the fire, which has `reach` before it. */
		uniforms,
		reach,
		/**
		 * Lets it burn on to `clock` seconds in a picture of that size, seen so: it stays where it is as
		 * the eye moves. `lay` draws what burns: how strongly, and one over its depth. `metre`: how large
		 * a metre is there, in heights of the picture, for a thing by itself. `manner`: macros of ./fire.ts,
		 * where it is not fire that is carried so.
		 */
		burn(
			size: { width: number; height: number },
			clock: number,
			sight: Sight,
			lay: (onto: WebGLRenderTarget) => void,
			metre = metreIn(sight),
			manner = "",
		) {
			const { air, heat, fuel } = picturesOf(size.width, size.height);
			const u = uniforms;
			const { anew, steps } = fireSteps(clock, last?.clock);
			u.uAspect.value = size.width / size.height;
			u.uMetre.value = metre;
			u.uMoment.value = clock;
			u.uGoes.value.fromArray(goesIn(sight, blows));
			const aired = airedTo(
				last?.aired,
				sight,
				last?.sight,
				clock - (last?.clock ?? clock),
			);
			u.uAired.value.fromArray(aired);
			lay(fuel[0]);
			for (const way of fuelWays) {
				u.uFuel.value = fuel[0].texture;
				u.uWay.value.fromArray(way);
				boards.draw(head + reach + manner + spreadPicture + foot, fuel[1]);
				fuel.reverse();
			}
			u.uFuel.value = fuel[0].texture;
			u.uBack.value.identity();
			u.uShift.value.set(0, 0, 0);
			if (anew) for (const one of [...air, ...heat]) boards.draw(cold, one);
			else if (last) {
				const { back, shift } = broughtBack(sight, last.sight);
				u.uBack.value.fromArray(back);
				u.uShift.value.fromArray(shift);
			}
			const drawn = !onlyPrepares(renderer);
			for (const { seconds, moment } of drawn ? steps : steps.slice(-1)) {
				u.uSince.value = seconds;
				u.uMoment.value = moment;
				for (const { kind, stride } of fireDraws) {
					const pair = kind === "heat" ? heat : air;
					u.uAir.value = air[0].texture;
					u.uHeat.value = heat[0].texture;
					u.uStride.value = stride;
					boards.draw(
						head + reach + manner + firePictures[kind] + foot,
						pair[1],
					);
					if (drawn) pair.reverse();
				}
				// The eye has moved once, however many the steps.
				u.uBack.value.identity();
				u.uShift.value.set(0, 0, 0);
			}
			u.uAir.value = air[0].texture;
			u.uHeat.value = heat[0].texture;
			if (drawn) last = { clock, sight, aired };
		},
		/**
		 * Gives its pictures back; it is lit anew when it next burns. Not while another look is only
		 * prepared: this one is still shown.
		 */
		rest() {
			if (!last || !onlyPrepares(renderer)) rest();
		},
		dispose() {
			rest();
			boards.dispose();
		},
	};
}
