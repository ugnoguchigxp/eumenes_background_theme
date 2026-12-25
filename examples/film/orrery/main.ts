import {
	CylinderGeometry,
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	Shape,
	ShapeGeometry,
	PerspectiveCamera,
	PlaneGeometry,
	PointLight,
	Scene,
	SphereGeometry,
	TorusGeometry,
	Vector3,
	type BufferGeometry,
	type Object3D,
} from "three";
import { onStage } from "../../../src/props/made";
import { drawnBy } from "../../../src/props/made-drawn";
import { chest } from "../../../src/things/chest";
import type { Film } from "../../../film/types";
import { at, duration } from "./motion";

export default {
	duration,
	fps: 30,
	size: [1920, 1080],
	seed: 12,
	async create({ renderer, width, height }) {
		const scene = new Scene();
		const camera = new PerspectiveCamera(36, width / height, 0.01, 40);
		camera.position.set(-0.69, 0.84, -1.16);
		camera.lookAt(0, 0.275, 0.02);
		const key = new DirectionalLight(0xffe7c9, 2.7);
		key.position.set(1.3, 2.5, -1.4);
		key.castShadow = true;
		key.shadow.mapSize.set(1024, 1024);
		Object.assign(key.shadow.camera, {
			left: -0.95,
			right: 0.95,
			top: 0.95,
			bottom: -0.95,
			near: 0.1,
			far: 6,
		});
		key.shadow.camera.updateProjectionMatrix();
		key.shadow.normalBias = 0.0008;
		const shadows = renderer.shadowMap.enabled;
		renderer.shadowMap.enabled = true;
		const rim = new DirectionalLight(0xb5dcfe, 2.1);
		rim.position.set(-2, 1, 2);
		scene.add(key, rim, new HemisphereLight(0xfff4de, 0x847970, 1.35));

		const geometry = new Set<BufferGeometry>();
		const paints: MeshStandardMaterial[] = [];
		function paint(color: number, metalness = 0.03, roughness = 0.54) {
			const material = new MeshStandardMaterial({
				color,
				metalness,
				roughness,
			});
			paints.push(material);
			return material;
		}
		const brass = paint(0xe4b065, 0.48, 0.27);
		const pale = paint(0xf4d6a0, 0.37, 0.28);
		const bronze = paint(0x906040, 0.44, 0.4);
		const enamel = paint(0x326781, 0.16, 0.2);
		const amber = paint(0xffbb4c, 0.15, 0.35);
		amber.emissive.set(0xf39035);
		function add(
			parent: Object3D,
			shape: BufferGeometry,
			material: MeshStandardMaterial,
			x = 0,
			y = 0,
			z = 0,
		) {
			geometry.add(shape);
			const mesh = new Mesh(shape, material);
			mesh.position.set(x, y, z);
			mesh.castShadow = mesh.receiveShadow = true;
			parent.add(mesh);
			return mesh;
		}
		function post(
			parent: Object3D,
			r: number,
			h: number,
			y: number,
			mat: MeshStandardMaterial,
			x = 0,
		) {
			return add(parent, new CylinderGeometry(r, r, h, 40), mat, x, y);
		}
		const table = add(scene, new PlaneGeometry(48, 48), paint(0x253d49));
		table.rotation.x = -Math.PI / 2;
		table.castShadow = false;
		const pool = new PointLight(0xffdeb0, 1.1, 2.2);
		pool.position.set(0.6, 0.95, -0.58);
		scene.add(pool);
		const box = drawnBy(onStage(chest))({
			lid: "round",
			bands: "iron",
			stuff: "walnut",
		});
		await box.ready;
		const lid = box.opens;
		if (!lid) throw new Error("Missing lid");
		const base = new Group();
		base.position.y = box.lies;
		scene.add(base);
		base.add(box.object);
		// Round studs over the iron straps and an eight-point compass on the front board.
		for (const x of [-0.1752, 0.1752]) {
			for (const y of [0.035, 0.156, 0.243]) {
				add(
					scene,
					new SphereGeometry(0.0068, 20, 12),
					brass,
					x,
					y,
					-0.173,
				).scale.z = 0.58;
			}
		}
		const dial = new Group();
		dial.position.set(0, 0.145, -0.171);
		dial.rotation.y = Math.PI;
		scene.add(dial);
		post(dial, 0.056, 0.008, 0, bronze).rotation.x = Math.PI / 2;
		post(dial, 0.05, 0.01, 0, enamel).rotation.x = Math.PI / 2;
		add(dial, new TorusGeometry(0.051, 0.003, 12, 48), brass, 0, 0, 0.005);
		const star = new Shape();
		for (let i = 0; i < 16; i++) {
			const a = (i * Math.PI) / 8;
			const r = i % 2 ? 0.012 : i % 4 ? 0.032 : 0.045;
			if (i === 0) star.moveTo(r, 0);
			else star.lineTo(r * Math.cos(a), r * Math.sin(a));
		}
		star.closePath();
		add(dial, new ShapeGeometry(star), pale, 0, 0, 0.0057);
		add(dial, new SphereGeometry(0.0068, 20, 12), brass, 0, 0, 0.006);
		const well = new Group();
		well.position.fromArray(lid.inside);
		base.add(well);
		post(well, 0.12, 0.025, 0.0125, bronze);
		post(well, 0.105, 0.008, 0.029, brass);
		const stems = [0.026, 0.021, 0.016, 0.011].map((r, i) => {
			const stem = new Group();
			well.add(stem);
			post(stem, r, 0.119, 0.0595, i % 2 ? brass : bronze);
			post(stem, r + 0.0018, 0.006, 0.116, pale);
			return stem;
		});
		const head = new Group();
		well.add(head);
		post(head, 0.011, 0.046, -0.023, brass);
		post(head, 0.025, 0.008, -0.026, bronze);
		const sun = add(head, new SphereGeometry(0.039, 48, 32), amber);
		sun.castShadow = false;
		const glow = new PointLight(0xffbc6b, 0.021, 0.42);
		head.add(glow);
		const orbit = new Group();
		head.add(orbit);
		const rimOf = (parent: Object3D, r: number, y: number, tilt: number) => {
			const ring = add(
				parent,
				new TorusGeometry(r, 0.0019, 12, 96),
				brass,
				0,
				y,
			);
			ring.rotation.x = Math.PI / 2 + tilt;
		};
		rimOf(head, 0.132, -0.027, 0);
		rimOf(head, 0.132, -0.063, 0.27);
		post(head, 0.0025, 0.265, -0.027, brass).rotation.z = Math.PI / 2;
		for (const sign of [1, -1]) {
			post(head, 0.002, 0.036, -0.045, brass, sign * 0.131);
		}
		post(orbit, 0.0035, 0.192, 0, brass).rotation.z = Math.PI / 2;
		const earth = new Group();
		earth.position.x = 0.093;
		orbit.add(earth);
		add(earth, new SphereGeometry(0.021, 32, 20), enamel);
		rimOf(earth, 0.021, 0, 0.32);
		const satellite = new Group();
		satellite.position.y = 0.016;
		earth.add(satellite);
		post(satellite, 0.0014, 0.04, 0, brass, 0.02).rotation.z = Math.PI / 2;
		add(satellite, new SphereGeometry(0.008, 24, 16), pale, 0.04);
		add(
			orbit,
			new SphereGeometry(0.014, 32, 20),
			paint(0xb26143, 0.23, 0.4),
			-0.093,
		);
		rimOf(orbit, 0.048, 0, 0.65);
		let m = at(0);
		return {
			inspect() {
				return {
					source: "examples/film/orrery/motion.ts",
					declared: m,
					measured: {
						sun: head.getWorldPosition(new Vector3()).toArray(),
						earth: earth.getWorldPosition(new Vector3()).toArray(),
					},
				};
			},
			draw({ time }) {
				m = at(time);
				lid.set(m.lid);
				stems.forEach((stem, i) => {
					stem.position.y = 0.033 + i * 0.098 * m.lift;
				});
				head.position.y = 0.18 + 0.294 * m.lift;
				orbit.rotation.y = m.angle;
				satellite.rotation.y = 3 * m.angle + Math.PI / 3;
				renderer.render(scene, camera);
			},
			dispose() {
				box.dispose();
				for (const g of geometry) g.dispose();
				for (const p of paints) p.dispose();
				key.shadow.dispose();
				renderer.shadowMap.enabled = shadows;
			},
		};
	},
} satisfies Film;
