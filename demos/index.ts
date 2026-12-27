import type { Chart } from "chart.js";

export type Demo = {
	/** File name of the demo module (`demos/<id>.ts`) and its anchor on the demos page. */
	id: string;
	title: string;
	description: string;
	/** Heading the demo is listed under. */
	category: string;
	// `any`, as charts of different types and data shapes are not assignable to a common `Chart` type
	load: () => Promise<{
		default: (canvas: HTMLCanvasElement) => Chart<any, any>;
	}>;
};

/** Every demo, ordered by category. */
export const demos: Demo[] = [
	{
		id: "line-linear",
		title: "Linear x-axis",
		description: "Points can be dragged along both axes.",
		category: "Line",
		load: () => import("./line-linear"),
	},
	{
		id: "line-categorical",
		title: "Category x-axis",
		description: "Points can be dragged along the y-axis.",
		category: "Line",
		load: () => import("./line-categorical"),
	},
	{
		id: "line-dual-y-axis",
		title: "Two y-axes",
		description: "Each dataset is dragged along its own y-axis.",
		category: "Line",
		load: () => import("./line-dual-y-axis"),
	},
	{
		id: "line-linear-custom-interaction",
		title: "Custom interaction mode",
		description:
			"The point to drag is picked by a custom Chart.js interaction mode.",
		category: "Line",
		load: () => import("./line-linear-custom-interaction"),
	},
	{
		id: "bar",
		title: "Vertical bars",
		description: "Drag the end of a bar to change its value.",
		category: "Bar",
		load: () => import("./bar"),
	},
	{
		id: "bar-horizontal",
		title: "Horizontal bars",
		description: "Bars along the x-axis need dragging enabled for it.",
		category: "Bar",
		load: () => import("./bar-horizontal"),
	},
	{
		id: "bar-stacked",
		title: "Stacked bars",
		description: "Each segment of a stack can be resized.",
		category: "Bar",
		load: () => import("./bar-stacked"),
	},
	{
		id: "bar-stacked-horizontal",
		title: "Horizontal stacked bars",
		description: "Stacked bars along the x-axis.",
		category: "Bar",
		load: () => import("./bar-stacked-horizontal"),
	},
	{
		id: "bar-floating",
		title: "Floating bars",
		description: "Drag either end of a bar to change its range.",
		category: "Bar",
		load: () => import("./bar-floating"),
	},
	{
		id: "bar-floating-horizontal",
		title: "Horizontal floating bars",
		description: "Floating bars along the x-axis.",
		category: "Bar",
		load: () => import("./bar-floating-horizontal"),
	},
	{
		id: "gantt",
		title: "Gantt chart",
		description:
			"Floating bars on a time axis; `onDrag` keeps neighbouring bars adjoining.",
		category: "Bar",
		load: () => import("./gantt"),
	},
	{
		id: "scatter",
		title: "Scatter",
		description: "Points can be dragged along both axes.",
		category: "Scatter & bubble",
		load: () => import("./scatter"),
	},
	{
		id: "bubble",
		title: "Bubble",
		description: "A bubble can be dragged along both axes.",
		category: "Scatter & bubble",
		load: () => import("./bubble"),
	},
	{
		id: "bubble-x-only",
		title: "Bubble, x-axis only",
		description: "Dragging is limited to the x-axis.",
		category: "Scatter & bubble",
		load: () => import("./bubble-x-only"),
	},
	{
		id: "radar",
		title: "Radar",
		description: "Points are dragged along their spoke.",
		category: "Radial",
		load: () => import("./radar"),
	},
	{
		id: "polar",
		title: "Polar area",
		description: "Segments are dragged along their centre line.",
		category: "Radial",
		load: () => import("./polar"),
	},
];
