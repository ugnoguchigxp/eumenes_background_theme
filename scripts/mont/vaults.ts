/**
 * The vaults of the abbey's halls, from the algorithm that anyone may use (../../src/algorithms/vault): ./rooms.py asks for
 * them, a list of `{vault, seed}` or `{arch}` in a file, and reads what they are like from another.
 *   bun scripts/mont/vaults.ts asked.json made.json
 */
import { arch, vault, type Arch, type Vault } from "../../src/algorithms/vault";

type Asked = { vault: Vault; seed: number } | { arch: Arch };
const [asked, made] = process.argv.slice(2) as [string, string];
const wanted = (await Bun.file(asked).json()) as Asked[];
await Bun.write(
	made,
	JSON.stringify(
		wanted.map((one) => {
			const mesh = "vault" in one ? vault(one.vault, one.seed) : arch(one.arch);
			return {
				at: Array.from(mesh.position, (v) => Math.round(v * 1e4) / 1e4),
				uv: Array.from(mesh.uv!, (v) => Math.round(v * 1e3) / 1e3),
				part: Array.from(mesh.extra.part!.data),
				index: Array.from(mesh.index),
			};
		}),
	),
);
