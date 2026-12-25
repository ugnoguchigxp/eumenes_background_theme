/** The page on which people grade works: one file that opens from the disk and asks nothing of anywhere. */

/** The key of each work is kept with what is said of it. */
export type Rating = {
	key: string;
	name: string;
	/** 1 to 5; nothing, if none has been given. */
	score: number | null;
	note: string;
};

export function sheetOf(
	works: readonly {
		key: string;
		name: string;
		title: string;
		text: string;
		/** The sheet of its pictures, as a WebP file. */
		picture: Uint8Array;
	}[],
): string {
	const sections = works.map(
		(
			{ key, name, title, text, picture },
			i,
		) => `<section data-key="${Bun.escapeHTML(key)}" data-name="${Bun.escapeHTML(name)}">
<h2>${i + 1}. ${Bun.escapeHTML(title)}</h2>
<p>頼み：${Bun.escapeHTML(text)}</p>
<img src="data:image/webp;base64,${Buffer.from(picture).toString("base64")}" alt="">
<fieldset><legend>点（1 悪い ～ 5 良い）</legend>${[1, 2, 3, 4, 5]
			.map(
				(score) =>
					`<label><input type="radio" name="score-${i}" value="${score}"> ${score}</label>`,
			)
			.join("")}</fieldset>
<label class="note">一言 <input type="text"></label>
</section>`,
	);
	return `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width">
<title>作品の採点</title>
<style>
body{margin:0 auto;padding:20px;max-width:1500px;background:#f4f3ef;color:#222;font:16px/1.7 system-ui}
section{margin:0 0 40px;padding:16px;background:#fff;border:1px solid #ccc;border-radius:8px}
h2{margin:0;font-size:20px}
img{display:block;max-width:100%;height:auto;border:1px solid #ddd}
fieldset{margin:12px 0;border:0;padding:0}
fieldset label{display:inline-block;padding:4px 18px 4px 0;font-size:20px}
.note{display:flex;gap:10px;align-items:center}
.note input{flex:1;font:inherit;padding:4px 8px}
button{font:inherit;padding:8px 20px}
textarea{display:block;width:100%;height:14em;margin-top:12px;box-sizing:border-box}
</style>
<h1>作品の採点（${works.length}本）</h1>
<p>絵は組ごとに1枚で、左上から右へ順に並びます。作品ごとに5段階の点と一言を書いてください。終わったら一番下のボタンで結果を写し取り、<code>verification-reports/judge/people.json</code> に保存してください。画面を閉じると、入れた内容は残りません。</p>
${sections.join("\n")}
<button id="copy">結果を JSON で写し取る</button> <span id="state"></span>
<textarea id="out" readonly aria-label="結果の JSON"></textarea>
<script>
const element = (id) => document.getElementById(id);
element("copy").addEventListener("click", () => {
	const ratings = [...document.querySelectorAll("section")].map((section) => {
		const chosen = section.querySelector("input:checked");
		return {
			key: section.dataset.key,
			name: section.dataset.name,
			score: chosen ? Number(chosen.value) : null,
			note: section.querySelector('input[type="text"]').value,
		};
	});
	const out = element("out");
	out.value = JSON.stringify({ ratings }, null, "\\t");
	out.select();
	const left = ratings.filter(({ score }) => score === null).length;
	navigator.clipboard.writeText(out.value).then(
		() => (element("state").textContent = "写し取りました（点の無い作品 " + left + "本）"),
		() => (element("state").textContent = "写し取れませんでした。下の欄の内容をコピーしてください。"),
	);
});
</script>
</html>
`;
}
