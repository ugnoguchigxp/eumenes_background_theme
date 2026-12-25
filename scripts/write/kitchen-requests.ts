/** What is asked for of the kitchen of today, when it is measured how often a work comes out that can be played. */
import type { Request } from "./requests";

const asked: Omit<Request, "stage">[] = [
	{
		name: "kitchen-morning-coffee",
		kind: "plain",
		text: "朝の台所で、夫婦がコーヒーを飲みながら、今日の予定を話す場面をお願いします。",
		uses: ["drink"],
		wants: { prop: "mug", values: { drink: "coffee" } },
	},
	{
		name: "kitchen-how-to-tea",
		kind: "plain",
		text: "お茶のいれ方を、一人で順番に見せてください。お湯をわかして、湯のみに注いで、最後に飲むところまで。",
		uses: ["turn-on", "pour", "drink"],
	},
	{
		name: "kitchen-turn-off-the-light",
		kind: "plain",
		text: "夜の台所。お母さんが最後に電気を消して、おやすみと言って終わる場面。",
		needs: ["say"],
		uses: ["turn-off"],
	},
	{
		name: "kitchen-left-running",
		kind: "plain",
		text: "蛇口の水が出しっぱなしになっているのに気づいて、娘が止める。それを見たお父さんが謝る、短い場面。",
		uses: ["turn-off"],
		needs: ["say"],
	},
	{
		name: "kitchen-empty-fridge",
		kind: "plain",
		text: "仕事から帰った若い男の人が冷蔵庫を開けて、ため息をついて閉める。夜の、少しおかしい一人の場面。",
		uses: ["open", "close"],
	},
	{
		name: "kitchen-milk",
		kind: "plain",
		text: "おばあさんが、遊びに来た孫にカップで牛乳を注いであげる。孫が飲んで、おかわりを頼む。",
		uses: ["pour", "drink"],
		wants: { prop: "milk" },
	},
	{
		name: "kitchen-cut-the-apple",
		kind: "plain",
		text: "りんごを包丁で切るところを見せて、切るときの注意をひとこと言う料理教室の場面。",
		uses: ["cut"],
		wants: { prop: "apple" },
	},
	{
		name: "kitchen-lay-the-table",
		kind: "plain",
		text: "二人で食卓に皿とパンを並べて、朝ご飯の支度をする場面。",
		needs: ["putDown"],
		wants: { prop: "plate" },
	},
	{
		name: "kitchen-phone-call",
		kind: "plain",
		text: "夕方の台所で、母が料理の途中に電話を取る。遠くに住む息子からで、うれしそうに話す。",
		uses: ["call"],
		wants: { prop: "phone" },
	},
	{
		name: "kitchen-forgot-the-fire",
		kind: "plain",
		text: "火をつけたまま話に夢中になっていた姉に、弟が気づいて、あわててこんろの火を止める。",
		uses: ["turn-off"],
		needs: ["say"],
	},
	{
		name: "kitchen-hand-over-the-cup",
		kind: "plain",
		text: "落ち込んでいる友だちに、お茶を注いだカップを手渡して、なぐさめる場面。",
		needs: ["give", "say"],
		uses: ["pour"],
	},
	{
		name: "kitchen-midnight-snack",
		kind: "plain",
		text: "真夜中。電気の消えた台所に兄が忍び込んで、パンを一枚取ったところを、電気をつけた妹に見つかる。",
		uses: ["turn-on"],
		wants: { prop: "bread" },
	},
	{
		name: "kitchen-wash-hands",
		kind: "plain",
		text: "5歳の子に見せる、手の洗い方。蛇口をひねって、洗って、止めるまで。やさしい言葉で。",
		uses: ["turn-on", "wash", "turn-off"],
	},
	{
		name: "kitchen-roommates",
		kind: "plain",
		text: "同居している二人が、冷蔵庫のプリンを食べたのはどっちかで言い合いになる。最後は笑って終わる。",
		needs: ["say", "feel"],
	},
	{
		name: "kitchen-rainy-day",
		kind: "plain",
		text: "雨の日の台所。おじいさんが一人で湯をわかして、湯のみのお茶を飲みながら、亡くなった妻に話しかける。",
		uses: ["drink"],
		weather: "rain",
	},
	{
		name: "kitchen-tidy-up",
		kind: "plain",
		text: "食卓に出したままの牛乳とコーヒーの缶を、父と娘で調理台へ片づける。",
		needs: ["pickUp", "putDown", "walk"],
		wants: { prop: "coffee-tin" },
	},
	{
		name: "kitchen-first-coffee",
		kind: "plain",
		text: "高校生の娘が、生まれて初めてコーヒーを飲んで、苦さに驚く。父が笑う。",
		uses: ["drink"],
		needs: ["feel"],
	},
	{
		name: "kitchen-two-cups",
		kind: "plain",
		text: "やかんのお茶を、二つのカップに順に注いで、二人でいっしょに飲む。せりふは少なめに。",
		uses: ["pour", "drink"],
	},
	{
		name: "kitchen-curry",
		kind: "lacks",
		text: "台所でお父さんが鍋でカレーを作って、家族三人が食卓に座って食べる場面。",
		needs: ["say"],
	},
	{
		name: "kitchen-dishes",
		kind: "lacks",
		text: "夕食のあと、夫が皿をスポンジで洗って、妻がふきんで拭いて棚にしまう。",
		uses: ["wash", "wipe"],
		needs: ["say"],
	},
];

export const kitchenRequests: Request[] = asked.map((one) => ({
	...one,
	stage: "kitchen",
}));
