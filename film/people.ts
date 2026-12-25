import { readModel } from "../scripts/people/model";
export async function people() {
	const data = await fetch(
		new URL("../scripts/people/people.bin", import.meta.url),
	);
	if (!data.ok) throw new Error("人物のデータを読み込めません。");
	return readModel(new Uint8Array(await data.arrayBuffer()));
}
