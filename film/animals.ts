/**
 * Reusable bridge to load parametric quadrupeds inside `works/<name>/main.ts` films.
 * Mirrors `film/people.ts` and provides zero-allocation per-frame skinning + stage contact shadows.
 */
import * as THREE from "three";
import { makeAnimal, type MadeAnimal } from "../scripts/animals/animal";
import { type AskedAnimal, settled } from "../scripts/animals/asked";
import { type AnimalBank, readAnimalBank } from "../scripts/animals/model";
import type { MotionFrame } from "../scripts/animals/motion";
import { eyelids } from "../scripts/animals/face";
import { paintAnimalTexture } from "../scripts/animals/paint";
import { settleSkin } from "../scripts/animals/skin";
import { facing } from "../scripts/animals/piece";
import {
	applyAffineLBS,
	BONE_INDEX,
	rotateBoneChain,
} from "../scripts/animals/rig";
import {
	buildOutlineGeometry,
	createToonGradient,
	outlineWidthFor,
} from "../scripts/animals/toon";
import type { Bulk, Standing } from "../src/player/drawn";

let cachedBank: Promise<AnimalBank> | null = null;

/** Loads and caches the packed quadruped bank (`animals.bin`). */
export function loadAnimalBank(): Promise<AnimalBank> {
	if (!cachedBank) {
		cachedBank = (async () => {
			const res = await fetch(
				new URL("../verification-reports/animals/animals.bin", import.meta.url),
			);
			if (!res.ok) throw new Error("動物のデータを読み込めません。");
			return readAnimalBank(new Uint8Array(await res.arrayBuffer()));
		})();
	}
	return cachedBank;
}

export interface FilmAnimal {
	animal: MadeAnimal;
	object: THREE.Group;
	/** Applies `frame` at world `(x, y, z)` and `worldYaw`, returning posed world head position. */
	poseAt: (
		frame: MotionFrame,
		worldPos: readonly [number, number, number],
		worldYaw: number,
		groundY?: number,
		blink?: number,
		/** Iris displacement in the dog's frame, left and up in [-1, 1]. */
		gaze?: readonly [number, number],
	) => [number, number, number];
	/** Builds contact shadow `Standing` metadata for `src/stages/*`. */
	standing: () => Standing;
	dispose: () => void;
}

interface PieceBinding {
	geo: THREE.BufferGeometry;
	outGeo?: THREE.BufferGeometry;
	outlineScale: number;
	restAt: Float32Array;
	posedAt: Float32Array;
	normalBuf: Float32Array;
	of: Uint8Array;
	hold: Uint8Array;
	index: Uint32Array;
}

function toWorld(
	bonePos: Float32Array,
	boneName: keyof typeof BONE_INDEX,
	rootOffsetY: number,
	worldPos: readonly [number, number, number],
	worldYaw: number,
	groundY: number,
): [number, number, number] {
	const i = BONE_INDEX[boneName] * 3;
	const lx = bonePos[i]!;
	const ly = bonePos[i + 1]! + rootOffsetY;
	const lz = bonePos[i + 2]!;
	const cos = Math.cos(worldYaw);
	const sin = Math.sin(worldYaw);
	return [
		worldPos[0] + lx * cos + lz * sin,
		groundY + ly,
		worldPos[2] - lx * sin + lz * cos,
	];
}

/** Instantiates a live-animated cel-shaded parametric quadruped ready for a Three.js stage. */
export function createFilmAnimal(
	bank: AnimalBank,
	asked: AskedAnimal,
): FilmAnimal {
	const s = settled(asked);
	const animal = makeAnimal(bank, s, { applyPose: false, includePieces: true });
	const family = bank.families[animal.family];
	const group = new THREE.Group();
	group.name = `animal_${s.species}`;
	const disposables: Array<{ dispose: () => void }> = [];

	const gradient = createToonGradient();
	disposables.push(gradient);

	const lenZ = Math.max(
		0.2,
		animal.rest.tail[8 * 3 + 2]! - animal.rest.head[1 * 3 + 2]!,
	);
	const size = 1024;
	const rgba = paintAnimalTexture(
		family,
		s,
		lenZ / animal.shoulderHeight,
		size,
	);
	const coatTex = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
	coatTex.minFilter = coatTex.magFilter = THREE.LinearFilter;
	coatTex.colorSpace = THREE.SRGBColorSpace;
	coatTex.flipY = false;
	coatTex.needsUpdate = true;
	disposables.push(coatTex);

	const allIdx = new Uint32Array(animal.skin.length + animal.eye.length);
	allIdx.set(animal.skin, 0);
	allIdx.set(animal.eye, animal.skin.length);

	const posedAt = new Float32Array(animal.at.length);
	posedAt.set(animal.at);
	const skinGeo = new THREE.BufferGeometry();
	const posAttr = new THREE.BufferAttribute(posedAt, 3);
	const nrmBuf = new Float32Array(animal.normal);
	const nrmAttr = new THREE.BufferAttribute(nrmBuf, 3);
	skinGeo.setAttribute("position", posAttr);
	skinGeo.setAttribute("normal", nrmAttr);
	const eyes = eyelids(animal);
	const uvAttr = new THREE.BufferAttribute(eyes.uv, 2);
	skinGeo.setAttribute("uv", uvAttr);
	skinGeo.setIndex(new THREE.BufferAttribute(allIdx, 1));
	disposables.push(skinGeo);

	const skinMat = new THREE.MeshToonMaterial({
		color: new THREE.Color("#ccc5ba"),
		gradientMap: gradient,
		map: coatTex,
	});
	disposables.push(skinMat);
	const skinMesh = new THREE.Mesh(skinGeo, skinMat);
	skinMesh.castShadow = true;
	skinMesh.receiveShadow = true;
	group.add(skinMesh);

	const lw = outlineWidthFor(animal.shoulderHeight) * 1.15;
	const outGeo = buildOutlineGeometry(animal.at, animal.normal, allIdx, lw);
	const outAttr = outGeo.getAttribute("position") as THREE.BufferAttribute;
	const outMat = new THREE.MeshBasicMaterial({
		color: new THREE.Color("#231c17"),
		side: THREE.BackSide,
	});
	disposables.push(outGeo, outMat);
	const outMesh = new THREE.Mesh(outGeo, outMat);
	outMesh.castShadow = false;
	outMesh.receiveShadow = false;
	group.add(outMesh);

	const pieces: PieceBinding[] = [];
	for (const p of animal.pieces) {
		const pCanvas = document.createElement("canvas");
		pCanvas.width = p.art.width;
		pCanvas.height = p.art.height;
		p.art.draw(pCanvas.getContext("2d")!);
		const pTex = new THREE.CanvasTexture(pCanvas);
		pTex.colorSpace = THREE.SRGBColorSpace;
		disposables.push(pTex);

		const pPosed = new Float32Array(p.at);
		const pNrm = new Float32Array(p.normal);
		const pGeo = new THREE.BufferGeometry();
		pGeo.setAttribute("position", new THREE.BufferAttribute(pPosed, 3));
		pGeo.setAttribute("normal", new THREE.BufferAttribute(pNrm, 3));
		pGeo.setAttribute("uv", new THREE.BufferAttribute(p.uv, 2));
		pGeo.setIndex(new THREE.BufferAttribute(p.index, 1));
		disposables.push(pGeo);

		const pMat = new THREE.MeshToonMaterial({
			color: new THREE.Color("#ccc5ba"),
			gradientMap: gradient,
			map: pTex,
			side: p.thin ? THREE.DoubleSide : THREE.FrontSide,
		});
		disposables.push(pMat);
		const pMesh = new THREE.Mesh(pGeo, pMat);
		pMesh.castShadow = !p.shadowless;
		pMesh.receiveShadow = true;
		group.add(pMesh);

		const pScale = p.thin ? 0 : (p.outlineScale ?? 0.78);
		let pOutGeo: THREE.BufferGeometry | undefined;
		if (pScale > 0) {
			pOutGeo = buildOutlineGeometry(p.at, p.normal, p.index, lw * pScale);
			disposables.push(pOutGeo);
			const pOutMesh = new THREE.Mesh(pOutGeo, outMat);
			pOutMesh.castShadow = false;
			group.add(pOutMesh);
		}
		pieces.push({
			geo: pGeo,
			outGeo: pOutGeo,
			outlineScale: pScale,
			restAt: p.at,
			posedAt: pPosed,
			normalBuf: pNrm,
			of: p.of,
			hold: p.hold,
			index: p.index,
		});
	}

	let lastBulks: Bulk[] = [];
	const H = animal.shoulderHeight;

	return {
		animal,
		object: group,
		poseAt(frame, worldPos, worldYaw, groundY = 0, blink = 0, gaze) {
			eyes.close(blink, gaze, frame.expression);
			uvAttr.needsUpdate = true;
			const fk = rotateBoneChain(animal.rest, frame.rotations);
			applyAffineLBS(eyes.at, animal.of, animal.hold, fk.matrices, posedAt);

			settleSkin(
				family,
				animal,
				posedAt,
				frame.rootOffsetY,
				Math.min(
					1,
					Math.max(
						0.2 * (frame.walking ?? 0),
						0.77 * (frame.bow ?? 0),
						(-frame.rootOffsetY / H - 0.1) * 4,
					),
				),
			);
			// Shift by rootOffsetY and clamp lowest body vertex >= 0 so boards never clip paws/belly
			const nV = posedAt.length / 3;
			let minV = Infinity;
			for (let v = 0; v < nV; v++) {
				const y = posedAt[v * 3 + 1]! + frame.rootOffsetY;
				if (y < minV) minV = y;
			}
			const lift = frame.rootOffsetY + (minV < 0 ? -minV : 0);
			for (let v = 0; v < nV; v++) {
				posedAt[v * 3 + 1]! += lift;
			}

			const nrm = facing(posedAt, allIdx, family.same);
			nrmBuf.set(nrm);
			const outArr = outAttr.array as Float32Array;
			for (let i = 0; i < posedAt.length; i++) {
				outArr[i] = posedAt[i]! + nrm[i]! * lw;
			}
			posAttr.needsUpdate = true;
			nrmAttr.needsUpdate = true;
			outAttr.needsUpdate = true;
			skinGeo.computeBoundingSphere();

			for (const p of pieces) {
				applyAffineLBS(
					eyes.detail(p.restAt),
					p.of,
					p.hold,
					fk.matrices,
					p.posedAt,
				);
				const pnV = p.posedAt.length / 3;
				for (let v = 0; v < pnV; v++) p.posedAt[v * 3 + 1]! += lift;
				const pnrm = facing(p.posedAt, p.index);
				p.normalBuf.set(pnrm);
				(p.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate =
					true;
				(p.geo.getAttribute("normal") as THREE.BufferAttribute).needsUpdate =
					true;
				if (p.outGeo && p.outlineScale > 0) {
					const poAttr = p.outGeo.getAttribute(
						"position",
					) as THREE.BufferAttribute;
					const poArr = poAttr.array as Float32Array;
					const pw = lw * p.outlineScale;
					for (let i = 0; i < p.posedAt.length; i++) {
						poArr[i] = p.posedAt[i]! + pnrm[i]! * pw;
					}
					poAttr.needsUpdate = true;
				}
			}

			group.position.set(worldPos[0], groundY, worldPos[2]);
			group.rotation.y = worldYaw;
			group.updateMatrixWorld(true);

			// Update contact shadow bulk capsules in stage world coordinates
			const pelvisW = toWorld(
				fk.positions,
				"pelvis",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const chestW = toWorld(
				fk.positions,
				"chest",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const flW = toWorld(
				fk.positions,
				"front_foot_l",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const frW = toWorld(
				fk.positions,
				"front_foot_r",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const hlW = toWorld(
				fk.positions,
				"hind_foot_l",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const hrW = toWorld(
				fk.positions,
				"hind_foot_r",
				lift,
				worldPos,
				worldYaw,
				groundY,
			);
			const pawR = Math.max(0.035, H * 0.08);
			lastBulks = [
				{ from: pelvisW, to: chestW, round: Math.max(0.07, H * 0.2) },
				{ from: flW, to: flW, round: pawR },
				{ from: frW, to: frW, round: pawR },
				{ from: hlW, to: hlW, round: pawR },
				{ from: hrW, to: hrW, round: pawR },
			];

			return toWorld(fk.positions, "head", lift, worldPos, worldYaw, groundY);
		},
		standing: () => ({ object: group, bulks: lastBulks }),
		dispose() {
			for (const d of disposables) d.dispose();
		},
	};
}
