/**
 * The colours of skin and eyes, worked out for every dot from where it lies on the standing body
 * (`rest`, in millimetres; x grows to either side), flat as on a drawn cel. No picture is loaded.
 */
import * as THREE from "three";
import type { Person } from "./asked";
import {
	beards,
	type Brow,
	brows,
	hairs,
	irises,
	skins,
	tattoos,
	tights,
	undyed,
} from "./choices";
import { grownFrom } from "./hair";
import { fullBeards } from "./hair-beard";
import { asVector, withinGlsl } from "./hairline";
import type { Model } from "./model";
import { beaming, curves } from "./eye-drawn";
import { mouthInk, noseInk, noseLight, noseLines } from "./face-marks";
import { celled } from "./toon";

const skinHead = /* glsl */ `
varying vec3 vRest; varying vec3 vZone; varying vec3 vMade;
uniform vec4 rim[16]; uniform vec4 nose; uniform vec4 noseInk[${noseLines * 2}]; uniform vec4 lipped; uniform vec3 mouth; uniform vec3 throatTone, skinTone, deepTone, hairTone, beardTone, browTone, lipTone, shadowTone;
uniform vec4 brow[9]; uniform vec4 beardA; uniform vec4 beardB;
uniform vec4 face; uniform vec4 makeup; uniform vec4 eyeAt; uniform vec4 more; uniform vec4 line; uniform vec2 smile; uniform float shut; uniform float strong; uniform vec4 inked; uniform vec4 cheek; uniform vec4 tights;
float die(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float mist(vec3 p) {
	vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return mix(
		mix(mix(die(i), die(i + vec3(1, 0, 0)), f.x), mix(die(i + vec3(0, 1, 0)), die(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(die(i + vec3(0, 0, 1)), die(i + vec3(1, 0, 1)), f.x), mix(die(i + vec3(0, 1, 1)), die(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float blot(vec2 p, vec2 at, vec2 size) { p = (p - at) / size; return exp(-dot(p, p)); }
/** Within a line's half width: 1, with an edge as soft as a dot of the screen, which is fine wide. */
float fine = 1.;
float ink(float far, float half_) { float w = fine; return 1. - smoothstep(half_ - w * .6, half_ + w * .6, far); }
/** x: how far from a curve through three points; y: how far along it, 0 to 1. */
vec2 curve(vec2 p, vec2 a, vec2 b, vec2 c) {
	float best = 1e3, at = 0.; vec2 q = a;
	for (int i = 1; i <= 8; i++) {
		float t = float(i) / 8.; vec2 r = mix(mix(a, b, t), mix(b, c, t), t), u = r - q, v = p - q;
		float s = clamp(dot(v, u) / dot(u, u), 0., 1.), d = length(v - u * s);
		if (d < best) { best = d; at = (float(i) - 1. + s) / 8.; }
		q = r;
	}
	return vec2(best, at);
}
/** A drawn line that begins and ends in nothing. Finer than a dot of the screen it is fainter, not broader. */
float stroke(vec2 p, vec2 a, vec2 b, vec2 c, float half_) {
	vec2 d = curve(p, a, b, c); return ink(d.x, half_ * sqrt(max(0., 4. * d.y * (1. - d.y)))) * min(1., half_ / (.6 * fine));
}
${withinGlsl}
/** On an arm held out: millimetres from the shoulder, up from its middle, and before it. */
vec3 armed(vec3 p) {
	vec2 q = vec2(abs(p.x), p.y) - vec2(176., 1371.); float s = dot(q, vec2(.709, -.705));
	return vec3(s, dot(q, vec2(.705, .709)), p.z + 13. + .055 * min(s, 257.) - .25 * max(0., s - 257.));
}
/** Bands of waves, teeth and rings round an arm. */
float tattooed(vec3 a, vec2 range) {
	if (range.y <= range.x) return 0.;
	float s = a.x - range.x, long_ = range.y - range.x, t = atan(a.z, a.y) * 42.;
	float n = max(1., floor(long_ / 44. + .5)), tall = long_ / n, k = floor(s / tall), v = fract(s / tall), kind = mod(k, 3.);
	float wave = ink(abs(sin(t * .119 + 1.5 * sin(v * 6.283))) - .34, .02);
	float teeth = ink(abs(fract(t / 22.) - .5) * 2. - v * .85, .02);
	vec2 cell = vec2((fract(t / 44.) - .5) * 44., (v - .5) * tall); float r = length(cell);
	float rings = max(ink(abs(r - 15.) - 3.2, .2), max(ink(r - 6., .2), ink(23. - abs(cell.x) - .3 * abs(cell.y) - r * .05, .2)));
	float all_ = kind < .5 ? wave : kind < 1.5 ? teeth : rings;
	float edge = min(v, 1. - v) * tall;
	all_ = edge < 3.2 ? 1. : edge < 5. ? 0. : all_;
	return all_ * step(0., s) * step(s, long_);
}
vec3 painted(vec3 p) {
	fine = clamp(.7 * length(vec2(length(dFdx(p)), length(dFdy(p)))), .02, 3.);
	float ax = abs(p.x), front = smoothstep(60., 95., p.z), old = face.x;
	vec2 q = vec2(ax, p.y);
	vec3 c = skinTone, dark = deepTone;
	// The cheeks: below the outer half of the eyes, wherever this face has them.
	float flush = front * 1.1 * blot(vec2(abs(vMade.x), vMade.y), cheek.xy, cheek.zw) + .4 * vZone.y;
	c = mix(c, dark, clamp(flush, 0., 1.) * (.26 + .42 * face.w));
	// Under the brow and beside the nose the face lies back a little.
	c = mix(c, dark, .16 * front * blot(q, vec2(19., 1606.), vec2(7., 9.)));
	c = mix(c, dark, front * (.03 + .31 * old) * blot(q, vec2(30., 1592.), vec2(13., 4.)));
	vec2 cell = q * .40 + 2.3 * vec2(mist(p * .3), mist(p * .3 + 5.)), id = floor(cell); float luck = die(vec3(id, 2.));
	float speck = ink(length(fract(cell) - .3 - .4 * vec2(die(vec3(id, 3.)), die(vec3(id, 4.)))), .15 + .10 * luck) * step(.5, die(vec3(id, 6.)));
	c = mix(c, c * vec3(.74, .58, .48), speck * face.y * .8 * front * step(.30, blot(q, vec2(26., 1575.), vec2(33., 15.))));
	// What years draw: from afar still as wide as can be seen.
	#define aged(w) max(w, .55 * fine * step(.12, w))
	vec3 mark = c * vec3(.66, .50, .47);
	float lines = stroke(q, vec2(21.5, 1566.), vec2(30., 1557.), vec2(33., 1539.), aged(.3 + 1.05 * old + .5 * face.z)) * max(smoothstep(.2, .45, old), face.z);
	lines = max(lines, stroke(q, vec2(33., 1527.), vec2(35., 1518.), vec2(33.5, 1508.), aged(.55 * old)) * smoothstep(.5, .7, old));
	lines = max(lines, stroke(q, vec2(-1., 1645.), vec2(20., 1647.), vec2(38., 1642.), aged(.85 * old)) * smoothstep(.40, .60, old));
	lines = max(lines, stroke(q, vec2(-1., 1637.), vec2(16., 1639.), vec2(31., 1635.), aged(.75 * old)) * smoothstep(.52, .75, old));
	lines = max(lines, stroke(q, vec2(5.5, 1624.), vec2(6.5, 1618.), vec2(5.5, 1613.), aged(.5 * old)) * smoothstep(.45, .7, old));
	lines = max(lines, stroke(q, vec2(50., 1605.), vec2(55., 1607.), vec2(60., 1611.), aged(.8 * old)) * smoothstep(.30, .50, old));
	lines = max(lines, stroke(q, vec2(50.5, 1601.), vec2(55.5, 1599.5), vec2(60., 1598.), aged(.8 * old)) * smoothstep(.36, .56, old));
	lines = max(lines, stroke(q, vec2(17., 1595.), vec2(27., 1587.), vec2(41., 1589.5), aged(.22 + .75 * old)) * smoothstep(.24, .5, old));
	c = mix(c, mark, lines * front * .8);
	float throat = step(p.y, 1480.) * step(1395., p.y) * smoothstep(20., 60., p.z);
	c = mix(c, mark, throat * smoothstep(.5, .8, old) * .7 * max(stroke(p.xy, vec2(-34., 1449.), vec2(0., 1441.), vec2(34., 1449.), .8), stroke(p.xy, vec2(-28., 1431.), vec2(2., 1423.), vec2(30., 1431.), .7)));
	// The nose: the shade on its flank away from the lamp and under its tip, as this kind of nose throws it.
	float up_ = (p.y - 1561.) / mix(10., 44., nose.x);
	float flank = front * step(.12, nose.x) * smoothstep(-.35, .35, p.x - 3. - 1.5 * up_) * smoothstep(.35, -.35, p.x - mix(12.5 + 3. * nose.y, 4., clamp(up_, 0., 1.))) * smoothstep(-.02, .02, up_) * step(up_, 1.);
	float deep_ = clamp((p.y - 1558. + 9. * nose.z) / (9. * nose.z + .01), 0., 1.);
	float tip_ = front * smoothstep(.35, -.35, abs(p.x - 1.) - (10. + 4. * nose.y) * deep_) * smoothstep(0., .06, deep_) * step(p.y, 1558.) * step(.05, nose.z);
	c = mix(c, c * mix(vec3(1.), throatTone, .42), max(flank, tip_));
	// Its wings and the holes under it.
	// From afar they are left out, and the shade under the tip stands for them all.
	float close_ = 1. - smoothstep(.30, .55, fine);
	float holes = front * min(1., nose.w * 2.);
	c = mix(c, dark * .38, close_ * holes * .85 * ink(length((q - vec2(7.6, 1558.2 + .10 * ax)) / vec2(3.8, 1.7) / max(.2, nose.w)), .8));
	c = mix(c, dark * .22, (1. - close_) * holes * .95 * ink(length((q - vec2(5.8, 1558.2)) / vec2(3.5, 2.) / max(.5, nose.w)) * 1.8, 1.8));
	c = mix(c, mark, (1. - close_) * front * .7 * smoothstep(1., .7, length((q - vec2(0., 1556.4)) / vec2(9., 2.6))));
	// The strokes this kind of nose is drawn with.
	for (int i = 0; i < ${noseLines}; i++) {
		vec4 a = noseInk[i * 2], b = noseInk[i * 2 + 1];
		if (b.z > 0. && front > 0.) c = mix(c, mark * .55, front * .9 * mix(1., close_, b.w) * stroke(vec2(p.x, p.y - 1558.), a.xy, a.zw, b.xy, max(b.z, .95 * fine)));
	}
	// The eye: the fold, what is put on the lid, and the lashes' line, heavier outward.
	vec3 o = vec3(ax, p.yz) - eyeAt.xyz;
	float lid = step(2., o.z) * step(length(o.xy), 30.), gap = mix(30., max(length(o) - eyeAt.w, 0.), lid);
	float up = smoothstep(-1., 1., o.y - .10 * o.x + .6), outer = smoothstep(-8., 14., o.x);
	c = mix(c, shadowTone * (.55 + .6 * skinTone), makeup.x * .6 * up * (1. - smoothstep(3.6, 6.4, gap)));
	// The lashes are one line along the lid's edge as this face has it, out into a point beyond its corner.
	float lash = 0.;
	if (lid > .5) {
		int first = p.x > 0. ? 0 : 8; float best_ = 30.;
		for (int i = 0; i < 7; i++) {
			vec4 a = rim[first + i], b = rim[first + i + 1]; vec2 u = b.xy - a.xy, v = vMade.xy - a.xy;
			float t = clamp(dot(v, u) / max(dot(u, u), .001), 0., 1.);
			best_ = min(best_, length(v - u * t) - max(mix(a.z, b.z, t), (.55 + .45 * step(float(i) + t, 6.)) * fine));
		}
		lash = ink(best_, 0.);
		// The fold goes along with them, a little higher.
		c = mix(c, mark * .5, makeup.w * max(0., 1. - shut) * ink(abs(best_ - 2.6), max(.42, .5 * fine)) * smoothstep(1., 3., o.y + .1 * o.x) * smoothstep(-10., -6., o.x) * smoothstep(13., 9., o.x));
	}
	float under = ink(gap, max(.26 + .2 * makeup.y, .4 * fine)) * (1. - up) * smoothstep(3., 6., o.x) * smoothstep(17., 14., o.x);
	// Lips: one colour, the line between them, a touch of shade below.
	float lip = ink(-vZone.x - lipped.y, 0.);
	vec3 lips = mix(mix(skinTone, dark, .55), mix(lipTone, lipTone * skinTone * 1.6, .45), .12 + .75 * makeup.z);
	// On dark skin lips are the lighter part.
	lips = mix(lips, skinTone * vec3(1.75, 1.3, 1.3) + .012, .55 * smoothstep(.26, .10, skinTone.r));
	c = mix(c, mark * .72, min(1., lipped.z) * front * step(vZone.x, 9.) * stroke(q, vec2(0., 1518.6), vec2(3.5, 1518.8), vec2(5. + 2. * lipped.z, 1520.6), max(.6, .8 * fine)));
	c = mix(c, lips * (p.y > 1533.4 ? .80 : 1.), lip * .62 * clamp(max(makeup.z, 0.) + mouth.z, .0, 1.3));
	// The line rises with a smile; laughing it opens on a row of teeth.
	float part = p.y - 1533.4 - (.0050 * smile.x - .0018 + mouth.y) * ax * ax - lipped.x * (exp(-pow((ax - 7.) / 5., 2.)) - .4 * exp(-ax * ax / 14.)), ends = max(0., 1. - pow(ax / mouth.x, 2.)), wide_ = max(.95, 2.1 * fine);
	float gape = smile.y * 14.5 * pow(max(0., 1. - pow(ax / mouth.x, 2.)), .7), open_ = step(.05, smile.y);
	// Shut, the mouth is its line alone, not the slit that the smile draws out at the corners.
	vec3 teeth = vec3(.90, .87, .82);
	c = mix(c, mix(dark * vec3(.20, .12, .12), teeth, open_ * step(part, 0.)), step(.5, vZone.z) * step(ax, mix(16., mouth.x, open_)));
	c = mix(c, teeth, open_ * step(part, 0.) * step(-gape, part));
	// Wide open there is a dark below the teeth, and the tongue in it.
	float inside = open_ * step(part, -.56 * gape - 1.5) * step(-gape, part) * step(.55, smile.y);
	c = mix(c, mix(dark * vec3(.20, .08, .08), vec3(.50, .17, .15), step(length(vec2(ax * .55, part + gape + 1.)), 6.)), inside);
	c = mix(c, dark * vec3(.14, .08, .08), front * max(step(ax, mouth.x) * ink(mix(abs(part), part > 0. ? part : 30., open_), wide_ * sqrt(ends)), open_ * step(ax, mouth.x) * ink(abs(part + gape), .8 * wide_)));
	// A stroke where it ends, up or down.
	float end_ = 1533.4 + (.0050 * smile.x - .0018 + mouth.y) * mouth.x * mouth.x;
	c = mix(c, mark * .6, abs(lipped.w) * (1. - open_) * front * stroke(q, vec2(mouth.x - 1.5, end_ - 1.5 * lipped.w), vec2(mouth.x + 2.5, end_ + .5 * lipped.w), vec2(mouth.x + 3.5, end_ + 5. * lipped.w), max(.7, .8 * fine)));
	// From afar its ends are marked, as a pen that stops leaves a dot.
	c = mix(c, dark * vec3(.14, .08, .08), (1. - close_) * front * step(smile.y, .05) * ink(length(vec2(ax - mouth.x + 1., part - .4)), 1.7));
	// Hair cut to the skin, with an edge.
	float scalp = smoothstep(-1.2, 1.2, within(p, line) + 1.6 * (mist(p * .8) - .5)) * step(vZone.y, .5);
	c = mix(c, hairTone, scalp * more.x);
	// Beard: each of its places by itself, with clean edges.
	float clear_ = step(vZone.x, -.12);
	// A moustache falls away to its tips; what is on the chin is round and narrows to the lip.
	float over = smoothstep(-.6, .6, 1553.5 - .0125 * ax * ax - p.y) * smoothstep(-.6, .6, p.y - 1536. - .016 * max(0., ax - 14.) * max(0., ax - 14.)) * smoothstep(33., 32., ax);
	float soul = smoothstep(-.6, .6, 6.5 - .3 * max(0., 1524. - p.y) - ax) * step(1507., p.y) * step(p.y, 1526.);
	float chin = (1. - smoothstep(.96, 1., length((q - vec2(0., 1490.)) / vec2(25., 23.)))) * smoothstep(119., 121., p.z);
	float beside = smoothstep(-.6, .6, 3.6 - abs(ax - 31. + .012 * (p.y - 1516.) * (p.y - 1516.))) * step(1494., p.y) * step(p.y, 1541.);
	float along = 1514. + .0105 * max(0., ax - 24.) * max(0., ax - 24.) + .42 * max(0., ax - 50.);
	float below = smoothstep(-1., 1., p.y - along + mix(36., 10., smoothstep(12., 48., ax)));
	float jaw = smoothstep(1., -1., p.y - along) * step(22., ax) * below * smoothstep(39., 41., p.z) * step(p.y, 1597.);
	float cheek = smoothstep(1., -1., p.y - 1534. - .062 * max(0., ax - 47.) * max(0., ax - 47.) - .55 * max(0., 40. - ax) - 3. * abs(fract(ax * .16) * 2. - 1.)) * step(26., ax) * smoothstep(46., 48., p.z) * below;
	float round_ = step(ax, 38.) * step(1498., p.y) * step(p.y, 1541.);
	float under_ = below * step(p.y, 1500.) * smoothstep(44., 46., p.z);
	// Whose beard goes all round has it on the whole of the chin, up to a bow below the lip.
	float broad = step(ax, 38.) * step(p.y, 1507. + .012 * ax * ax) * step(1470., p.y) * smoothstep(99., 101., p.z);
	float beard = max(max(max(over * beardA.x, max(soul * beardA.y, broad * min(beardA.x, min(beardA.z, beardA.w)))), max(chin * beardA.z, beside * min(beardA.x, beardA.z))), max(max(jaw * beardA.w, max(cheek, round_) * beardB.x), under_ * beardA.w));
	// The moustache hangs over the lip's edge; everything else keeps off it.
	// Of a full one no skin shows round the mouth but the lower lip's middle.
	// From the moustache its edge falls onto the cheek, and rises again before the ear.
	float falls = 1546. - 15. * smoothstep(25., 45., ax) + .075 * max(0., ax - 52.) * max(0., ax - 52.);
	float hugs = step(.5, min(beardA.x, min(beardA.z, beardA.w))) * step(1505., p.y) * smoothstep(.6, -.6, p.y - falls) * step(1., step(p.y, 1516.5) + step(mix(13.5, mouth.x + 1.5, step(.05, smile.y)), ax + .35 * max(0., 1531. - p.y))) * (1. - beardB.z);
	beard = max(beard, hugs);
	beard = smoothstep(.25, .35, beard) * max(max(clear_, hugs), step(.5, over * beardA.x) * step(1536.5, p.y)) * step(vZone.y, .5) * step(ax, 76.) * smoothstep(54., 60., p.z);
	// Shaven or a few days old it is a tint of the skin that fades away upward and to the ears.
	float faded = smoothstep(0., 14., 1545. + .050 * max(0., ax - 47.) * max(0., ax - 47.) - p.y) * smoothstep(52., 82., p.z) * smoothstep(74., 58., ax);
	// A few days' growth is seen as dots from near by, and as a tint from afar.
	vec2 pores = vec2(p.x + .7 * p.z * sign(p.x), p.y) / 1.5, pore = floor(pores);
	vec2 stands = .3 + .4 * fract(sin(vec2(dot(pore, vec2(12.99, 78.23)), dot(pore, vec2(39.35, 11.14)))) * 43758.5);
	float dots = mix(.55 + 2.4 * smoothstep(.27, .15, length(fract(pores) - stands)), 1.45, smoothstep(.2, .5, fine));
	// They stand on the chin and the lip, not in a band from ear to ear.
	faded *= mix(1., dots * smoothstep(48., 26., ax) * max(over, smoothstep(1521., 1503., p.y - .008 * ax * ax)), beardB.w);
	c = mix(c, mix(beardTone, c * mix(vec3(.80, .72, .72), beardTone, .25), beardB.z), beard * mix(beardB.y, faded, beardB.z) * mix(1., beardB.y, beardB.z));
	// The brow: one shape.
	float best = 30.;
	for (int i = 0; i < 8; i++) {
			vec4 a = brow[i], b = brow[i + 1]; vec2 u = b.xy - a.xy, v = q - a.xy;
			float t = clamp(dot(v, u) / dot(u, u), 0., 1.), d = length(v - u * t) - mix(a.z, b.z, t);
			best = min(best, d);
	}
	c = mix(c, browTone, front * ink(best, .2 + .6 * fine) * more.w);
	c = mix(c, c * vec3(.42, .30, .28), under);
	c = mix(c, vec3(.040, .022, .020), lash);
	// The jaw's edge: a line that a shape so rounded does not give by itself, and its shade on the throat.
	float edge = p.y - 1491. - .0145 * max(0., ax - 20.) * max(0., ax - 20.), seen = more.y * smoothstep(30., 44., p.z) * step(vZone.y, .5) * smoothstep(56., 46., ax);
	float heavy = max(mix(1.25, .3, smoothstep(8., 52., ax)), 2. * fine) * smoothstep(58., 36., ax), throat_ = more.y * smoothstep(36., 37.5, p.z) * step(vZone.y, .5) * step(ax - .42 * edge, 68.) * step(edge, 0.) * smoothstep(-.7, .7, p.y - 1455. - .0075 * ax * ax);
	// Under the jaw the skin lies almost level: there the line is as wide as it is seen, not as it is high.
	float level = edge * max(1., fine / max(fwidth(edge), 1e-4));
	c = mix(c, c * throatTone * mix(vec3(1.), throatTone, .3), throat_);
	shadeMuch *= 1. - throat_;
	// What a head throws on its own cheeks and throat has ragged edges: they are shaded by their form alone.
	castOn = p.y > 1594. || p.y < 1400. || ax > 95.;
	c = mix(c, mix(dark * vec3(.20, .12, .11), vec3(.030, .016, .012), .8), seen * smoothstep(.3, -.3, level - max(.7, 6.5 * fine - .5)) * smoothstep(-heavy - .4, -heavy + .4, level));
	// The body: collarbones and knees, and what the strong show of their muscles.
	vec3 limb = armed(p); vec3 seam = c * vec3(.50, .34, .30);
	float before = smoothstep(0., 24., p.z);
	float drawn_ = .8 * before * max(stroke(q, vec2(16., 1396.), vec2(62., 1404.), vec2(118., 1420.), 1.3), 0.);
	drawn_ = max(drawn_, .8 * step(p.y, 520.) * before * max(stroke(q, vec2(116., 452.), vec2(134., 438.), vec2(153., 452.), 1.4), stroke(q, vec2(117., 490.), vec2(113., 474.), vec2(116., 458.), 1.)));
	float arm_ = step(40., limb.x) * step(limb.x, 480.) * step(150., ax) * step(900., p.y) * smoothstep(-6., 10., limb.z);
	// Two lines that run down the throat to between the collarbones.
	drawn_ = max(drawn_, .7 * smoothstep(20., 40., p.z) * stroke(q, vec2(43., 1462.), vec2(31., 1428.), vec2(9., 1398.), 1.2));
	// The strong: shade under the shoulder's cap, round the upper arm, down the forearm and beside the calf.
	float power = max(max(stroke(limb.xy, vec2(50., 62.), vec2(98., 44.), vec2(124., -2.), 7.), stroke(limb.xy, vec2(126., -2.), vec2(104., -30.), vec2(70., -56.), 6.)), max(stroke(limb.xy, vec2(134., 20.), vec2(190., 36.), vec2(244., 10.), 5.), stroke(limb.xy, vec2(150., -54.), vec2(222., -48.), vec2(250., 2.), 9.)));
	power = max(power, max(stroke(limb.xy, vec2(258., 40.), vec2(306., 30.), vec2(398., -2.), 6.), stroke(limb.xy, vec2(268., -34.), vec2(330., -30.), vec2(420., -26.), 7.))) * arm_;
	power = max(power, before * step(p.y, 760.) * max(stroke(q, vec2(104., 585.), vec2(98., 530.), vec2(116., 500.), 6.), stroke(q, vec2(166., 600.), vec2(174., 545.), vec2(155., 502.), 6.)));
	power = max(power, smoothstep(-20., 0., p.z) * step(p.y, 440.) * max(stroke(q, vec2(124., 420.), vec2(118., 330.), vec2(146., 215.), 7.), stroke(q, vec2(186., 398.), vec2(196., 320.), vec2(178., 225.), 6.)));
	power = max(power, before * step(1000., p.y) * step(ax, 150.) * max(stroke(q, vec2(6., 1240.), vec2(60., 1222.), vec2(118., 1262.), 4.0), stroke(p.xy, vec2(0., 1330.), vec2(1.5, 1280.), vec2(0., 1236.), 1.8)));
	vec2 inked_ = p.x > 0. ? inked.xy : inked.zw;
	// Not over a tattoo: neither could be read.
	power *= 1. - arm_ * step(inked_.x, limb.x) * step(limb.x, inked_.y);
	c = mix(c, c * vec3(.54, .38, .33), step(p.y, 1440.) * power * strong);
	c = mix(c, seam, step(p.y, 1470.) * drawn_ * .64);
	float mark_ = step(limb.x, 480.) * step(150., ax) * step(900., p.y) * tattooed(limb, inked_);
	c = mix(c, c * .22 + vec3(.012, .018, .022), mark_ * .95);
	c = mix(c, tights.rgb, tights.a * step(p.y, 900.) * step(ax, 330.));
	// What is worn next to the skin.
	vec3 m = p * .001;
	float worn = step(m.y, 1.385 - .8 * max(0., .10 - abs(m.x))) * step(.80, m.y) * step(abs(m.x), .13);
	return mix(c, vec3(.20, .19, .19), worn);
}
`;

/**
 * Both eyes look a little to the nose: the lashes cover the white at the outer corner, and in its middle an
 * iris would seem to look past whoever stands before it.
 */
const looking = (at: string) => `vGaze = gaze; vGaze.x += .17 * sign(${at}.x);`;
const eyeHead = /* glsl */ `
uniform vec3 iris, pale; uniform float wide; varying vec3 vGaze;
/** The place is counted in the iris's own radii. */
vec3 eyed(vec2 at) {
	vec2 r = at / wide, g = r / vec2(.95, 1.28); float q = length(g), w = max(fwidth(q), .01);
	/** Seen from afar an eye is a dark spot with its light: what is smaller in it goes. */
	float far = smoothstep(.12, .45, w);
	vec3 white = mix(pale, pale * vec3(.64, .57, .59), smoothstep(.55, .75, at.y));
	// In three tones: the lid's shade above, the iris's own, and the light that falls through it below.
	float high = g.y + .16 * g.x * g.x;
	vec3 c = mix(iris * .95 + .004, iris * .12, smoothstep(.02 - w, .02 + w, high));
	c = mix(c, min(iris * 2.1 + .03, vec3(1.)), smoothstep(-.36 + w, -.36 - w, g.y - .30 * g.x * g.x));
	c = mix(c, iris * .09, smoothstep(.82 - w, .82 + w, q));
	c = mix(vec3(.010, .007, .007), c, smoothstep(.40 - w, .40 + w, length((r - vec2(0., .04)) * vec2(1., .84))));
	c = mix(c, iris * .16, far * .85);
	c = mix(c, white, smoothstep(1. - w * .7, 1. + w, q));
	c = mix(c, vec3(1.), (1. - .45 * far) * (1. - smoothstep(.24 - w * .8, .24 + w * .8, length((r - vec2(-.28, .40)) * vec2(1., 1.4)))));
	c = mix(c, mix(c, vec3(1.), .8), (1. - far) * (1. - smoothstep(.11 - w, .11 + w, length(r - vec2(.32, -.52)))));
	return c;
}
`;

/** Nine points along a brow: where, and half its height. */
function browLine(kind: Brow, { look, drawn, age, sex }: Person) {
	const grey = Math.min(1, Math.max(0, (age - 55) / 15));
	const [[x0, y0], [x1, y1], [x2, y2]] = kind.line;
	const turn = Math.tan((look.browTilt * Math.PI) / 180);
	// The bigger eye lifts the brow's outer end with it: the inner end has to come along.
	const flat = 1 - 0.35 * drawn;
	const man = Math.max(0, sex);
	const raised = (x: number) =>
		(7 - 2 * man) * drawn * Math.max(0, 1 - (x - x0) / 34);
	return Array.from({ length: 9 }, (_, i) => {
		const s = i / 8;
		const x = x0 + (x2 - x0) * s;
		const t = x < x1 ? (x1 - x) / (x1 - x0) : (x - x1) / (x2 - x1);
		const y = x < x1 ? y1 + (y0 - y1) * t ** 1.7 : y1 + (y2 - y1) * t ** 1.8;
		const [a, b, c, d] = kind.thick;
		const half =
			s < 0.35
				? a + ((b - a) * s) / 0.35
				: s < 0.68
					? b + ((c - b) * (s - 0.35)) / 0.33
					: c + ((d - c) * (s - 0.68)) / 0.32;
		return new THREE.Vector4(
			// Drawn, they keep further apart.
			x + look.browApart + 5 * drawn * (1 - s),
			y1 +
				(y - y1) * flat +
				raised(x) -
				(0.5 + 3.5 * Math.max(0, -sex) + 2.6 * man + 2.5 * man * grey) * drawn +
				look.browUp +
				(x - x0) * turn,
			half *
				(0.42 + (sex > 0 ? 0.32 : -0.06) * sex - 0.11 * grey * (1 - man)) *
				Math.exp(look.browThick * 0.6),
			0,
		);
	});
}

export function skinOf(tone: number, warmth: number) {
	const at = Math.min(0.9999, Math.max(0, tone)) * (skins.length - 1);
	const from = new THREE.Color(skins[Math.floor(at)]!);
	from.lerp(new THREE.Color(skins[Math.floor(at) + 1]!), at % 1);
	return from.multiply(
		new THREE.Color(
			1 + warmth * 0.035,
			1 - Math.abs(warmth) * 0.01,
			1 - warmth * 0.075,
		),
	);
}
const light = (c: THREE.Color) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

/** The edge of each upper lid from the nose outward, seven corners of it. */
function lidsOf({ lids, gaze, at, head }: Model) {
	return lids.map((row) => {
		const g = Math.sign(at[row[0]! * 3]!);
		const ball = Array.from({ length: head }, (_, v) => v).filter(
			(v) => gaze[v * 3 + 2] && at[v * 3]! * g > 0,
		);
		const middle = [0, 1, 2].map(
			(k) => ball.reduce((sum, v) => sum + at[v * 3 + k]!, 0) / ball.length,
		);
		const spots = [...row].map((v) => ({
			v,
			x: at[v * 3]! * g,
			far: Math.hypot(...middle.map((m, k) => at[v * 3 + k]! - m)),
		}));
		// What the model names a lid has corners of the next row as well: they stand further off the ball.
		const edge = spots
			.filter(
				(a) =>
					!spots.some(
						(b) => Math.abs(a.x - b.x) < 0.0013 && b.far < a.far - 0.00035,
					),
			)
			.sort((a, b) => a.x - b.x);
		return Array.from(
			{ length: 7 },
			(_, i) => edge[Math.round((i / 6) * (edge.length - 1))]!.v,
		);
	});
}
/** How heavy the lashes' line is along the lid, as half a width in millimetres: a man's, and a woman's more. */
const lashes = [
	[0.9, 1.65, 2.4, 3, 3.3, 3.2, 2],
	[0.4, 0.8, 1.2, 1.7, 2.2, 2.4, 1.8],
] as const;
/** The bow of an eye shut with laughing, in half widths of the eye: how high, and half its height. */
const laughs = [
	[-0.1, 0.12, 0.27, 0.34, 0.28, 0.13, -0.06],
	[0.07, 0.13, 0.18, 0.2, 0.18, 0.13, 0.065],
] as const;

export function paints(model: Model) {
	const rims = lidsOf(model);
	/** Lays the lashes' line on the lids of a face. */
	const lashLine = (
		rim: THREE.Vector4[],
		person: Person,
		at: Float32Array,
		shut: number,
	) => {
		const { look, age } = person;
		// Of the old they are thin again.
		const much =
			(look.lash + 0.5 * look.liner) *
			Math.min(1, Math.max(0.45, (84 - age) / 30));
		const closed = Math.min(1, shut);
		const glad = beaming(person);
		const tilt = curves[person.kinds.eyes]?.tilt ?? 0.07;
		for (const [side, row] of rims.entries()) {
			const spots = row.map((v) => [at[v * 3]! * 1000, at[v * 3 + 1]! * 1000]);
			const g = side ? -1 : 1;
			// Laughing shuts them into two bows that stand up in the middle.
			const span = Math.abs(spots[6]![0]! - spots[0]![0]!) / 2;
			const floor = (spots[0]![1]! + spots[6]![1]!) / 2;
			spots.forEach((spot, i) => {
				const x = spot[0]!;
				const y = spot[1]! + (floor + laughs[0][i]! * span - spot[1]!) * glad;
				const open = lashes[0][i]! + lashes[1][i]! * much;
				const shut = 0.9 + (laughs[1][i]! * span - 0.9) * glad;
				const half = open + (shut - open) * closed * (0.8 + 0.2 * glad);
				// It grows upward from the edge, not into the eye.
				rim[side * 8 + i]!.set(x, y + half * 0.5, half, 0);
			});
			const [x, y] = spots[6]!;
			const long = (2 + 4 * much) * (1 - 0.5 * closed) * (1 - glad);
			rim[side * 8 + 7]!.set(
				x! + g * long,
				// It goes on as the eye is set: up, or down of one that droops.
				y! + long * (0.16 + 2.2 * (tilt - 0.07)) * (1 - closed),
				0,
				0,
			);
		}
	};
	const eye = new THREE.Box3();
	for (let v = 0; v < model.head; v++)
		if (model.gaze[v * 3 + 2] && model.at[v * 3]! > 0)
			eye.expandByPoint(new THREE.Vector3().fromArray(model.at, v * 3));
	const middle = eye.getCenter(new THREE.Vector3()).multiplyScalar(1000);
	const round = eye.getSize(new THREE.Vector3()).x * 500;
	const shade = { at: 0.02, tone: new THREE.Color() };
	const own = {
		skinTone: { value: new THREE.Color() },
		deepTone: { value: new THREE.Color() },
		hairTone: { value: new THREE.Color() },
		/** Of its shade: how far up the flank it goes, and under the tip; of its wings and holes: how strong. */
		nose: { value: new THREE.Vector4() },
		/** Half the width of its line, how its ends turn up, and the colour that full lips have of themselves. */
		mouth: { value: new THREE.Vector3(25.5, 0, 0) },
		/** The strokes a nose is drawn with, and what else there is to a mouth: see ./face-marks.ts. */
		noseInk: {
			value: Array.from({ length: noseLines * 2 }, () => new THREE.Vector4()),
		},
		lipped: { value: new THREE.Vector4() },
		throatTone: { value: shade.tone },
		beardTone: { value: new THREE.Color() },
		browTone: { value: new THREE.Color() },
		lipTone: { value: new THREE.Color("#a3504d") },
		shadowTone: { value: new THREE.Color("#7a5a56") },
		brow: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) },
		rim: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
		beardA: { value: new THREE.Vector4() },
		beardB: { value: new THREE.Vector4() },
		face: { value: new THREE.Vector4() },
		makeup: { value: new THREE.Vector4() },
		eyeAt: { value: new THREE.Vector4(middle.x, middle.y, middle.z, round) },
		more: { value: new THREE.Vector4() },
		line: { value: new THREE.Vector4() },
		/** How far the mouth's line rises, and how far it is open. */
		smile: { value: new THREE.Vector2() },
		/** 1 with both eyes shut, 2 with laughing: then their line is all there is of them. */
		shut: { value: 0 },
		strong: { value: 0 },
		inked: { value: new THREE.Vector4() },
		tights: { value: new THREE.Vector4() },
		cheek: { value: new THREE.Vector4(1, 0, 1, 1) },
	};
	const skin = celled(new THREE.MeshLambertMaterial(), shade, {
		uniforms: own,
		vertex: [
			"attribute vec3 rest; varying vec3 vRest; attribute vec3 zone; varying vec3 vZone; varying vec3 vMade;",
			"vRest = rest * 1000.; vZone = zone; vMade = position * 1000.;",
		],
		fragment: [skinHead, "diffuseColor.rgb = painted(vRest);"],
	});

	const iris = {
		iris: { value: new THREE.Color() },
		pale: { value: new THREE.Color() },
		wide: { value: 1 },
	};
	const ball = new THREE.MeshBasicMaterial();
	ball.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, iris);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute vec3 gaze; varying vec3 vGaze;",
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>\n${looking("position")}`,
			)
			.replace(
				"#include <project_vertex>",
				// Seen from the side an iris that looks ahead is out of sight: it is drawn as far round
				// as the side it is seen from.
				`#include <project_vertex>
				{
					vec3 aside = normalize((modelViewMatrix * skinMatrix * vec4(1., 0., 0., 0.)).xyz);
					float from = dot(aside, normalize(-mvPosition.xyz));
					vGaze.x -= sign(from) * .85 * smoothstep(.55, 1., abs(from));
				}`,
			);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${eyeHead}`)
			.replace("#include <map_fragment>", "diffuseColor.rgb = eyed(vGaze.xy);");
	};
	/** The same colours laid out flat, for a file: `shift` moves them by a part of the picture. */
	const flat = (
		head: string,
		colour: string,
		uniforms: Record<string, THREE.IUniform>,
	) =>
		new THREE.ShaderMaterial({
			uniforms: { ...uniforms, shift: { value: new THREE.Vector2() } },
			vertexShader: `attribute vec3 rest, zone, gaze; uniform vec2 shift; varying vec3 vRest, vZone, vGaze, vMade;
void main() { vRest = rest * 1000.; vMade = position * 1000.; vZone = zone; ${looking("rest")} gl_Position = vec4(uv.x * 2. - 1. + shift.x, 1. - uv.y * 2. + shift.y, 0., 1.); }`,
			fragmentShader: `float shadeMuch = 1.; bool castOn = true;\n${head}\nvoid main() { gl_FragColor = sRGBTransferOETF(vec4(${colour}, 1.)); }`,
			side: THREE.DoubleSide,
			depthTest: false,
			depthWrite: false,
		});

	return {
		skin,
		flat: {
			skin: flat(skinHead, "painted(vRest)", own),
			eye: flat(eyeHead, "eyed(vGaze.xy)", iris),
		},
		/** What the line round the skin is the darker of. */
		skinTone: own.skinTone.value,
		/** What shade makes of the skin. */
		shade: shade.tone,
		eye: ball,
		/** Colours them for a person. */
		wear(person: Person, at: Float32Array) {
			const { look, age, hair: grown, drawn } = person;
			const tone = skinOf(look.skin, look.warmth);
			own.skinTone.value.copy(tone);
			own.deepTone.value.setRGB(tone.r * 0.86, tone.g * 0.52, tone.b * 0.48);
			// Dark skin takes a cooler, lighter shade, or nose and cheeks go under in it.
			const deep = THREE.MathUtils.smoothstep(look.skin, 0.5, 0.8);
			shade.tone.setRGB(
				0.67 - 0.09 * deep,
				0.45 + 0.02 * deep,
				0.41 + 0.12 * deep,
			);
			own.line.value.set(...asVector(grownFrom(grown)));
			const hair = new THREE.Color(hairs[look.hair][1]);
			own.hairTone.value.copy(hair);
			const grownIn = new THREE.Color(undyed(look.hair));
			own.beardTone.value.copy(grownIn);
			// The brow keeps its distance from the skin, whatever the hair.
			const brow_ = grownIn.clone().multiplyScalar(0.8);
			const most = light(tone) * 0.24;
			// White brows keep something of the skin, or they float on it.
			if (light(grownIn) > light(tone) * 1.3)
				brow_.copy(grownIn).multiplyScalar(0.8).lerp(tone, 0.1);
			else if (light(brow_) > most) brow_.multiplyScalar(most / light(brow_));
			own.browTone.value.copy(brow_);
			const brow = brows.find(({ name }) => name === look.brow);
			const beard = beards.find(({ name }) => name === look.beard);
			const marks = tattoos.find(({ name }) => name === look.tattoo);
			const legs = tights.find(({ name }) => name === person.wear.tights);
			if (!brow || !beard || !marks || !legs)
				throw new Error(
					`no ${look.brow}, ${look.beard}, ${look.tattoo} or ${person.wear.tights}`,
				);
			own.inked.value.set(...marks.arms);
			own.strong.value = Math.min(
				1,
				Math.max(0, ((person.body.muscle ?? 0) - 0.3) / 0.7),
			);
			const { r, g, b } = new THREE.Color(legs.colour ?? "#000000");
			own.tights.value.set(r, g, b, legs.colour ? 1 : 0);
			own.brow.value = browLine(brow, person);
			own.beardA.value.set(
				...(beard.zones.slice(0, 4) as [number, number, number, number]),
			);
			own.beardB.value.set(
				beard.zones[4],
				Math.min(
					1,
					// Under a beard that is built no skin shows.
					fullBeards.some(({ name }) => name === look.beard)
						? 1
						: beard.dense < 0.8
							? beard.dense * look.beardDark * 1.3
							: 0.7 + 0.3 * look.beardDark,
				),
				beard.dense < 0.8 ? 1 : 0,
				look.beard === "stubble" ? 1 : 0,
			);
			own.face.value.set(
				Math.min(1.2, Math.max(0, (age - 28) / 45)),
				look.freckles,
				// Smiling draws a line from the nose to the mouth, the more so later in life.
				(person.mood.smile ?? 0) * Math.min(1, Math.max(0, (age - 36) / 20)),
				look.blush,
			);
			const { smile = 0, laugh = 0, pout = 0, browsDown = 0 } = person.mood;
			own.smile.value.set(
				drawn *
					(0.12 + 0.75 * smile + 0.2 * laugh - 0.5 * pout - 0.4 * browsDown),
				laugh > 0.3 ? laugh : 0,
			);
			const { blinkLeft = 0, blinkRight = 0 } = person.mood;
			own.nose.value.set(...noseLight(person));
			own.noseInk.value = noseInk(person);
			const mouth = mouthInk(person);
			own.mouth.value.set(...mouth.line);
			own.lipped.value.set(...mouth.more);
			own.shut.value = Math.max(
				Math.min(blinkLeft, blinkRight),
				beaming(person) * 2,
			);
			lashLine(own.rim.value, person, at, own.shut.value);
			{
				const [a, b] = [rims[0]![0]!, rims[0]![6]!];
				const wide = (at[b * 3]! - at[a * 3]!) * 1000;
				own.cheek.value.set(
					at[b * 3]! * 1000 - wide * 0.24,
					at[b * 3 + 1]! * 1000 - wide * 0.72,
					wide * 0.42,
					wide * 0.23,
				);
			}
			own.makeup.value.set(look.shadow, look.liner, look.lipColour, look.fold);
			// Whoever ties a turban has long hair under it, not stubble at its edge.
			const scalp = person.hair.hat === "turban" ? 0 : look.scalp;
			own.more.value.set(scalp, drawn, 0, 0.72 + look.browDark * 0.28);
			iris.iris.value.set(irises[look.iris][1]);
			// The white of an eye takes something of the skin round it, or it shines out of a dark face.
			iris.pale.value.setRGB(0.95, 0.93, 0.91).lerp(own.skinTone.value, 0.2);
			// Old eyes show less of it, as do a grown man's.
			const years = Math.min(1, Math.max(0, (age - 45) / 30));
			const man = Math.max(0, person.sex) * Math.min(1, (age - 14) / 10);
			iris.wide.value =
				(1.1 + drawn * 0.46 + look.irisSize * 0.13) *
				(1 - drawn * (0.17 * man + 0.24 * years * (1 - 0.4 * man)));
		},
	};
}
