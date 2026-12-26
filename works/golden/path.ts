import * as THREE from "three";
import { randomOf } from "../../src/algorithms/random";
import type { Standing } from "../../src/player/drawn";

function paint(
	w: number,
	h: number,
	draw: (c: CanvasRenderingContext2D) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	draw(canvas.getContext("2d")!);
	const map = new THREE.CanvasTexture(canvas);
	map.colorSpace = THREE.SRGBColorSpace;
	return map;
}

// Filter the finished layers, once per texture.
function soften(c: CanvasRenderingContext2D, radius: number) {
	c.save();
	c.globalCompositeOperation = "copy";
	c.filter = "blur(" + radius + "px)";
	c.drawImage(c.canvas, 0, 0);
	c.restore();
}

// Fixed marks give the viewer a reference for the paws, even while
// tracking at walking speed. All distances in the scene are in metres.
export function path(scene: THREE.Scene, seed: number) {
	const rand = randomOf(seed, 71);
	const ground = paint(2048, 2048, (c) => {
		c.fillStyle = "#91ac91";
		c.fillRect(0, 0, 2048, 2048);

		for (let k = 0; k < 2; k++) {
			c.fillStyle = k ? "#c2beaa" : "#b1ba92";
			c.beginPath();
			for (const side of [1, -1]) {
				for (let i = 0; i <= 128; i++) {
					const y = side > 0 ? 16 * i : 2048 - 16 * i;
					c.lineTo(
						1024 +
							side * (233 - 65 * k + 40 * rand()) +
							26 * Math.sin(0.007 * y),
						y,
					);
				}
			}
			c.fill();
		}
		for (let i = 0; i < 370; i++) {
			const x = 450 + 1120 * rand(),
				y = 2048 * rand();
			c.fillStyle = rand() < 0.43 ? "#687e813d" : "#ffefb044";
			for (let k = 0; k < 7; k++) {
				c.beginPath();
				c.ellipse(
					x + 110 * rand(),
					y + 92 * rand(),
					10 + 60 * rand(),
					8 + rand() * 18,
					0.54,
					0,
					2 * Math.PI,
				);
				c.fill();
			}
		}
		soften(c, 10);
		for (let i = 0; i < 5000; i++) {
			const x = 628 + rand() * 792,
				y = rand() * 2048;
			c.fillStyle = rand() < 0.5 ? "#646e6135" : "#fffade60";
			c.beginPath();
			c.ellipse(
				x,
				y,
				1 + rand() * 4,
				0.6 + rand(),
				rand() * Math.PI,
				0,
				2 * Math.PI,
			);
			c.fill();
		}
		for (let i = 0; i < 156; i++) {
			c.save();
			c.translate(750 + rand() * 548, 2048 * rand());
			c.rotate(rand() * Math.PI * 2);
			c.fillStyle = "#77785757";
			c.beginPath();
			c.ellipse(1, 1, 7, 3.2, 0, 0, 2 * Math.PI);
			c.fill();
			c.fillStyle = rand() < 0.55 ? "#b69055" : "#808f5d";
			c.beginPath();
			c.moveTo(-7, 0);
			c.quadraticCurveTo(-2, -7, 8, -1);
			c.quadraticCurveTo(1, 5, -7, 0);
			c.fill();
			c.fillStyle = "#fff1aa8c";
			c.fillRect(-5, -1, 9, 0.85);
			c.restore();
		}
	});
	ground.anisotropy = 8;
	const floor = new THREE.Mesh(
		new THREE.PlaneGeometry(10, 10),
		new THREE.MeshStandardMaterial({ map: ground, roughness: 1 }),
	);
	floor.position.z = -1.22;
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;

	const park = paint(3072, 512, (c) => {
		const light = c.createLinearGradient(0, 0, 0, 512);
		light.addColorStop(0, "#93aca0");
		light.addColorStop(0.59, "#d3dbbf");
		light.addColorStop(1, "#93aa84");
		c.fillStyle = light;
		c.fillRect(0, 0, 3072, 512);

		for (let i = 0; i < 90; i++) {
			const x = rand() * 3072;
			c.fillStyle = rand() < 0.5 ? "#71867483" : "#65767384";
			c.fillRect(x, -20, 4 + rand() * 21, 500);
		}
		for (let i = 0; i < 1250; i++) {
			c.fillStyle = rand() < 0.5 ? "#527b6d90" : "#99ae65a8";
			c.beginPath();
			c.arc(
				3072 * rand(),
				rand() < 0.42 ? 382 + 128 * rand() : 210 * rand(),
				rand() * 42 + 14,
				0,
				Math.PI * 2,
			);
			c.fill();
		}
		soften(c, 7);
		for (let i = 0; i < 740; i++) {
			c.fillStyle = "#fff3bd80";
			c.beginPath();
			c.arc(3072 * rand(), rand() * 448, 3 + rand() * 11, 0, Math.PI * 2);
			c.fill();
		}
		soften(c, 3);
	});
	const trees = new THREE.Mesh(
		new THREE.CylinderGeometry(4.7, 4.7, 3.6, 88, 1, true),
		new THREE.MeshBasicMaterial({ map: park, side: THREE.BackSide }),
	);
	trees.position.set(0, 1.745, -1.22);
	const shade = paint(96, 96, (c) => {
		const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
		g.addColorStop(0, "#372718");
		g.addColorStop(0.37, "#372718b0");
		g.addColorStop(1, "#37271800");
		c.fillStyle = g;
		c.fillRect(0, 0, 96, 96);
	});
	const plane = new THREE.PlaneGeometry(1, 1);
	const shadows = Array.from({ length: 5 }, () => {
		const mesh = new THREE.Mesh(
			plane,
			new THREE.MeshBasicMaterial({
				map: shade,
				transparent: true,
				depthWrite: false,
			}),
		);
		mesh.rotation.x = -Math.PI / 2;
		return mesh;
	});
	scene.add(floor, trees, ...shadows);
	return {
		update({ bulks }: Standing) {
			for (const [i, shadow] of shadows.entries()) {
				const { from: a, to: b } = bulks[i]!;
				const air = Math.max(0, a[1] - 0.046);
				shadow.position.set(
					(a[0] + b[0]) / 2,
					0.0007,
					(a[2] + b[2]) / 2 + (i ? 0.031 : 0),
				);
				shadow.scale.set(i ? 0.167 + air : 0.67, i ? 0.239 + air : 1.25, 1);
				shadow.material.opacity = i ? 0.54 * Math.exp(-29 * air) : 0.19;
			}
		},
		dispose() {
			for (const m of [floor, trees, ...shadows]) m.material.dispose();
			for (const resource of [
				floor.geometry,
				trees.geometry,
				plane,
				shade,
				ground,
				park,
			])
				resource.dispose();
		},
	};
}
