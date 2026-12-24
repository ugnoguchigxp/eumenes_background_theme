import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	BoxGeometry,
	Color,
	DirectionalLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	ShaderLib,
	ShaderMaterial,
	WebGLRenderer,
	type WebGLProgramParametersWithUniforms,
} from "three";
import { corrosionUniform } from "../src/parts/corrosion/glsl";
import { corrosionWith } from "../src/parts/corrosion/kinds";
import { createBarnacles, createCorrosion } from "../src/parts/corrosion/three";
import { standIn, type Draw, type FakeCard } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

/** A plate in the sun that throws a shadow, drawn by three.js itself. */
function shipyard() {
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	renderer.shadowMap.enabled = true;
	const card: FakeCard = page.cards[0]!;
	const scene = new Scene();
	const camera = new PerspectiveCamera(50, 1, 0.1, 100);
	camera.position.z = 6;
	const sun = new DirectionalLight();
	sun.position.set(2, 3, 4);
	sun.castShadow = true;
	scene.add(sun);
	const material = new MeshStandardMaterial();
	const plate = new Mesh(new BoxGeometry(2, 2, 2), material);
	plate.castShadow = true;
	scene.add(plate);
	return {
		renderer,
		card,
		plate,
		material,
		picture() {
			const from = card.draws.length;
			renderer.render(scene, camera);
			return card.draws.slice(from);
		},
	};
}
const source = ({ program }: Draw) =>
	program.shaders.map((one) => one.source).join("\n");
/** Those into the picture, and those into the map of shadows. */
const seen = (drawn: Draw[]) => drawn.filter((one) => !one.into);
const shadowed = (drawn: Draw[]) => drawn.filter((one) => one.into);
const value = (draw: Draw, name: "wetness" | "rustAmount") =>
	draw.program.uniforms.get(corrosionUniform(name));

test("a value set takes hold at the next picture, without another program", () => {
	const yard = shipyard();
	const corrosion = createCorrosion({
		features: corrosionWith("marineSurface"),
		values: { wetness: 0.25 },
	});
	corrosion.apply(yard.material);
	// (A second time changes nothing.)
	corrosion.apply(yard.material);
	const [before] = seen(yard.picture());
	expect(value(before!, "wetness")).toBe(0.25);
	const programs = yard.card.programs.length;
	corrosion.set({ wetness: 0.75 });
	expect(corrosion.values.wetness).toBe(0.75);
	const [after] = seen(yard.picture());
	expect(value(after!, "wetness")).toBe(0.75);
	expect(yard.card.programs).toHaveLength(programs);
	corrosion.dispose();
	yard.renderer.dispose();
});

test("holes turned on go through the plate and its shadow, and off again", () => {
	const yard = shipyard();
	const corrosion = createCorrosion({ features: corrosionWith() });
	corrosion.apply(yard.material);
	yard.plate.customDepthMaterial = corrosion.depth;
	const pierced = () => {
		const drawn = yard.picture();
		return [seen(drawn)[0]!, shadowed(drawn)[0]!].map((one) =>
			source(one).includes("corrosionSolid("),
		);
	};
	expect(pierced()).toEqual([false, false]);
	expect(yard.material.alphaTest).toBe(0);
	corrosion.turn({ corrosionHoles: true });
	expect(corrosion.features.corrosionHoles).toBe(true);
	expect(yard.material.alphaTest).toBe(0.5);
	expect(yard.material.alphaToCoverage).toBe(true);
	expect(pierced()).toEqual([true, true]);
	corrosion.turn({ corrosionHoles: false });
	expect(yard.material.alphaTest).toBe(0);
	expect(pierced()).toEqual([false, false]);
	corrosion.dispose();
	yard.renderer.dispose();
});

test("the large barnacles are one draw of many, gone where the plate is, and none while off", () => {
	const yard = shipyard();
	const corrosion = createCorrosion({
		features: corrosionWith("barnacles", "marineSurface"),
		values: {
			weatheringAmount: 1,
			barnacleAmount: 1,
			wetness: 0,
			algaeAmount: 0,
		},
	});
	const barnacles = createBarnacles(corrosion, yard.plate);
	const shells = () => seen(yard.picture()).filter((one) => one.instances > 1);
	const [dry] = shells();
	expect(dry!.instances).toBe(barnacles.mesh.count);
	expect(barnacles.mesh.count).toBeGreaterThan(50);
	const material = barnacles.mesh.material as MeshStandardMaterial;
	const rough = material.roughness;
	const colour = new Color();
	const light = () => {
		barnacles.mesh.getColorAt(0, colour);
		return colour.r;
	};
	const chalk = light();
	// Wet and overgrown they shine more and are darker.
	corrosion.set({ wetness: 1, algaeAmount: 1 });
	barnacles.update();
	expect(material.roughness).toBeLessThan(rough);
	expect(light()).toBeLessThan(chalk);

	expect(source(shells()[0]!)).not.toContain("corrosionSolid(");
	corrosion.turn({ corrosionHoles: true });
	const [holed] = shells();
	expect(source(holed!)).toContain("corrosionSolid(");

	corrosion.turn({ barnacles: false });
	barnacles.update();
	expect(barnacles.mesh.visible).toBe(false);
	expect(shells()).toHaveLength(0);

	barnacles.dispose();
	corrosion.dispose();
	expect(yard.plate.children).toHaveLength(0);
});

test("barnacles settle on corners without an index too, and keep under the water line", () => {
	const corrosion = createCorrosion({
		features: corrosionWith("barnacles", "waterline"),
		values: { weatheringAmount: 1, barnacleAmount: 1, waterlineHeight: 0 },
	});
	const plate = new Mesh(new BoxGeometry(2, 2, 2).toNonIndexed());
	const barnacles = createBarnacles(corrosion, plate, { most: 40 });
	const wet = barnacles.mesh.count;
	expect(wet).toBeGreaterThan(0);
	expect(wet).toBeLessThanOrEqual(40);
	// Lifted clear of the water, none are left on it.
	plate.position.y = 5;
	barnacles.update();
	expect(barnacles.mesh.count).toBe(0);
	barnacles.dispose();
	corrosion.dispose();
});

test("a shadow-only material of the shells takes their place but not their colours", () => {
	const yard = shipyard();
	const corrosion = createCorrosion({
		features: corrosionWith("barnacles", "corrosionHoles"),
		values: { weatheringAmount: 1, barnacleAmount: 1 },
	});
	const barnacles = createBarnacles(corrosion, yard.plate);
	const drawn = yard.picture();
	const many = (list: Draw[]) => list.find((one) => one.instances > 1)!;
	expect(source(many(seen(drawn)))).toContain("shell.open");
	const cast = source(many(shadowed(drawn)));
	expect(cast).toContain("corrosionSolid(");
	expect(cast).not.toContain("shell.open");
	barnacles.dispose();
	corrosion.dispose();
});

test("a shader without the piece to hang it on is an error, not a clean ship", () => {
	const corrosion = createCorrosion();
	const material = new ShaderMaterial();
	corrosion.apply(material as unknown as MeshStandardMaterial);
	const compile = (vertexShader: string, fragmentShader: string) =>
		material.onBeforeCompile(
			{
				uniforms: {},
				vertexShader,
				fragmentShader,
			} as WebGLProgramParametersWithUniforms,
			undefined as unknown as WebGLRenderer,
		);
	expect(() => compile("void main() {}", "void main() {}")).toThrow(
		"three.js has no #include <common>",
	);
	const { vertexShader, fragmentShader } = ShaderLib.standard;
	expect(() => compile(vertexShader, fragmentShader)).not.toThrow();
	corrosion.dispose();
});

test("all that was drawn is given back", () => {
	const yard = shipyard();
	const corrosion = createCorrosion({
		features: corrosionWith("barnacles", "corrosionHoles"),
		values: { weatheringAmount: 1, barnacleAmount: 1 },
	});
	corrosion.apply(yard.material);
	yard.plate.customDepthMaterial = corrosion.depth;
	const barnacles = createBarnacles(corrosion, yard.plate);
	yard.picture();
	expect(yard.card.held().Program).toBeGreaterThan(0);
	barnacles.dispose();
	corrosion.dispose();
	yard.plate.geometry.dispose();
	yard.material.dispose();
	expect(yard.card.held().Program).toBeUndefined();
	yard.renderer.dispose();
});
