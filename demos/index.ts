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
		id: "line-categorical",
		title: "Category x-axis",
		description:
			"The default: points move along the y-axis. Categories cannot be dragged.",
		category: "Line",
		load: () => import("./line-categorical"),
	},
	{
		id: "line-linear",
		title: "Linear x-axis",
		description: "With `dragX: true`, points move along both axes.",
		category: "Line",
		load: () => import("./line-linear"),
	},
	{
		id: "line-parsing",
		title: "Custom keys",
		description:
			"Object data points with the keys of the Chart.js `parsing` option: a drag changes those and keeps the other properties.",
		category: "Line",
		load: () => import("./line-parsing"),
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
			"A custom Chart.js interaction mode picks the highest point at the x position of the cursor.",
		category: "Line",
		load: () => import("./line-linear-custom-interaction"),
	},
	{
		id: "line-zoom",
		title: "With chartjs-plugin-zoom",
		description:
			"A drag that starts on a point moves it. Any other drag is left to chartjs-plugin-zoom, which zooms in. A double click resets the zoom.",
		category: "Line",
		load: () => import("./line-zoom"),
	},
	{
		id: "bar",
		title: "Vertical bars",
		description: "Grab a bar: its end follows the cursor.",
		category: "Bar",
		load: () => import("./bar"),
	},
	{
		id: "bar-horizontal",
		title: "Horizontal bars",
		description:
			"The values are on the x-axis, so the bars need `dragX: true`.",
		category: "Bar",
		load: () => import("./bar-horizontal"),
	},
	{
		id: "bar-stacked",
		title: "Stacked bars",
		description: "Each segment of a stack is resized on its own.",
		category: "Bar",
		load: () => import("./bar-stacked"),
	},
	{
		id: "bar-stacked-horizontal",
		title: "Horizontal stacked bars",
		description: "Needs `dragX: true`, like all horizontal bars.",
		category: "Bar",
		load: () => import("./bar-stacked-horizontal"),
	},
	{
		id: "bar-floating",
		title: "Floating bars",
		description: "A drag moves the end of the bar closer to the cursor.",
		category: "Bar",
		load: () => import("./bar-floating"),
	},
	{
		id: "bar-floating-horizontal",
		title: "Horizontal floating bars",
		description: "Needs `dragX: true`, like all horizontal bars.",
		category: "Bar",
		load: () => import("./bar-floating-horizontal"),
	},
	{
		id: "bar-floating-move",
		title: "Moving floating bars",
		description:
			'With `floatingBarMode: "move"`, a drag moves the whole bar, which keeps its length.',
		category: "Bar",
		load: () => import("./bar-floating-move"),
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
		description: "With `dragX: true`, points move along both axes.",
		category: "Scatter and bubble",
		load: () => import("./scatter"),
	},
	{
		id: "bubble",
		title: "Bubble",
		description: "A bubble moves along both axes. Its radius does not change.",
		category: "Scatter and bubble",
		load: () => import("./bubble"),
	},
	{
		id: "bubble-x-only",
		title: "Bubble, x-axis only",
		description: "`dragY: false` limits dragging to the x-axis.",
		category: "Scatter and bubble",
		load: () => import("./bubble-x-only"),
	},
	{
		id: "radar",
		title: "Radar",
		description:
			"A point moves along its axis, between the bounds of the scale.",
		category: "Radial",
		load: () => import("./radar"),
	},
	{
		id: "polar",
		title: "Polar area",
		description: "A segment is resized by dragging along its centre line.",
		category: "Radial",
		load: () => import("./polar"),
	},
	{
		id: "polar-boundaries",
		title: "Polar area, draggable boundaries",
		description:
			"With `polarArea.dragBoundaries`, the line between two segments can be dragged around the centre.",
		category: "Radial",
		load: () => import("./polar-boundaries"),
	},
	{
		id: "pie",
		title: "Pie",
		description:
			"A drag moves the end of a slice around the centre and changes its value.",
		category: "Pie and doughnut",
		load: () => import("./pie"),
	},
	{
		id: "doughnut",
		title: "Doughnut",
		description: "Each ring is a dataset, and its slices are dragged alike.",
		category: "Pie and doughnut",
		load: () => import("./doughnut"),
	},
];
