import { expect, test } from "bun:test";
import {
	build,
	buildLater,
	createPicture,
	createRandom,
	deletePictures,
	finish,
	start,
} from "../src/parts/backdrop-gl";
import { createCard } from "./stand-ins";

const vertex = "in vec2 at;\nvoid main() {}";
const fragment = "uniform float uAmount;\nvoid main() {}";
const card = () => createCard({ width: 8, height: 8 });

test("a program is built with its attributes on the slots in their order, and keeps no shader", () => {
	const { gl, held } = card();
	const bound: unknown[] = [];
	gl.bindAttribLocation = (_, slot, name) => void bound.push([slot, name]);
	const { program, at } = build(
		gl,
		vertex,
		fragment,
		["at", "tint"],
		["uAmount", "uAbsent"],
	);
	expect(bound).toEqual([
		[0, "at"],
		[1, "tint"],
	]);
	expect(at.uAmount).not.toBeNull();
	expect(at.uAbsent).toBeNull();
	expect(held()).toEqual({ Program: 1 });
	gl.deleteProgram(program);
});

test.each([
	["the card says why", "0:1 syntax error", "0:1 syntax error"],
	["the card says nothing", "", "shader did not compile"],
])(
	"a shader that does not compile is reported and given back, whether %s",
	(_, log, said) => {
		const { gl, alive, state } = card();
		state.refuses = /void main/;
		gl.getShaderInfoLog = () => log;
		expect(() => build(gl, vertex, fragment, [], [])).toThrow(said);
		expect(alive.Shader.size).toBe(0);
	},
);

test.each([
	["the card says why", "no room for varyings", "no room for varyings"],
	["the card says nothing", "", "program did not link"],
])("a program that does not link is reported, whether %s", (_, log, said) => {
	const { gl } = card();
	gl.getProgramParameter = () => false;
	gl.getProgramInfoLog = () => log;
	expect(() => build(gl, vertex, fragment, [], [])).toThrow(said);
	const started = start(gl, vertex, fragment);
	expect(() => finish(gl, started, [])).toThrow(said);
});

test("a started program that failed gives the shaders' log, and leaves nothing on the card", () => {
	const { gl, held, state } = card();
	state.refuses = /uAmount/;
	const started = start(gl, vertex, fragment);
	expect(() => finish(gl, started, [])).toThrow("refused");
	expect(held()).toEqual({});
});

test.each(["createProgram", "createShader"] as const)(
	"without a card's %s nothing is built",
	(call) => {
		const { gl } = card();
		gl[call] = () => null as never;
		expect(() => build(gl, vertex, fragment, [], [])).toThrow("unavailable");
		expect(() => start(gl, vertex, fragment)).toThrow("unavailable");
	},
);

test("a program built later is waited for when first used, once, and can be dropped unused", () => {
	const { gl, held } = card();
	const real = gl.getProgramParameter;
	let asked = 0;
	gl.getProgramParameter = (program, name) => (asked++, real(program, name));
	const used = buildLater(gl, vertex, fragment, ["uAmount"]);
	expect(asked).toBe(0);
	expect(used.now).toBe(used.now);
	expect(asked).toBe(1);
	used.dispose();
	buildLater(gl, vertex, fragment, []).dispose();
	expect(held()).toEqual({});
});

test("a picture is of the size asked, and is given back with its frame; none is no harm", () => {
	const { gl, held } = card();
	const picture = createPicture(gl, 4, 2);
	expect([picture.width, picture.height]).toEqual([4, 2]);
	expect(held()).toEqual({ Texture: 1, Framebuffer: 1 });
	deletePictures(gl, [picture, undefined]);
	expect(held()).toEqual({});
});

test("the same seed gives the same numbers, from 0 up to 1", () => {
	const numbers = (seed: number) => {
		const next = createRandom(seed);
		return Array.from({ length: 50 }, next);
	};
	expect(numbers(5)).toEqual(numbers(5));
	expect(numbers(5)).not.toEqual(numbers(6));
	expect(numbers(-1).every((n) => n >= 0 && n < 1)).toBe(true);
});
