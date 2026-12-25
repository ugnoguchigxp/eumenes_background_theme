/** The pictures of collars, lapels and sashes: the cloth again, with their edges drawn. */
import { steel } from "./wear-details";
import { ppm, strips } from "./wear-mesh";
import { patterned, type Woven } from "./wear-cloth";
import { type On, pen, shade, type Spot } from "./wear-paint";
import { inks } from "./wear-lines";

/** The straps of overalls: stitched along both edges. */
export function drawStraps(on: On, colour: string) {
	const { x, y, wide, long } = strips.sash;
	const own = pen(on, { x, y, left: 0, top: 0 }, wide / ppm, long / ppm);
	const ink = inks(colour, colour);
	const { thread } = ink;
	own.within(() => {
		on.fillStyle = colour;
		on.fillRect(x, y, wide, long);
		for (const [across, tint, much] of [
			[0.03, ink.line, 0.007],
			[0.97, ink.line, 0.007],
			[0.2, thread, 0.0036],
			[0.8, thread, 0.0036],
		] as const)
			own.line(
				[
					[(across * wide) / ppm, 0],
					[(across * wide) / ppm, -long / ppm],
				],
				tint,
				much,
			);
	});
}

/** How much larger a pattern is drawn than it is to look: a strip of the picture is wider and longer
 * than the collar it goes onto. */
const larger = { collar: [2, 1.2], lapel: [2.1, 1.4], sash: [1.6, 1] } as const;

export function drawStrips(
	on: On,
	woven: Woven,
	trim: string,
	ribbed: boolean,
	hooded: boolean,
	/** Of leather: press studs hold its lapels down, and a zip runs along them. */
	studded: boolean,
) {
	const { colour } = woven;
	for (const name of ["collar", "lapel", "sash"] as const) {
		const { x, y, wide, long } = strips[name];
		/** In metres of the picture: across from 0 to `width`, along from 0 down to `-height`. */
		const [width, height] = [wide / ppm, long / ppm];
		const own = pen(on, { x, y, left: 0, top: 0 }, width, height);
		const ink = inks(colour, trim);
		const at = (across: number, along: number): Spot => [
			across * width,
			-along * height,
		];
		own.within(() => {
			on.fillStyle = colour;
			on.fillRect(x, y, wide, long);
			// A knitted collar is plain, whatever goes round the body.
			if (!ribbed || name !== "collar") {
				const [across, along] = larger[name];
				on.save();
				on.translate(x, y);
				on.scale(across, along);
				const [w, h] = [width / across, height / along];
				const flat = pen(on, { x: 0, y: 0, left: 0, top: 0 }, w, h);
				patterned(flat, woven, [w, h]);
				on.restore();
			}
			// The inside of a hood, and where it rolls over.
			if (hooded && name === "collar") {
				own.area([at(0, 0), at(0.42, 0), at(0.42, 1), at(0, 1)], ink.fold);
				own.line([at(0.42, 0), at(0.42, 1)], ink.line, 0.003);
				own.line([at(0.76, 0), at(0.76, 1)], ink.line, 0.0026);
			}
			if (ribbed)
				for (let i = 1; i < 56; i++)
					own.line(
						[at(0, i / 56), at(1, i / 56)],
						shade(colour, -0.16),
						0.0024,
					);
			// The edge all round, and the fold near where it is sewn on.
			own.line([at(0.97, 0), at(0.97, 1)], ink.line, ribbed ? 0.0034 : 0.0075);
			if (name === "sash") {
				// A fold runs down from the knot, and the side away from the lamp is in the shade.
				own.fold(at(0.62, 0), at(0.4, 0.7), 0.012, ink.fold);
				own.area([at(0, 0), at(0.2, 0), at(0.1, 1), at(0, 1)], ink.fold);
				own.line([at(0.03, 0), at(0.03, 1)], ink.line, 0.0052);
			}
			// A knitted band goes round without an end.
			for (const end of ribbed && name === "collar" ? [] : [0.003, 0.997])
				own.line([at(0, end), at(1, end)], ink.line, 0.004);
			if (studded && name === "lapel") {
				own.line([at(0.86, 0.2), at(0.86, 1)], steel, 0.004);
				for (const along of [0.085, 0.215])
					own.dot(...at(0.68, along), 0.0085, steel);
			}
			if (name === "collar" && !ribbed && !hooded)
				own.line([at(0.14, 0), at(0.14, 1)], ink.line, 0.0026);
		});
	}
}
