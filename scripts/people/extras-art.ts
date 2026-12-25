/** The pictures on glasses, jewellery and ties: patches of flat colour, and a few drawn things. */
import { mixed, type Point } from "./extras-mesh";
import type { Art } from "./piece";

/** Colours side by side; `at` is a point of the one so numbered. */
export function swatch(colours: string[]) {
	const art: Art = {
		key: `swatch:${colours.join()}`,
		width: colours.length * 8,
		height: 8,
		draw: (on) => {
			colours.forEach((colour, i) => {
				on.fillStyle = colour;
				on.fillRect(i * 8, 0, 8, 8);
			});
		},
	};
	const at = (i: number): Point => [(i + 0.5) / colours.length, 0.5];
	return { art, at };
}

/** A watch: its face on the left, then the case and the strap in plain colour. */
export const DIAL = { u: 0.25, v: 0.5, ru: 0.23, rv: 0.46 };
export const CASE: Point = [0.625, 0.5];
export const STRAP: Point = [0.875, 0.5];
export function watchArt(dial: string, rim: string, strap: string): Art {
	return {
		key: `watch:${dial}:${rim}:${strap}`,
		width: 256,
		height: 128,
		draw: (on) => {
			const dark = mixed(dial, "#e9e5da", dial < "#888888" ? 0.85 : 0);
			const hand = dial < "#888888" ? dark : "#2c2826";
			on.fillStyle = rim;
			on.fillRect(0, 0, 192, 128);
			on.fillStyle = strap;
			on.fillRect(192, 0, 64, 128);
			on.fillStyle = dial;
			on.beginPath();
			on.arc(64, 64, 45, 0, Math.PI * 2);
			on.fill();
			on.strokeStyle = hand;
			on.lineWidth = 6;
			on.lineCap = "round";
			on.beginPath();
			on.moveTo(64, 34);
			on.lineTo(64, 64);
			on.lineTo(86, 72);
			on.stroke();
		},
	};
}

/** A dark glass with the sky in it. */
export function shadeArt(tint: string, frame: string): Art {
	return {
		key: `shade:${tint}:${frame}`,
		width: 128,
		height: 64,
		draw: (on) => {
			on.fillStyle = tint;
			on.fillRect(0, 0, 64, 64);
			on.strokeStyle = mixed(tint, "#dfe6ee", 0.4);
			on.lineCap = "round";
			for (const [wide, x] of [
				[7, 20],
				[3, 32],
			] as const) {
				on.lineWidth = wide;
				on.beginPath();
				on.moveTo(x + 8, 12);
				on.lineTo(x - 6, 36);
				on.stroke();
			}
			on.fillStyle = frame;
			on.fillRect(64, 0, 64, 64);
		},
	};
}

/** A clear eyeglass lens with a faint cool tint and two soft diagonal specular streaks. */
export function lensArt(): Art {
	return {
		key: "lens:clear",
		width: 64,
		height: 64,
		draw: (on) => {
			on.clearRect(0, 0, 64, 64);
			on.fillStyle = "rgba(225, 238, 250, 0.14)";
			on.fillRect(0, 0, 64, 64);
			on.lineCap = "round";
			on.strokeStyle = "rgba(255, 255, 255, 0.44)";
			on.lineWidth = 6;
			on.beginPath();
			on.moveTo(24, 10);
			on.lineTo(10, 38);
			on.stroke();
			on.strokeStyle = "rgba(255, 255, 255, 0.24)";
			on.lineWidth = 3;
			on.beginPath();
			on.moveTo(35, 14);
			on.lineTo(24, 34);
			on.stroke();
		},
	};
}

/** Cloth: plain, or with slanting stripes, or with bands and a fringe at the ends. */
export function clothArt(
	colour: string,
	second: string,
	pattern: "plain" | "stripes" | "bands",
): Art {
	return {
		key: `neck:${pattern}:${colour}:${second}`,
		width: 64,
		height: 256,
		draw: (on) => {
			on.fillStyle = colour;
			on.fillRect(0, 0, 64, 256);
			on.strokeStyle = second;
			if (pattern === "stripes") {
				on.lineWidth = 7;
				for (let y = -64; y < 300; y += 30) {
					on.beginPath();
					on.moveTo(-8, y + 48);
					on.lineTo(72, y - 8);
					on.stroke();
				}
			}
			if (pattern === "bands") {
				// Folds in the roll round the neck.
				on.strokeStyle = mixed(colour, "#1c1210", 0.45);
				on.lineWidth = 2;
				for (const [x, y, to, end] of [
					[1, 34, 14, 92],
					[16, 70, 5, 128],
					[2, 118, 13, 152],
				] as const) {
					on.beginPath();
					on.moveTo(x, y);
					on.lineTo(to, end);
					on.stroke();
				}
				on.fillStyle = second;
				for (const y of [206, 220]) on.fillRect(0, y, 64, 6);
				on.strokeStyle = mixed(colour, "#1c1210", 0.55);
				on.lineWidth = 3;
				for (let x = 5; x < 64; x += 9) {
					on.beginPath();
					on.moveTo(x, 236);
					on.lineTo(x, 256);
					on.stroke();
				}
			}
		},
	};
}
