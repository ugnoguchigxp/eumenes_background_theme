/**
 * Browser-side renderer for Stage 0 PoC visual verification sheets.
 * Renders multi-view cel-shaded silhouettes with size-adaptive outlines,
 * an asymmetric red left-ear marker (proving +X is animal's left),
 * face closeups, extreme poses/dials, and non-overlapping UV checker maps.
 */
import * as THREE from "three";
import { type AnimalSpec, makeAnimal, type MadeAnimal } from "./animal";
import { type AnimalBank, readAnimalBank } from "./model";

export interface PocCell {
	spec: AnimalSpec;
	label: string;
	yawDeg: number;
	pitchDeg?: number;
	view: "full" | "head" | "side";
	checker?: boolean;
}

export interface PocSheet {
	cells: PocCell[];
	columns: number;
	width: number;
	height: number;
}

function makeCheckerTexture(): THREE.CanvasTexture {
	const size = 512;
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d")!;
	const step = 32;
	for (let y = 0; y < size; y += step) {
		for (let x = 0; x < size; x += step) {
			const odd = ((x / step + y / step) | 0) % 2 === 1;
			const isLeftHalf = x < size / 2;
			const isTopHalf = y < size / 2;
			// Distinct muted tints per UV quadrant to verify zero overlap
			let cA = "#8c9aa8";
			let cB = "#d8d4cc";
			if (!isLeftHalf && isTopHalf) {
				cA = "#9e8578";
				cB = "#dcd2c8";
			} else if (isLeftHalf && !isTopHalf) {
				cA = "#7f9682";
				cB = "#d2d6cc";
			} else if (!isLeftHalf && !isTopHalf) {
				cA = "#9a8d73";
				cB = "#dbd5c6";
			}
			ctx.fillStyle = odd ? cA : cB;
			ctx.fillRect(x, y, step, step);
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.flipY = false;
	return tex;
}

function makeToonGradient(): THREE.DataTexture {
	const data = new Uint8Array([140, 140, 140, 255, 245, 245, 245, 255]);
	const tex = new THREE.DataTexture(data, 2, 1);
	tex.minFilter = THREE.NearestFilter;
	tex.magFilter = THREE.NearestFilter;
	tex.needsUpdate = true;
	return tex;
}

function buildAnimalGroup(
	animal: MadeAnimal,
	gradient: THREE.DataTexture,
	checkerTex: THREE.CanvasTexture | null,
): THREE.Group {
	const group = new THREE.Group();

	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.BufferAttribute(animal.at, 3));
	geo.setAttribute("normal", new THREE.BufferAttribute(animal.normal, 3));
	geo.setAttribute("uv", new THREE.BufferAttribute(animal.uv, 2));

	// Per-vertex colour: base/sub muted counter-shading + RED asymmetric mark on LEFT ear (+X)
	const n = animal.at.length / 3;
	const col = new Float32Array(n * 3);
	const cBase = new THREE.Color(animal.baseColour);
	const cSub = new THREE.Color(animal.subColour);
	const cEarMark = new THREE.Color("#b05850"); // muted red marker on left ear tip (+X)
	const cHoof = new THREE.Color("#4f4842");
	const tmp = new THREE.Color();
	for (let v = 0; v < n; v++) {
		const theta = animal.anat[v * 5 + 1]!;
		const limbT = animal.anat[v * 5 + 2]!;
		const pid = Math.round(animal.anat[v * 5 + 3]!);
		const side = animal.anat[v * 5 + 4]!;
		const ventral = Math.max(0, Math.min(1, (Math.abs(theta) - 1.7) / 1.1));
		tmp.copy(cBase).lerp(cSub, ventral * 0.65);
		if (!checkerTex) {
			// Subtle nose tip darkening
			if (pid === 1 && animal.anat[v * 5]! > 0.985) {
				tmp.lerp(cHoof, 0.85);
			}
			// Hoof / paw tip subtle darkening
			if (pid >= 4 && pid <= 7 && limbT > 0.86) {
				tmp.lerp(cHoof, animal.family === "ungulate" ? 0.85 : 0.3);
			}
			// Asymmetric LEFT ear marker (proves +X is animal's left!)
			if (pid === 2 && side > 0 && limbT > 0.55) {
				tmp.copy(cEarMark);
			}
		}
		col[v * 3] = tmp.r;
		col[v * 3 + 1] = tmp.g;
		col[v * 3 + 2] = tmp.b;
	}
	geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
	geo.setIndex(new THREE.BufferAttribute(animal.skin, 1));

	const skinMat = new THREE.MeshToonMaterial({
		gradientMap: gradient,
		vertexColors: !checkerTex,
		map: checkerTex ?? null,
	});
	const skinMesh = new THREE.Mesh(geo, skinMat);
	skinMesh.castShadow = true;
	skinMesh.receiveShadow = true;
	group.add(skinMesh);

	// Size-adaptive back-face outline shell (scales with H^0.7)
	const lineWidth = 0.0045 * Math.pow(animal.shoulderHeight, 0.7);
	const outAt = animal.at.slice();
	for (let v = 0; v < n; v++) {
		outAt[v * 3]! += animal.normal[v * 3]! * lineWidth;
		outAt[v * 3 + 1]! += animal.normal[v * 3 + 1]! * lineWidth;
		outAt[v * 3 + 2]! += animal.normal[v * 3 + 2]! * lineWidth;
	}
	const outGeo = new THREE.BufferGeometry();
	outGeo.setAttribute("position", new THREE.BufferAttribute(outAt, 3));
	outGeo.setIndex(new THREE.BufferAttribute(animal.skin, 1));
	const outMat = new THREE.MeshBasicMaterial({
		color: "#3b322c",
		side: THREE.BackSide,
	});
	group.add(new THREE.Mesh(outGeo, outMat));

	// Eyeballs with subtle cel-shaded highlight glint (keeps eyes alive in closeups)
	const eyeGeo = new THREE.BufferGeometry();
	eyeGeo.setAttribute("position", new THREE.BufferAttribute(animal.at, 3));
	eyeGeo.setAttribute("normal", new THREE.BufferAttribute(animal.normal, 3));
	eyeGeo.setIndex(new THREE.BufferAttribute(animal.eye, 1));
	const eyeMat = new THREE.MeshBasicMaterial({ color: "#2d2824" });
	group.add(new THREE.Mesh(eyeGeo, eyeMat));

	// Ground contact ellipse shadow hugging animal footprint
	const box = new THREE.Box3().setFromObject(skinMesh);
	const sz = box.getSize(new THREE.Vector3());
	const ctr = box.getCenter(new THREE.Vector3());
	const discGeo = new THREE.CircleGeometry(1, 28);
	discGeo.rotateX(-Math.PI / 2);
	discGeo.scale(Math.max(0.08, sz.x * 0.58), 1, Math.max(0.08, sz.z * 0.54));
	const discMat = new THREE.MeshBasicMaterial({
		color: "#dedad3",
		depthWrite: false,
	});
	const disc = new THREE.Mesh(discGeo, discMat);
	disc.position.set(ctr.x, 0.001, ctr.z);
	group.add(disc);

	return group;
}

let cachedBank: AnimalBank | null = null;
async function getBank(): Promise<AnimalBank> {
	if (!cachedBank) {
		const res = await fetch("/animals.bin");
		cachedBank = readAnimalBank(new Uint8Array(await res.arrayBuffer()));
	}
	return cachedBank;
}

async function renderSheet(sheet: PocSheet): Promise<string> {
	const bank = await getBank();
	const { cells, columns, width, height } = sheet;
	const rows = Math.ceil(cells.length / columns);

	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.setPixelRatio(2);
	renderer.setSize(width * columns, height * rows, false);
	renderer.setClearColor("#f6f5f2", 1);

	const outCanvas = document.createElement("canvas");
	outCanvas.width = width * columns;
	outCanvas.height = height * rows;
	const ctx = outCanvas.getContext("2d")!;
	ctx.fillStyle = "#f6f5f2";
	ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

	const gradient = makeToonGradient();
	const checker = makeCheckerTexture();

	const scene = new THREE.Scene();
	scene.background = new THREE.Color("#f6f5f2");
	const keyLight = new THREE.DirectionalLight("#fffbf2", 1.8);
	keyLight.position.set(-2, 4, 3);
	scene.add(keyLight);
	scene.add(new THREE.AmbientLight("#eceae4", 0.55));

	const camera = new THREE.PerspectiveCamera(30, width / height, 0.02, 50);

	renderer.setScissorTest(true);
	for (let i = 0; i < cells.length; i++) {
		const cell = cells[i]!;
		const animal = makeAnimal(bank, cell.spec);
		const grp = buildAnimalGroup(
			animal,
			gradient,
			cell.checker ? checker : null,
		);
		scene.add(grp);

		// Frame camera relative to full mesh or head region
		const box = new THREE.Box3().setFromObject(grp);
		const size = box.getSize(new THREE.Vector3());
		const center = box.getCenter(new THREE.Vector3());
		let target = center.clone();
		let radius = Math.max(size.x, size.y, size.z) * 0.62;
		if (cell.view === "head") {
			const hx = animal.rest.head[8 * 3]!;
			const hy = animal.rest.head[8 * 3 + 1]!;
			const hz = animal.rest.head[8 * 3 + 2]!;
			const tx = animal.rest.tail[8 * 3]!;
			const ty = animal.rest.tail[8 * 3 + 1]!;
			const tz = animal.rest.tail[8 * 3 + 2]!;
			target.set(
				(hx + tx) * 0.5,
				(hy + ty) * 0.5 + animal.shoulderHeight * 0.04,
				(hz + tz) * 0.5,
			);
			radius = Math.max(
				animal.shoulderHeight * 0.34,
				Math.hypot(tx - hx, ty - hy, tz - hz) * 0.85,
			);
		}
		const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.15;
		const yaw = (cell.yawDeg * Math.PI) / 180;
		const pitch = ((cell.pitchDeg ?? 8) * Math.PI) / 180;
		camera.position.set(
			target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
			target.y + Math.sin(pitch) * dist,
			target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
		);
		camera.lookAt(target);
		camera.updateMatrixWorld();

		const colIdx = i % columns;
		const rowIdx = Math.floor(i / columns);
		const vx = colIdx * width;
		const vy = (rows - 1 - rowIdx) * height;
		renderer.setViewport(vx, vy, width, height);
		renderer.setScissor(vx, vy, width, height);
		renderer.render(scene, camera);

		scene.remove(grp);
		grp.traverse((o) => {
			if (o instanceof THREE.Mesh) {
				o.geometry.dispose();
				if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
				else o.material.dispose();
			}
		});
	}

	ctx.drawImage(renderer.domElement, 0, 0, outCanvas.width, outCanvas.height);

	// Draw crisp labels & subtle grid lines
	ctx.font = "600 13px -apple-system, BlinkMacSystemFont, sans-serif";
	ctx.textBaseline = "bottom";
	for (let i = 0; i < cells.length; i++) {
		const colIdx = i % columns;
		const rowIdx = Math.floor(i / columns);
		const x = colIdx * width;
		const y = rowIdx * height;
		ctx.strokeStyle = "#dedad2";
		ctx.lineWidth = 1;
		ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
		ctx.fillStyle = "rgba(246, 245, 242, 0.85)";
		ctx.fillRect(x + 6, y + height - 24, width - 12, 20);
		ctx.fillStyle = "#332c26";
		ctx.fillText(cells[i]!.label, x + 10, y + height - 8);
	}

	renderer.dispose();
	gradient.dispose();
	checker.dispose();
	return outCanvas.toDataURL("image/webp", 0.9);
}

Object.assign(window, { renderSheet });
