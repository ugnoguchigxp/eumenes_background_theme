/** Self-contained interactive 3D quadruped creator (no server needed). */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { makeAnimal } from "./animal";
import { type AskedAnimal, settled } from "./asked";
import {
	ALL_DIAL_BOUNDS,
	COAT_KINDS,
	COAT_PATTERNS,
	HORN_KINDS,
	MOTION_KINDS,
	type MotionKind,
	PUPIL_SHAPES,
} from "./dials";
import { eyelids } from "./face";
import { exportAnimalGlb } from "./file";
import { readAnimalBank } from "./model";
import { facing } from "./piece";
import { settleSkin } from "./skin";
import { buildMoodMotion, moods, moodLabels, type Mood } from "./mood";
import { buildLieMotion, buildMotion } from "./motion";
import { paintAnimalTexture } from "./paint";
import { applyAffineLBS, rotateBoneChain } from "./rig";
import { ALL_SPECIES_NAMES, another, SPECIES_PRESETS } from "./species";
import {
	ANIMAL_OUTLINE_COLOUR,
	buildOutlineGeometry,
	createToonGradient,
	outlineWidthFor,
} from "./toon";
import { understood } from "./understood";

async function decodeModel() {
	const b64 = document.getElementById("model")!.textContent!.trim();
	const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
	const ds = new DecompressionStream("gzip");
	const stream = new Blob([raw]).stream().pipeThrough(ds);
	const buf = await new Response(stream).arrayBuffer();
	return readAnimalBank(new Uint8Array(buf));
}

async function main() {
	const hud = document.getElementById("hud")!;
	const colours = document.getElementById("coat-colours")!;
	const tStart = performance.now();
	const bank = await decodeModel();
	const viewport = document.getElementById("viewport")!;

	const renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
	renderer.setClearColor("#f6f5f2", 1);
	viewport.appendChild(renderer.domElement);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color("#f6f5f2");
	const key = new THREE.DirectionalLight("#fffbf2", 1.85);
	key.position.set(-2.5, 4, 3);
	scene.add(key);
	scene.add(new THREE.AmbientLight("#eceae4", 0.55));
	scene.add(new THREE.GridHelper(4, 16, "#cbc5ba", "#e5e1d8"));

	const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 40);
	camera.position.set(1.52, 0.72, 0.99);
	const controls = new OrbitControls(camera, renderer.domElement);
	controls.enableDamping = true;
	controls.target.set(0, 0.35, 0);

	const gradient = createToonGradient();
	let activeGroup = new THREE.Group();
	scene.add(activeGroup);

	let state: AskedAnimal = { species: "shiba", seed: 12, dials: {} };
	let activeMotion: MotionKind | "lie" = "idle";
	let mood: Mood | undefined;
	let strength = 1;
	const moodPanel = document.getElementById("dog-moods")!;
	const moodWrap = document.getElementById("mood-chips")!;
	const motWrap = document.getElementById("motion-chips")!;
	function selectedMotion() {
		const a = currentAnimal;
		if (mood) return buildMoodMotion(a, mood, strength);
		return activeMotion === "lie"
			? buildLieMotion(a.rest, a.family, a.shoulderHeight)
			: buildMotion(activeMotion, a.rest, a.family, a.shoulderHeight);
	}
	let currentAnimal = makeAnimal(bank, settled(state), { applyPose: false });
	let currentMotion = selectedMotion();
	let eyes: ReturnType<typeof eyelids>;
	let skinGeo: THREE.BufferGeometry | null = null;
	let outGeo: THREE.BufferGeometry | null = null;
	let pieceGeos: Array<{
		geo: THREE.BufferGeometry;
		out?: THREE.BufferGeometry;
		outlineScale: number;
		restAt: Float32Array;
		of: Uint8Array;
		hold: Uint8Array;
		index: Uint32Array;
	}> = [];
	let disposables: Array<{ dispose: () => void }> = [];

	// Orbit about the actual span of the animal. A fixed target at
	// the hip clips the face as soon as a larger breed is selected.
	function frameAnimal() {
		const box = new THREE.Box3().setFromObject(activeGroup, true);
		if (box.isEmpty()) return;
		const size = box.getSize(new THREE.Vector3());
		const eye = camera.position.clone().sub(controls.target).normalize();
		const halfWidth = Math.hypot(size.x, size.z) * 0.5;
		const halfHeight = size.y * 0.5 + halfWidth * Math.abs(eye.y);
		const tangent = Math.tan((camera.fov * Math.PI) / 360);
		const distance = Math.max(
			halfWidth / Math.sin(Math.atan(tangent * camera.aspect)),
			halfHeight / tangent + halfWidth * 0.45,
		);
		box.getCenter(controls.target);
		camera.position.copy(controls.target).addScaledVector(eye, distance * 1.13);
		controls.update();
	}
	function resize() {
		const w = Math.max(1, viewport.clientWidth);
		const h = viewport.clientHeight;
		renderer.setSize(w, h, false);
		camera.aspect = w / Math.max(1, h);
		camera.updateProjectionMatrix();
		frameAnimal();
	}
	window.addEventListener("resize", resize);
	resize();

	function rebuild(fit = false) {
		const t0 = performance.now();
		for (const d of disposables) d.dispose();
		disposables = [];
		scene.remove(activeGroup);
		activeGroup = new THREE.Group();
		pieceGeos = [];

		const s = settled(state);
		currentAnimal = makeAnimal(bank, s, { applyPose: false });
		currentMotion = selectedMotion();
		eyes = eyelids(currentAnimal);

		const family = bank.families[currentAnimal.family];
		const lenZ = Math.max(
			0.2,
			currentAnimal.rest.tail[8 * 3 + 2]! - currentAnimal.rest.head[1 * 3 + 2]!,
		);
		const rgba = paintAnimalTexture(
			family,
			s,
			lenZ / currentAnimal.shoulderHeight,
			512,
		);
		const tex = new THREE.DataTexture(rgba, 512, 512, THREE.RGBAFormat);
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.flipY = false;
		tex.needsUpdate = true;
		disposables.push(tex);

		const allIdx = new Uint32Array(
			currentAnimal.skin.length + currentAnimal.eye.length,
		);
		allIdx.set(currentAnimal.skin, 0);
		allIdx.set(currentAnimal.eye, currentAnimal.skin.length);
		skinGeo = new THREE.BufferGeometry();
		skinGeo.setAttribute(
			"position",
			new THREE.BufferAttribute(currentAnimal.at.slice(), 3),
		);
		skinGeo.setAttribute(
			"normal",
			new THREE.BufferAttribute(currentAnimal.normal.slice(), 3),
		);
		skinGeo.setAttribute("uv", new THREE.BufferAttribute(currentAnimal.uv, 2));
		skinGeo.setIndex(new THREE.BufferAttribute(allIdx, 1));
		disposables.push(skinGeo);

		const mat = new THREE.MeshToonMaterial({ gradientMap: gradient, map: tex });
		disposables.push(mat);
		activeGroup.add(new THREE.Mesh(skinGeo, mat));

		const lw = outlineWidthFor(currentAnimal.shoulderHeight);
		outGeo = buildOutlineGeometry(
			currentAnimal.at,
			currentAnimal.normal,
			allIdx,
			lw,
		);
		const outMat = new THREE.MeshBasicMaterial({
			color: ANIMAL_OUTLINE_COLOUR,
			side: THREE.BackSide,
		});
		disposables.push(outGeo, outMat);
		activeGroup.add(new THREE.Mesh(outGeo, outMat));

		for (const p of currentAnimal.pieces) {
			const c = document.createElement("canvas");
			c.width = p.art.width;
			c.height = p.art.height;
			p.art.draw(c.getContext("2d")!);
			const pTex = new THREE.CanvasTexture(c);
			pTex.colorSpace = THREE.SRGBColorSpace;
			disposables.push(pTex);
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.BufferAttribute(p.at.slice(), 3));
			g.setAttribute("normal", new THREE.BufferAttribute(p.normal.slice(), 3));
			g.setAttribute("uv", new THREE.BufferAttribute(p.uv, 2));
			g.setIndex(new THREE.BufferAttribute(p.index, 1));
			disposables.push(g);
			const pm = new THREE.MeshToonMaterial({
				gradientMap: gradient,
				map: pTex,
				side: p.thin ? THREE.DoubleSide : THREE.FrontSide,
			});
			disposables.push(pm);
			activeGroup.add(new THREE.Mesh(g, pm));
			let po: THREE.BufferGeometry | undefined;
			const pScale = p.thin ? 0 : (p.outlineScale ?? 0.78);
			if (pScale > 0) {
				po = buildOutlineGeometry(p.at, p.normal, p.index, lw * pScale);
				disposables.push(po);
				activeGroup.add(new THREE.Mesh(po, outMat));
			}
			pieceGeos.push({
				geo: g,
				out: po,
				outlineScale: pScale,
				restAt: p.at,
				of: p.of,
				hold: p.hold,
				index: p.index,
			});
		}

		scene.add(activeGroup);
		for (const button of colours.querySelectorAll("button")) {
			const selected =
				button.dataset.base === s.coat.baseColour &&
				button.dataset.sub === s.coat.subColour;
			button.setAttribute("aria-pressed", String(selected));
		}
		const H = currentAnimal.shoulderHeight;
		if (fit) frameAnimal();
		hud.textContent = `${SPECIES_PRESETS[s.species]?.label ?? s.species} | H=${H.toFixed(2)}m | 形状=${currentAnimal.ms.toFixed(1)}ms 更新=${(performance.now() - t0).toFixed(1)}ms`;
	}

	function showColours(species: string) {
		colours.replaceChildren();
		const palette = SPECIES_PRESETS[species]!.altColours;
		for (const [baseColour, subColour] of palette) {
			const button = document.createElement("button");
			button.dataset.base = baseColour;
			button.dataset.sub = subColour;
			button.title = "主色 " + baseColour + "・副色 " + subColour;
			button.setAttribute("aria-label", button.title);
			button.style.background =
				"linear-gradient(115deg," + baseColour + " 64%," + subColour + " 64%)";
			button.onclick = () => {
				state.coat = { ...state.coat, baseColour, subColour };
				(document.getElementById("col-base") as HTMLInputElement).value =
					baseColour;
				(document.getElementById("col-sub") as HTMLInputElement).value =
					subColour;
				rebuild();
			};
			colours.appendChild(button);
		}
	}
	function syncUI() {
		const s = settled(state);
		moodPanel.hidden =
			s.family !== "carnivore" || ["cat", "lion", "tiger"].includes(s.species);
		if (moodPanel.hidden) mood = undefined;
		syncMotionButtons();
		document
			.querySelectorAll<HTMLButtonElement>("#species-chips button")
			.forEach((b) => {
				b.classList.toggle("active", b.dataset.sp === s.species);
			});
		showColours(s.species);
		const mixSel = document.getElementById("mix-with") as HTMLSelectElement;
		mixSel.innerHTML =
			`<option value="">なし</option>` +
			ALL_SPECIES_NAMES.filter(
				(n) => SPECIES_PRESETS[n]!.family === s.family && n !== s.species,
			)
				.map(
					(n) =>
						`<option value="${n}" ${n === s.mixWith ? "selected" : ""}>${SPECIES_PRESETS[n]!.label}</option>`,
				)
				.join("");
		(document.getElementById("mix-amt") as HTMLInputElement).value = String(
			s.mixAmount,
		);
		(document.getElementById("shoulder") as HTMLInputElement).value = String(
			s.shoulderHeight,
		);
		(document.getElementById("sex") as HTMLInputElement).value = String(s.sex);
		(document.getElementById("age") as HTMLInputElement).value = String(s.age);
		(document.getElementById("coat-kind") as HTMLSelectElement).value =
			s.coat.kind;
		(document.getElementById("pattern") as HTMLSelectElement).value =
			s.coat.pattern;
		(document.getElementById("pupil") as HTMLSelectElement).value =
			s.look.pupil;
		(document.getElementById("col-base") as HTMLInputElement).value =
			s.coat.baseColour;
		(document.getElementById("col-sub") as HTMLInputElement).value =
			s.coat.subColour;
		(document.getElementById("col-acc") as HTMLInputElement).value =
			s.coat.accentColour;
		(document.getElementById("horn-kind") as HTMLSelectElement).value =
			s.horns.kind;
		(document.getElementById("horn-amt") as HTMLInputElement).value = String(
			s.horns.amount,
		);
		(document.getElementById("mane") as HTMLInputElement).value = String(
			s.coat.mane,
		);
		(document.getElementById("ruff") as HTMLInputElement).value = String(
			s.coat.ruff,
		);
		(document.getElementById("wool") as HTMLInputElement).value = String(
			s.coat.wool,
		);
		(document.getElementById("beard") as HTMLInputElement).value = String(
			s.coat.beard,
		);
		(document.getElementById("tail-bush") as HTMLInputElement).value = String(
			s.tail.bushiness,
		);
		for (const k of Object.keys(ALL_DIAL_BOUNDS)) {
			const el = document.getElementById(
				`dial-${k}`,
			) as HTMLInputElement | null;
			if (el) el.value = String(state.dials?.[k] ?? 0);
		}
	}

	// Build UI controls
	document.getElementById("species-count")!.textContent = String(
		ALL_SPECIES_NAMES.length,
	);
	const spWrap = document.getElementById("species-chips")!;
	for (const name of ALL_SPECIES_NAMES) {
		const b = document.createElement("button");
		b.className = "chip";
		b.dataset.sp = name;
		b.textContent = SPECIES_PRESETS[name]!.label;
		b.onclick = () => {
			state = { species: name, seed: state.seed ?? 12, dials: {} };
			syncUI();
			rebuild(true);
		};
		spWrap.appendChild(b);
	}
	function syncMotionButtons() {
		for (const b of document.querySelectorAll<HTMLButtonElement>(
			"#motion-chips button, #mood-chips button",
		)) {
			const active = b.value === (mood ?? activeMotion);
			b.classList.toggle("active", active);
			b.setAttribute("aria-pressed", String(active));
		}
	}
	function motionButton(
		parent: HTMLElement,
		name: string,
		label: string,
		select: () => void,
	) {
		const b = document.createElement("button");
		b.className = "chip";
		b.value = name;
		b.textContent = label;
		b.onclick = () => {
			select();
			currentMotion = selectedMotion();
			syncMotionButtons();
		};
		parent.appendChild(b);
	}
	for (const m of [...MOTION_KINDS, "lie"] as const) {
		motionButton(motWrap, m, m, () => {
			activeMotion = m;
			mood = undefined;
		});
	}
	for (const m of moods) {
		motionButton(moodWrap, m, moodLabels[m], () => {
			mood = m;
		});
	}
	const intensity = document.getElementById(
		"mood-strength",
	) as HTMLInputElement;
	intensity.oninput = () => {
		strength = intensity.valueAsNumber / 100;
		document.getElementById("mood-level")!.textContent = intensity.value + "%";
		mood ??= "joy";
		currentMotion = selectedMotion();
		syncMotionButtons();
	};
	const fillSel = (id: string, list: readonly string[]) => {
		const el = document.getElementById(id) as HTMLSelectElement;
		el.innerHTML = list
			.map((x) => `<option value="${x}">${x}</option>`)
			.join("");
	};
	const kinds = document.getElementById("coat-kind") as HTMLSelectElement;
	const kindNames = {
		smooth: "短毛",
		double: "ダブルコート",
		long: "長毛",
		curly: "巻き毛",
	};
	for (const kind of COAT_KINDS) kinds.add(new Option(kindNames[kind], kind));
	fillSel("pattern", COAT_PATTERNS);
	fillSel("pupil", PUPIL_SHAPES);
	fillSel("horn-kind", HORN_KINDS);

	const dialsWrap = document.getElementById("dials")!;
	for (const [k, b] of Object.entries(ALL_DIAL_BOUNDS)) {
		const lab = document.createElement("label");
		lab.innerHTML = `<span>${b.label}</span><input id="dial-${k}" type="range" min="${b.min}" max="${b.max}" step="0.05" value="0">`;
		lab.querySelector("input")!.oninput = (ev) => {
			state.dials = {
				...state.dials,
				[k]: Number((ev.target as HTMLInputElement).value),
			};
			rebuild();
		};
		dialsWrap.appendChild(lab);
	}

	const bind = (id: string, fn: (val: string) => void) => {
		const el = document.getElementById(id) as
			HTMLInputElement | HTMLSelectElement;
		el.oninput = () => {
			fn(el.value);
			rebuild(id === "shoulder" || id === "mix-amt");
		};
	};
	bind("mix-with", (v) => {
		state.mixWith = v || undefined;
	});
	bind("mix-amt", (v) => {
		state.mixAmount = Number(v);
	});
	bind("shoulder", (v) => {
		state.shoulderHeight = Number(v);
	});
	bind("sex", (v) => {
		state.sex = Number(v);
	});
	bind("age", (v) => {
		state.age = Number(v);
	});
	bind("coat-kind", (v) => {
		const kind = COAT_KINDS.find((kind) => kind === v);
		if (kind) state.coat = { ...state.coat, kind };
	});
	bind("pattern", (v) => {
		state.coat = { ...state.coat, pattern: v as never };
	});
	bind("pupil", (v) => {
		state.look = { ...state.look, pupil: v as never };
	});
	bind("col-base", (v) => {
		state.coat = { ...state.coat, baseColour: v };
	});
	bind("col-sub", (v) => {
		state.coat = { ...state.coat, subColour: v };
	});
	bind("col-acc", (v) => {
		state.coat = { ...state.coat, accentColour: v };
	});
	bind("horn-kind", (v) => {
		state.horns = { ...state.horns, kind: v as never };
	});
	bind("horn-amt", (v) => {
		state.horns = { ...state.horns, amount: Number(v) };
	});
	bind("mane", (v) => {
		state.coat = { ...state.coat, mane: Number(v) };
	});
	bind("ruff", (v) => {
		state.coat = { ...state.coat, ruff: Number(v) };
	});
	bind("wool", (v) => {
		state.coat = { ...state.coat, wool: Number(v) };
	});
	bind("beard", (v) => {
		state.coat = { ...state.coat, beard: Number(v) };
	});
	bind("tail-bush", (v) => {
		state.tail = { ...state.tail, bushiness: Number(v) };
	});

	document.getElementById("btn-rand")!.onclick = () => {
		const seed = Math.floor(Math.random() * 99999);
		const sp = ALL_SPECIES_NAMES[seed % ALL_SPECIES_NAMES.length]!;
		const v = another(sp, seed);
		state = {
			species: v.species,
			seed: v.seed,
			shoulderHeight: v.shoulderHeight,
			dials: v.dials,
			coat: { baseColour: v.baseColour, subColour: v.subColour },
		};
		syncUI();
		rebuild(true);
	};
	document.getElementById("btn-reset")!.onclick = () => {
		state = { species: state.species ?? "shiba", seed: 12, dials: {} };
		syncUI();
		rebuild(true);
	};
	document.getElementById("btn-json")!.onclick = () => {
		const blob = new Blob([JSON.stringify(settled(state), null, 2)], {
			type: "application/json",
		});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${state.species ?? "animal"}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};
	const fileJson = document.getElementById("file-json") as HTMLInputElement;
	document.getElementById("btn-load")!.onclick = () => {
		fileJson.value = "";
		fileJson.click();
	};
	fileJson.onchange = async () => {
		const file = fileJson.files?.[0];
		if (!file) return;
		try {
			const parsed: unknown = JSON.parse(await file.text());
			state = understood(parsed as AskedAnimal);
			syncUI();
			rebuild(true);
		} catch {
			hud.textContent = "JSON 読み込みエラー（形式を確認してください）";
		}
	};
	async function saveGlb(includeMoods: boolean) {
		hud.textContent = "GLB 書き出し中…";
		const animal = currentAnimal;
		const extra = includeMoods
			? moods.map((name) => buildMoodMotion(animal, name, strength))
			: [];
		const bytes = await exportAnimalGlb(bank, animal, false, extra);
		const blob = new Blob([new Uint8Array(bytes)], {
			type: "model/gltf-binary",
		});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${animal.species}${includeMoods ? "-moods" : ""}.glb`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
		hud.textContent = `GLB 書出完了 (${(bytes.length / 1024).toFixed(0)} KB)`;
	}
	document.getElementById("btn-glb")!.onclick = () => saveGlb(false);
	document.getElementById("btn-moods")!.onclick = () => saveGlb(true);

	syncUI();
	rebuild(true);
	console.log(
		`[creator] ready in ${(performance.now() - tStart).toFixed(0)} ms`,
	);

	const clock = new THREE.Clock();
	let phase = 0;
	function frame() {
		requestAnimationFrame(frame);
		// Keep the same point in a step while its duration is edited.
		phase = (phase + clock.getDelta() / currentMotion.seconds) % 1;
		const st = currentMotion.at(phase * currentMotion.seconds);
		const fk = rotateBoneChain(currentAnimal.rest, st.rotations);
		if (skinGeo && outGeo) {
			eyes.close(0, undefined, st.expression);
			const posed = applyAffineLBS(
				eyes.at,
				currentAnimal.of,
				currentAnimal.hold,
				fk.matrices,
			);
			const family = bank.families[currentAnimal.family];
			if (!mood && (activeMotion === "sit" || activeMotion === "lie"))
				settleSkin(family, currentAnimal, posed, st.rootOffsetY);
			else if (st.walking || st.bow)
				settleSkin(
					family,
					currentAnimal,
					posed,
					st.rootOffsetY,
					Math.max(0.2 * (st.walking ?? 0), 0.77 * (st.bow ?? 0)),
				);
			const nrm = facing(posed, skinGeo.index!.array, family.same);
			const nAttr = skinGeo.getAttribute("normal") as THREE.BufferAttribute;
			nAttr.set(nrm);
			nAttr.needsUpdate = true;
			const posAttr = skinGeo.getAttribute("position") as THREE.BufferAttribute;
			const outAttr = outGeo.getAttribute("position") as THREE.BufferAttribute;
			const lw = outlineWidthFor(currentAnimal.shoulderHeight);
			for (let v = 0; v < posed.length / 3; v++) {
				const x = posed[v * 3]!;
				const y = posed[v * 3 + 1]! + st.rootOffsetY;
				const z = posed[v * 3 + 2]!;
				posAttr.setXYZ(v, x, y, z);
				outAttr.setXYZ(
					v,
					x + nrm[v * 3]! * lw,
					y + nrm[v * 3 + 1]! * lw,
					z + nrm[v * 3 + 2]! * lw,
				);
			}
			posAttr.needsUpdate = true;
			outAttr.needsUpdate = true;
		}
		for (const pg of pieceGeos) {
			const pPos = applyAffineLBS(
				eyes.detail(pg.restAt),
				pg.of,
				pg.hold,
				fk.matrices,
			);
			const pa = pg.geo.getAttribute("position") as THREE.BufferAttribute;
			for (let v = 0; v < pPos.length / 3; v++) {
				pa.setXYZ(
					v,
					pPos[v * 3]!,
					pPos[v * 3 + 1]! + st.rootOffsetY,
					pPos[v * 3 + 2]!,
				);
			}
			pa.needsUpdate = true;
			pg.geo.computeVertexNormals();
			if (pg.out && pg.outlineScale > 0) {
				const oa = pg.out.getAttribute("position") as THREE.BufferAttribute;
				const lw =
					outlineWidthFor(currentAnimal.shoulderHeight) * pg.outlineScale;
				const pn = pg.geo.getAttribute("normal") as THREE.BufferAttribute;
				for (let v = 0; v < pPos.length / 3; v++) {
					oa.setXYZ(
						v,
						pPos[v * 3]! + pn.getX(v) * lw,
						pPos[v * 3 + 1]! + st.rootOffsetY + pn.getY(v) * lw,
						pPos[v * 3 + 2]! + pn.getZ(v) * lw,
					);
				}
				oa.needsUpdate = true;
			}
		}
		controls.update();
		renderer.render(scene, camera);
	}
	frame();
}

void main();
