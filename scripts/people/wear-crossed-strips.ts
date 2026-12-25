/** The pictures of a kimono's band, of the white under it, and of its sash and apron. */
import { parts } from "./wear-crossed";
import { patterned, type Woven } from "./wear-cloth";
import type { Kind } from "./wear-kind";
import { inks } from "./wear-lines";
import { ppm, strips } from "./wear-mesh";
import { type On, type Pen, pen, shade, type Spot } from "./wear-paint";

const white = "#e9e4d6";

export function crossedStrips(on: On, kind: Kind, woven: Woven, trim: string) {
	const { colour } = woven;
	const has = (d: Kind["details"][number]) => kind.details.includes(d);
	const dark = shade(colour, -0.55);
	const strip = (
		name: keyof typeof strips,
		[from, to]: [number, number],
		cloth: string,
		draw: (at: (across: number, along: number) => Spot, own: Pen) => void,
	) => {
		const { x, y, wide, long } = strips[name];
		const box = { x, y: y + from * long, left: 0, top: 0 };
		const [w, h] = [wide / ppm, ((to - from) * long) / ppm];
		const own = pen(on, box, w, h);
		own.within(() => {
			on.fillStyle = cloth;
			on.fillRect(x, box.y, wide, (to - from) * long);
			draw((across, along) => [across * w, -along * h], own);
		});
	};
	const cloth = has("darkBand") ? dark : colour;
	strip("collar", [0, 1], cloth, (at, own) => {
		if (!has("darkBand"))
			patterned(own, woven, [
				strips.collar.wide / ppm,
				strips.collar.long / ppm,
			]);
		const { line } = inks(cloth, trim);
		for (const across of [0.03, 0.97])
			own.line([at(across, 0), at(across, 1)], line, 0.0062);
		own.line([at(0, 0.003), at(1, 0.003)], line, 0.004);
	});
	strip("lapel", [0, parts.under], white, (at, own) =>
		own.line([at(0.1, 0), at(0.1, 1)], inks(white, trim).line, 0.0056),
	);
	const sash = inks(trim, trim);
	strip("sash", [0, 1], trim, (at, own) => {
		for (const across of [0.32, 0.68])
			own.line([at(across, 0), at(across, 1)], shade(trim, -0.3), 0.0026);
		for (const across of [0.03, 0.97])
			own.line([at(across, 0), at(across, 1)], sash.line, 0.0052);
	});
	if (!has("apron")) return;
	const own = shade(trim, -0.12);
	strip("lapel", [parts.apron, 1], own, (at, it) => {
		const { line, fold } = inks(own, trim);
		for (const across of [0.24, 0.52, 0.8])
			it.brush(
				[at(across, 0.02), at(across + 0.02, 0.35), at(across - 0.01, 0.8)],
				[0.003, 0.0045, 0],
				fold,
			);
		for (const across of [0.02, 0.98])
			it.line([at(across, 0), at(across, 1)], line, 0.0036);
		it.line([at(0, 0.985), at(1, 0.985)], line, 0.0036);
	});
}
