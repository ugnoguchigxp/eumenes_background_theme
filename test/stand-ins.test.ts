import { afterEach, expect, test } from "bun:test";
import {
	Mesh,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	WebGLRenderer,
} from "three";
import { createBrush, createCard, standIn } from "./stand-ins";

let page: ReturnType<typeof standIn> | undefined;
afterEach(() => {
	page?.restore();
	page = undefined;
});

function programOf(fragment: string) {
	const { gl, ...card } = createCard({ width: 8, height: 8 });
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, "in vec3 position;\nvoid main() {}"],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(kind)!;
		gl.shaderSource(shader, source);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	return { gl, program, ...card };
}

test("a program has the uniforms that its conditions leave", () => {
	const { gl, program, programs } = programOf(`
		#define MANY 3
		#define USE_A
		uniform float plain; // uniform float remark;
		#if defined( USE_A ) && MANY > 2
			uniform vec4 list[MANY];
		#elif MANY > 1
			uniform vec2 second;
		#else
			uniform vec2 other;
		#endif
		#ifndef USE_A
			uniform sampler2D unseen;
			#ifdef USE_A
				uniform sampler2D within;
			#endif
		#endif
		uniform mat4 none[ 0 ];
	`);
	expect(programs[0]!.inputs.map(({ name, size }) => [name, size])).toEqual([
		["plain", 1],
		["list[0]", 3],
	]);
	expect(gl.getUniformLocation(program, "list")).not.toBeNull();
	expect(gl.getUniformLocation(program, "unseen")).toBeNull();
});

test("the card notes what is drawn and refuses numbers that are none", () => {
	const { gl, program, programs, draws, held, state } =
		programOf("uniform vec2 at;");
	expect(() => gl.drawArrays(gl.TRIANGLES, 0, 3)).toThrow("without a program");
	gl.useProgram(program);
	gl.uniform2f(gl.getUniformLocation(program, "at"), 1, 2);
	expect(programs[0]!.uniforms.get("at")).toEqual([1, 2]);
	expect(() =>
		gl.uniform2f(gl.getUniformLocation(program, "at"), 1, Number.NaN),
	).toThrow("at is set to NaN");
	gl.drawArrays(gl.TRIANGLES, 0, 3);
	expect(draws).toMatchObject([{ count: 3, instances: 1, into: null }]);
	expect(held()).toEqual({ Program: 1, Shader: 2 });
	state.lost = true;
	expect(held()).toEqual({});
});

test("the brush paints where it is told, and refuses what a browser passes over", () => {
	const { brush, painted, open } = createBrush({ width: 10, height: 10 });
	brush.save();
	brush.translate(5, 0);
	brush.fillStyle = "#ff8000";
	brush.fillRect(0, 0, 5, 10);
	expect(open()).toBe(1);
	brush.restore();
	expect(painted()).toBe(0.5);
	expect([...brush.getImageData(4, 0, 2, 1).data]).toEqual([
		0, 0, 0, 0, 255, 128, 0, 255,
	]);
	expect(() => brush.restore()).toThrow("more often than saved");
	expect(() => brush.lineTo(Number.NaN, 0)).toThrow("lineTo(NaN, 0)");
	expect(() => {
		brush.fillStyle = "rgb(NaN, 0, 0)";
	}).toThrow("No colour");
});

test("three.js draws on the card and gives everything back", () => {
	page = standIn();
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	const shape = new PlaneGeometry();
	const material = new ShaderMaterial({
		uniforms: { uAmount: { value: 0.25 } },
		fragmentShader:
			"uniform float uAmount;\nvoid main() { gl_FragColor = vec4(uAmount); }",
	});
	renderer.render(
		new Scene().add(new Mesh(shape, material)),
		new OrthographicCamera(),
	);
	const [card] = page.cards;
	expect(card!.draws).toHaveLength(1);
	expect(card!.draws[0]!.count).toBe(6);
	expect(card!.draws[0]!.program.uniforms.get("uAmount")).toBe(0.25);
	const { Buffer: buffers } = card!.held();
	expect(buffers).toBeGreaterThan(0);
	shape.dispose();
	material.dispose();
	expect(card!.held().Buffer).toBeUndefined();
	expect(card!.held().Program).toBeUndefined();
	renderer.dispose();
});

test("the package's own files can be fetched, and no others of its folder", async () => {
	page = standIn();
	const own = new URL("../LICENSE?no-inline", import.meta.url);
	expect(await (await fetch(own)).text()).toContain("MIT");
	expect(fetch(new URL("../no-such-file", import.meta.url))).rejects.toThrow(
		"No file",
	);
});
