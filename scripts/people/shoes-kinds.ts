/** The kinds of footwear: what each is for, and the numbers it is made of. */
import type { Choice } from "./wear";

export type Use = "formal" | "casual" | "work" | "sport";
export interface Footwear extends Choice {
	/** What it is worn to. */
	wear: Use[];
	/** Usually women -1, men 1, both 0. */
	sex: -1 | 0 | 1;
	/** Colours that suit it, and ones for soles and trimmings. */
	colours: string[];
	trims: string[];
}

export interface Shape {
	/** How thick the sole is. */
	lift: number;
	/** How far the sole stands out round the upper. */
	welt: number;
	/** How far past the toes it reaches, and how high the toe box stands. */
	toe: number;
	box: number;
	/** Of the toe's outline: 2 pointed, 3 blunt. */
	blunt: number;
	/** How high the opening's edge stands at the back, the sides and the front. */
	collar: [number, number, number];
	/** Where the opening ends, ahead of the ankle. */
	open: number;
	/** The shaft's top above the floor; "tall" reaches to under the knee. */
	shaft?: number | "tall";
	/** How far the underside is raised before the heel. */
	notch: number;
	tongue?: boolean;
	/** How far a boot's leg stands off the shin. */
	room?: number;
	/** Its laces are tied in a bow. */
	bow?: boolean;
	/** How often socks show with it. */
	socks: number;
}

const darks = ["#2b2826", "#3f2e25", "#5a3a28", "#7a5136"];
const soft = ["#3a3b40", "#5d6472", "#7b4a48", "#6e7560", "#b7a58c", "#d9d3c6"];
const gum = ["#e4ded2", "#d9d3c6", "#b99a72", "#4a4643"];

export const footwear: (Footwear & {
	shape?: Shape;
	/** Straps instead of an upper, or two cords from between the toes. */
	straps?: "bands" | "cords";
})[] = [
	{
		name: "none",
		label: "はだし",
		wear: ["casual"],
		sex: 0,
		colours: [],
		trims: [],
	},
	{
		name: "sneakers",
		label: "スニーカー",
		wear: ["casual", "sport"],
		sex: 0,
		colours: ["#e6e2d8", "#cfc8ba", "#3a3b40", "#5d6472", "#7b4a48", "#6e7560"],
		trims: gum,
		shape: {
			lift: 0.0222,
			welt: 0.004,
			toe: 0.007,
			box: 0.0369,
			blunt: 2.4,
			collar: [0.092, 0.073, 0.082],
			open: 0.062,
			notch: 0,
			tongue: true,
			bow: true,
			socks: 0.7,
		},
	},
	{
		name: "runners",
		label: "ランニングシューズ",
		wear: ["sport", "casual"],
		sex: 0,
		colours: ["#c9c8c6", "#8e9196", "#e2ded6", "#43464d", "#5a7080", "#8a5a56"],
		trims: ["#e6e2da", "#d5d0c6", "#8b8d92"],
		shape: {
			lift: 0.0252,
			welt: 0.0055,
			toe: 0.014,
			box: 0.0405,
			blunt: 2.4,
			collar: [0.096, 0.074, 0.086],
			open: 0.062,
			notch: 0.004,
			tongue: true,
			bow: true,
			socks: 0.9,
		},
	},
	{
		name: "leather",
		label: "革靴",
		wear: ["formal", "work"],
		sex: 1,
		colours: darks,
		trims: ["#2a2321", "#4a372b"],
		shape: {
			lift: 0.0155,
			welt: 0.0022,
			toe: 0.036,
			box: 0.027,
			blunt: 2,
			collar: [0.078, 0.064, 0.074],
			open: 0.07,
			notch: 0.013,
			bow: true,
			socks: 1,
		},
	},
	{
		name: "loafers",
		label: "ローファー",
		wear: ["formal", "casual"],
		sex: 0,
		colours: ["#6b3434", "#2b2826", "#7a5136", "#3f4a5c", "#5a3a28"],
		trims: ["#2a2321", "#5a4334", "#b99a72"],
		shape: {
			lift: 0.0111,
			welt: 0.0028,
			toe: 0.014,
			box: 0.0288,
			blunt: 2.25,
			collar: [0.066, 0.045, 0.064],
			open: 0.082,
			notch: 0.009,
			socks: 0.4,
		},
	},
	{
		name: "ankleBoots",
		label: "ショートブーツ",
		wear: ["casual", "formal"],
		sex: 0,
		colours: ["#3f2e25", "#2b2826", "#8a5a32", "#6b3434", "#5c5a52"],
		trims: ["#2a2321", "#4a372b", "#8a6a48"],
		shape: {
			lift: 0.0326,
			welt: 0.0028,
			toe: 0.02,
			box: 0.0333,
			blunt: 2.05,
			collar: [0.098, 0.092, 0.1],
			open: 0.058,
			shaft: 0.185,
			room: 0.007,
			notch: 0.031,
			socks: 0,
		},
	},
	{
		name: "workBoots",
		label: "ワークブーツ",
		wear: ["work", "casual"],
		sex: 0,
		colours: ["#a8743a", "#8a5a32", "#5a3a28", "#2b2826", "#6a6453"],
		trims: ["#c9b48c", "#3a302a", "#e0d6c0"],
		shape: {
			lift: 0.0266,
			welt: 0.007,
			toe: 0.016,
			box: 0.0396,
			blunt: 2.3,
			collar: [0.1, 0.094, 0.104],
			open: 0.058,
			shaft: 0.225,
			room: 0.008,
			notch: 0.007,
			tongue: true,
			bow: true,
			socks: 0,
		},
	},
	{
		name: "tallBoots",
		label: "ロングブーツ",
		wear: ["casual", "formal"],
		sex: -1,
		colours: ["#2b2826", "#3f2e25", "#6b3434", "#8a5a32", "#4a4643"],
		trims: ["#2a2321", "#4a372b"],
		shape: {
			lift: 0.0281,
			welt: 0.0022,
			toe: 0.02,
			box: 0.0324,
			blunt: 2.05,
			collar: [0.098, 0.092, 0.1],
			open: 0.058,
			shaft: "tall",
			room: 0.009,
			notch: 0.024,
			socks: 0,
		},
	},
	{
		name: "flats",
		label: "パンプス",
		wear: ["formal", "casual"],
		sex: -1,
		colours: ["#8e3f42", "#2b2826", "#b08a78", "#4b5570", "#6b4a3a"],
		trims: ["#2a2321", "#7a5a46"],
		shape: {
			lift: 0.0222,
			welt: 0.0008,
			toe: 0.02,
			box: 0.0198,
			blunt: 1.95,
			collar: [0.064, 0.035, 0.036],
			open: 0.126,
			notch: 0.024,
			socks: 0,
		},
	},
	{
		name: "sandals",
		label: "サンダル",
		wear: ["casual"],
		sex: 0,
		colours: ["#8a5a32", "#6b4430", "#3a302a", "#a98660", "#4a4a4e"],
		trims: ["#c9b48c", "#4a372b", "#8a6a48"],
		straps: "bands",
		shape: {
			lift: 0.0163,
			welt: 0.001,
			toe: 0.004,
			box: 0.027,
			blunt: 2.6,
			collar: [0.03, 0.03, 0.03],
			open: 0.06,
			notch: 0.003,
			socks: 0.25,
		},
	},
	{
		name: "slipOns",
		label: "スリッポン",
		wear: ["casual", "work"],
		sex: 0,
		colours: soft,
		trims: ["#e4ded2", "#d9d3c6", "#b99a72"],
		shape: {
			lift: 0.0141,
			welt: 0.0025,
			toe: 0.007,
			box: 0.036,
			blunt: 2.6,
			collar: [0.076, 0.062, 0.072],
			open: 0.072,
			notch: 0,
			socks: 0.5,
		},
	},
	{
		name: "zori",
		label: "草履",
		wear: ["casual"],
		sex: 0,
		colours: ["#7d4a4c", "#46566f", "#4d3b33", "#6d6a55", "#5b5560"],
		trims: ["#c6b488", "#b8a57a", "#a8926a"],
		straps: "cords",
		shape: {
			lift: 0.0148,
			welt: 0.006,
			toe: 0.006,
			box: 0.027,
			blunt: 2.7,
			collar: [0.03, 0.03, 0.03],
			open: 0.06,
			notch: 0,
			socks: 0.3,
		},
	},
];
