import { fireEvent } from "@testing-library/dom";

import Chart, {
	type ChartConfiguration,
	type ChartDataset,
	type ChartOptions,
	type ChartType,
	type DefaultDataPoint,
	type Point,
} from "chart.js/auto";

import "chartjs-adapter-date-fns";

import _ from "lodash";
import { afterEach, describe, expect, it, vi } from "vitest";

import ChartJSDragDataPlugin from "../../../src";
import { integrationAllowed } from "../__utils__";
import {
	CHART_CANVAS_SIZE_PX,
	dragBetweenPixels,
	dragDataPoint,
	dragThroughPixels,
	fireTouchEvent,
	getDataPointPixelPosition,
	makeCanvasMeasurable,
} from "../__utils__/drag";

/**
 * Precision (in decimal places, as in `toBeCloseTo`) for comparing dragged values to the targets:
 * 0 means "within 0.5 units"; the test charts' scales span 50 units over ~370 px, so this allows an error of a few pixels
 */
const DRAG_PRECISION = 0;

/** the plugin's options for a line/scatter chart, as accepted in `options.plugins.dragData` */
type LineDragDataOptions = NonNullable<
	ChartOptions<"line">["plugins"]
>["dragData"];
type ScatterDragDataOptions = NonNullable<
	ChartOptions<"scatter">["plugins"]
>["dragData"];

const createdCharts: Chart<any, any, any>[] = [];

/**
 * Creates a real, rendered Chart.js chart (non-responsive, without animations) with dragging enabled
 * (unless `options.plugins.dragData` overrides it),
 * on a canvas attached to the document.
 */
function createChart<
	TType extends ChartType = ChartType,
	TData = DefaultDataPoint<TType>,
>(config: ChartConfiguration<TType, TData>): Chart<TType, TData> {
	const canvas = document.createElement("canvas");
	canvas.width = CHART_CANVAS_SIZE_PX;
	canvas.height = CHART_CANVAS_SIZE_PX;
	document.body.appendChild(canvas);

	const chart = new Chart<TType, TData>(
		canvas,
		_.merge(
			{
				// dragging is opt-in: charts enable it with `dragData: true` (or an options object)
				options: {
					responsive: false,
					animation: false,
					plugins: { dragData: true },
				},
				plugins: [ChartJSDragDataPlugin],
			},
			config,
		),
	);
	makeCanvasMeasurable(chart);
	createdCharts.push(chart);

	return chart;
}

/** a line chart with values 10, 20, 30 on a [0, 50] y-axis */
function createLineChart(
	dragData?: LineDragDataOptions,
	datasetOverrides: object = {},
) {
	return createChart({
		type: "line",
		data: {
			labels: ["a", "b", "c"],
			datasets: [{ data: [10, 20, 30], ...datasetOverrides }],
		},
		options: {
			scales: { y: { min: 0, max: 50 } },
			plugins: { dragData },
		},
	});
}

/** a scatter chart with points (10, 10), (20, 20), (30, 30) on [0, 50] x [0, 50] axes */
function createScatterChart(dragData?: ScatterDragDataOptions) {
	return createChart({
		type: "scatter",
		data: {
			datasets: [
				{
					data: [
						{ x: 10, y: 10 },
						{ x: 20, y: 20 },
						{ x: 30, y: 30 },
					],
				},
			],
		},
		options: {
			scales: { x: { min: 0, max: 50 }, y: { min: 0, max: 50 } },
			plugins: { dragData },
		},
	});
}

const SECOND_POINT = { datasetIndex: 0, index: 1 };

/** the minimum share of the circumference a dragged pie / doughnut arc keeps (see the Chart types page) */
const MIN_ARC_SHARE = 0.02;

/** degrees to radians */
const DEG = Math.PI / 180;

/** angles reached by dragging are only as precise as a pixel (the cursor position is rounded by Chart.js) */
function expectAngleCloseTo(actual: number, expected: number) {
	expect(Math.abs(actual - expected)).toBeLessThan(0.5 * DEG);
}

/** a pie / doughnut chart with the given datasets */
function createArcChart(
	type: "pie" | "doughnut",
	datasets: { data: unknown[]; [key: string]: unknown }[],
	options: ChartOptions<"pie"> = {},
) {
	return createChart({
		type,
		data: { labels: ["a", "b", "c", "d"], datasets },
		options,
	} as ChartConfiguration<"pie">);
}

/** Returns the geometry of an arc of a pie / doughnut chart, as laid out by Chart.js */
function getArc(
	chart: Chart<any, any, any>,
	{ datasetIndex, index }: { datasetIndex: number; index: number },
) {
	// note: a copy, as getProps() may return the (mutable) element itself
	return {
		...(chart.getDatasetMeta(datasetIndex).data[index] as any).getProps(
			["x", "y", "startAngle", "endAngle", "innerRadius", "outerRadius"],
			true,
		),
	} as Record<
		"x" | "y" | "startAngle" | "endAngle" | "innerRadius" | "outerRadius",
		number
	>;
}

/**
 * Drags around a center: presses the mouse button at `angle` & `radius` from the center & moves the cursor
 * around it by `deltas` (each one in a separate `mousemove`, in radians, positive clockwise), at the same radius.
 */
function dragAround(
	chart: Chart<any, any, any>,
	center: { x: number; y: number },
	radius: number,
	angle: number,
	deltas: number[],
) {
	dragThroughPixels(
		chart,
		[0, ...deltas].map((delta) => {
			angle += delta;

			return {
				x: center.x + radius * Math.cos(angle),
				y: center.y + radius * Math.sin(angle),
			};
		}),
	);
}

/** Drags an arc of a pie / doughnut chart, grabbed in the middle of its ring at `grabAngle` (see {@link dragAround}) */
function dragArc(
	chart: Chart<any, any, any>,
	arcLocator: { datasetIndex: number; index: number },
	grabAngle: number,
	deltas: number[],
) {
	const arc = getArc(chart, arcLocator);

	dragAround(
		chart,
		arc,
		(arc.innerRadius + arc.outerRadius) / 2,
		grabAngle,
		deltas,
	);
}

type PolarDragDataOptions = NonNullable<
	ChartOptions<"polarArea">["plugins"]
>["dragData"];

/** a polar area chart (4 values of 40 on a [0, 50] scale by default) with draggable segment boundaries */
function createPolarChart(
	datasets: { data: unknown[]; [key: string]: unknown }[] = [
		{ data: [40, 40, 40, 40] },
	],
	dragData: PolarDragDataOptions = {},
) {
	return createChart({
		type: "polarArea",
		data: { labels: datasets[0].data.map((_, index) => index), datasets },
		options: {
			scales: { r: { min: 0, max: 50 } },
			plugins: {
				dragData: _.merge({ polarArea: { dragBoundaries: true } }, dragData),
			},
		},
	} as ChartConfiguration<"polarArea">);
}

/** Returns the angles (in degrees) of the segments of a polar area dataset, as laid out by Chart.js */
function getSegmentAngles(chart: Chart<any, any, any>, datasetIndex = 0) {
	return chart.getDatasetMeta(datasetIndex).data.map((_, index) => {
		const { startAngle, endAngle } = getArc(chart, { datasetIndex, index });

		return (endAngle - startAngle) / DEG;
	});
}

/**
 * Drags the boundary at the start of the given segment of a polar area chart (grabbed at half of the segment's
 * radius, `grabOffset` radians after the boundary) around the center by `deltas` (see {@link dragAround})
 */
function dragBoundary(
	chart: Chart<any, any, any>,
	{ datasetIndex = 0, index }: { datasetIndex?: number; index: number },
	deltas: number[],
	grabOffset = 0,
) {
	const segment = getArc(chart, { datasetIndex, index });

	dragAround(
		chart,
		segment,
		segment.outerRadius / 2,
		segment.startAngle + grabOffset,
		deltas,
	);
}

/** bars are hit only inside their rectangle, so they are grabbed this many pixels inside their edge */
const BAR_GRAB_INSET_PX = 3;

(integrationAllowed("chartjs") ? describe : describe.skip)(
	"dragging data points of Chart.js charts",
	() => {
		afterEach(() => {
			for (const chart of createdCharts.splice(0)) {
				// a destroyed chart has no canvas any more
				chart.canvas?.remove();
				chart.destroy();
			}
		});

		describe("default configuration", () => {
			it("drags a line chart point vertically to the cursor's value", () => {
				const chart = createLineChart();

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data).toEqual([
					10,
					expect.closeTo(35, DRAG_PRECISION),
					30,
				]);
			});

			it("does not drag along the x-axis (dragX is disabled by default)", () => {
				const chart = createScatterChart();

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 20,
					y: expect.closeTo(35, DRAG_PRECISION),
				});
			});

			it("clips the value to the scale's range when dragged beyond the chart area", () => {
				const chart = createLineChart();
				const point = getDataPointPixelPosition(chart, SECOND_POINT);

				// drag far above the top edge of the canvas
				dragBetweenPixels(chart, point, { x: point.x, y: -1000 });

				expect(chart.data.datasets[0].data[1]).toBe(50);
			});

			it("does nothing when the drag does not start on a data point", () => {
				const chart = createLineChart();

				// start in a corner of the chart area, far from all points
				dragBetweenPixels(
					chart,
					{ x: chart.chartArea.right - 1, y: chart.chartArea.bottom - 1 },
					{ x: chart.chartArea.right - 1, y: chart.chartArea.top + 1 },
				);

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
			});

			it("leaves the tooltip animation as it is after a click next to the data points", () => {
				const chart = createLineChart();
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragBetweenPixels(chart, { x: 5, y: 5 }, { x: 5, y: 5 });

				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
			});

			it("starts a drag off a data point only with interaction.intersect: false", () => {
				// the bottom right corner of the chart area: the third point (30) is the nearest one
				const dragFromCorner = (chart: Chart<"line">) =>
					dragBetweenPixels(
						chart,
						{ x: chart.chartArea.right - 1, y: chart.chartArea.bottom - 1 },
						{
							x: chart.chartArea.right - 1,
							y: chart.scales.y.getPixelForValue(40),
						},
					);

				// as in Chart.js, `intersect` is `true` unless set
				const chart = createLineChart();
				chart.options.interaction = { mode: "nearest" } as any;
				chart.update();
				dragFromCorner(chart);
				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);

				chart.options.interaction = {
					mode: "nearest",
					intersect: false,
				} as any;
				chart.update();
				dragFromCorner(chart);
				expect(chart.data.datasets[0].data[2]).toBeCloseTo(40, DRAG_PRECISION);
			});

			it("updates the value continuously while dragging, not only when the drag ends", () => {
				const onDrag = vi.fn();
				const chart = createLineChart({ onDrag });

				dragDataPoint(chart, SECOND_POINT, { y: 40 }, { moves: 4 });

				const draggedValues = onDrag.mock.calls.map(([, , , value]) => value);
				expect(draggedValues).toHaveLength(4);
				// 20 -> 40 in 4 steps
				expect(draggedValues).toEqual([
					expect.closeTo(25, DRAG_PRECISION),
					expect.closeTo(30, DRAG_PRECISION),
					expect.closeTo(35, DRAG_PRECISION),
					expect.closeTo(40, DRAG_PRECISION),
				]);
			});
		});

		describe("touch", () => {
			it("drags the point under the finger that started the drag, not under the first finger on the screen", () => {
				const chart = createLineChart();
				// a finger that rests elsewhere on the page since before the drag
				const restingFinger = { identifier: 0, x: 5, y: 5 };
				const { x, y } = getDataPointPixelPosition(chart, SECOND_POINT);

				fireTouchEvent(chart, "touchstart", { identifier: 1, x, y }, [
					restingFinger,
				]);
				fireTouchEvent(
					chart,
					"touchmove",
					{ identifier: 1, x, y: chart.scales.y.getPixelForValue(35) },
					[restingFinger],
				);
				fireTouchEvent(
					chart,
					"touchend",
					{ identifier: 1, x, y: chart.scales.y.getPixelForValue(35) },
					[restingFinger],
				);

				expect(chart.data.datasets[0].data[1]).toBeCloseTo(35, DRAG_PRECISION);
				expect(chart.data.datasets[0].data[0]).toBe(10);
			});
		});

		describe("enabling & disabling dragging", () => {
			it("drags along both axes with dragX: true", () => {
				const chart = createScatterChart({ dragX: true });

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: expect.closeTo(40, DRAG_PRECISION),
					y: expect.closeTo(35, DRAG_PRECISION),
				});
			});

			it("drags only along the x-axis with dragX: true & dragY: false", () => {
				const chart = createScatterChart({ dragX: true, dragY: false });

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: expect.closeTo(40, DRAG_PRECISION),
					y: 20,
				});
			});

			it("does not drag anything when disabled for the chart (plugins.dragData: false)", () => {
				const chart = createLineChart(false);

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
			});

			it("does not drag anything when the chart does not opt in (plugins.dragData omitted)", () => {
				const chart = createLineChart();
				// createChart enables dragging by default
				delete chart.options.plugins!.dragData;
				chart.update();

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
				expect(chart.canvas.style.touchAction).toBe("");
			});

			it("drags points of charts that opt in globally via Chart.defaults.plugins.dragData", () => {
				Chart.defaults.plugins.dragData = true;

				try {
					const chart = createLineChart();
					delete chart.options.plugins!.dragData;
					chart.update();

					dragDataPoint(chart, SECOND_POINT, { y: 35 });

					expect(chart.data.datasets[0].data[1]).toBeCloseTo(
						35,
						DRAG_PRECISION,
					);
				} finally {
					delete Chart.defaults.plugins.dragData;
				}
			});

			it("honours only the callbacks of an options object in Chart.defaults.plugins.dragData", () => {
				const onDragEnd = vi.fn();
				Chart.defaults.plugins.dragData = { onDragEnd, dragY: false, round: 0 };

				try {
					const chart = createLineChart();
					delete chart.options.plugins!.dragData;
					chart.update();

					dragDataPoint(chart, SECOND_POINT, { y: 35.4 });

					// dragged (the object opts the chart in), though neither dragY: false nor round: 0 apply
					const value = chart.data.datasets[0].data[1];
					expect(value).toBeCloseTo(35.4, DRAG_PRECISION);
					expect(Number.isInteger(value)).toBe(false);
					expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
						expect.anything(),
						0,
						1,
						value,
					);
				} finally {
					delete Chart.defaults.plugins.dragData;
				}
			});

			it("does not round the value of a stacked bar with the `round` of Chart.defaults.plugins.dragData", () => {
				Chart.defaults.plugins.dragData = { round: 0 };

				try {
					const chart = createChart({
						type: "bar",
						data: { labels: ["a", "b"], datasets: [{ data: [10.25, 10.25] }] },
						options: {
							scales: {
								x: { stacked: true },
								y: { stacked: true, min: 0, max: 50 },
							},
						},
					});
					delete chart.options.plugins!.dragData;
					chart.update();
					const top = getDataPointPixelPosition(chart, SECOND_POINT);

					// grab the bar just below its top edge & raise the cursor by about 10 units
					dragBetweenPixels(
						chart,
						{ x: top.x, y: top.y + BAR_GRAB_INSET_PX },
						{ x: top.x, y: chart.scales.y.getPixelForValue(20.6) },
					);

					const value = chart.data.datasets[0].data[1];
					expect(value).toBeGreaterThan(15);
					expect(Number.isInteger(value)).toBe(false);
				} finally {
					delete Chart.defaults.plugins.dragData;
				}
			});

			it("aborts the drag in progress when dragging gets disabled from onDrag", () => {
				const onDragEnd = vi.fn();
				const chart = createLineChart({
					onDrag: () => {
						chart.options.plugins!.dragData = false;
						chart.update();
					},
					onDragEnd,
				});
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				const state = ChartJSDragDataPlugin.statesStore.get(chart.id)!;
				expect(state.isDragging).toBe(false);
				expect(onDragEnd).not.toHaveBeenCalled();
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
				// the point stays where it is, and nothing is written next to the data either
				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
				expect(Object.keys(chart.data.datasets[0].data)).toEqual([
					"0",
					"1",
					"2",
				]);
			});

			it("leaves the tooltip animation untouched when dragging gets disabled from onDragStart", () => {
				const chart = createLineChart({
					onDragStart: () => {
						chart.options.plugins!.dragData = false;
						chart.update();
					},
				});
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
			});

			it("stops quietly when the chart is destroyed from onDrag", () => {
				const chart = createLineChart({ onDrag: () => chart.destroy() });
				const { data } = chart.data.datasets[0];

				expect(() =>
					dragDataPoint(chart, SECOND_POINT, { y: 35 }),
				).not.toThrow();
				expect(data).toEqual([10, 20, 30]);
			});

			it("does not drag points of a dataset with dragData: false", () => {
				const chart = createLineChart(undefined, { dragData: false });

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
			});

			it("does not drag a data point with dragData: false, but drags the other points", () => {
				const chart = createScatterChart();
				(chart.data.datasets[0].data[1] as Point).dragData = false;

				dragDataPoint(chart, SECOND_POINT, { y: 35 });
				dragDataPoint(chart, { datasetIndex: 0, index: 2 }, { y: 45 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 20,
					y: 20,
					dragData: false,
				});
				expect(chart.data.datasets[0].data[2]).toEqual({
					x: 30,
					y: expect.closeTo(45, DRAG_PRECISION),
				});
			});

			it("does not drag along an axis whose scale has dragData: false", () => {
				const chart = createChart({
					type: "scatter",
					data: { datasets: [{ data: [{ x: 20, y: 20 }] }] },
					options: {
						scales: {
							x: { min: 0, max: 50 },
							y: { min: 0, max: 50, dragData: false },
						},
						plugins: { dragData: { dragX: true } },
					},
				});

				dragDataPoint(chart, { datasetIndex: 0, index: 0 }, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[0]).toEqual({
					x: expect.closeTo(40, DRAG_PRECISION),
					y: 20,
				});
			});
		});

		describe("other listeners on the canvas", () => {
			/** presses a pointer on the canvas, as browsers do before the mousedown or touchstart of the press */
			const pressPointer = (
				chart: Chart<any>,
				{ x, y }: { x: number; y: number },
				init: MouseEventInit = {},
			) =>
				fireEvent(
					chart.canvas,
					new MouseEvent("pointerdown", {
						clientX: x,
						clientY: y,
						button: 0,
						bubbles: true,
						cancelable: true,
						...init,
					}),
				);

			it("withholds the pointerdown of a press that grabs a point, also from listeners bound before the chart was created", () => {
				const onDragStart = vi.fn();
				const chart = createLineChart({ onDragStart });
				const listener = vi.fn();
				const point = getDataPointPixelPosition(chart, SECOND_POINT);

				// as chartjs-plugin-zoom, which binds its listeners (through Hammer.js) when the chart starts
				chart.options.plugins!.dragData = false;
				chart.update();
				chart.canvas.addEventListener("pointerdown", listener);
				chart.options.plugins!.dragData = { onDragStart };
				chart.update();

				pressPointer(chart, point);
				expect(listener).not.toHaveBeenCalled();
				// the drag itself starts with the mousedown or touchstart that follows
				expect(onDragStart).not.toHaveBeenCalled();
				expect(
					ChartJSDragDataPlugin.statesStore.get(chart.id)!.element,
				).toBeNull();

				// passed on: a press next to the points, and one that the plugin ignores
				pressPointer(chart, { x: point.x, y: point.y + 60 });
				pressPointer(chart, point, { ctrlKey: true });
				pressPointer(chart, point, { button: 2 });
				expect(listener).toHaveBeenCalledTimes(3);
			});

			it("withholds the pointerdown of further pointers during a drag", () => {
				const chart = createLineChart();
				const listener = vi.fn();
				chart.canvas.addEventListener("pointerdown", listener);
				const point = getDataPointPixelPosition(chart, SECOND_POINT);

				fireEvent.mouseDown(chart.canvas, {
					clientX: point.x,
					clientY: point.y,
					button: 0,
				});
				pressPointer(chart, { x: point.x, y: point.y + 60 });
				expect(listener).not.toHaveBeenCalled();
				// the probe of the pointerdown is skipped, so the drag goes on
				expect(
					ChartJSDragDataPlugin.statesStore.get(chart.id)!.element,
				).not.toBeNull();

				fireEvent.mouseUp(window, { view: jsdom.window });
			});

			it("withholds a touch that grabs a point, also from listeners bound before dragging was enabled", () => {
				const chart = createLineChart();
				const listener = vi.fn();
				const { x, y } = getDataPointPixelPosition(chart, SECOND_POINT);

				chart.options.plugins!.dragData = false;
				chart.update();
				for (const type of ["touchstart", "touchmove", "touchend"]) {
					chart.canvas.addEventListener(type, listener);
				}
				chart.options.plugins!.dragData = true;
				chart.update();

				fireTouchEvent(chart, "touchstart", { identifier: 1, x, y });
				fireTouchEvent(chart, "touchmove", { identifier: 1, x, y: y - 20 });
				fireTouchEvent(chart, "touchend", { identifier: 1, x, y: y - 20 });
				expect(listener).not.toHaveBeenCalled();

				// a touch next to the points is passed on
				fireTouchEvent(chart, "touchstart", { identifier: 2, x, y: y + 60 });
				fireTouchEvent(chart, "touchend", { identifier: 2, x, y: y + 60 });
				expect(listener).toHaveBeenCalledTimes(2);
			});
		});

		describe("per-dataset & per-data-point dragX / dragY", () => {
			/** a scatter chart with datasets of points (10, 10), (20, 20), (30, 30) on [0, 50] x [0, 50] axes */
			function createScatterChartWithDatasets(
				datasets: Partial<ChartDataset<"scatter">>[],
				options: ChartOptions<"scatter"> = {},
			) {
				return createChart({
					type: "scatter",
					data: {
						datasets: datasets.map((dataset) => ({
							data: [
								{ x: 10, y: 10 },
								{ x: 20, y: 20 },
								{ x: 30, y: 30 },
							],
							...dataset,
						})),
					},
					options: _.merge(
						{ scales: { x: { min: 0, max: 50 }, y: { min: 0, max: 50 } } },
						options,
					),
				});
			}

			it("enables dragX for a single dataset only", () => {
				const chart = createScatterChartWithDatasets([
					{ dragData: { dragX: true } },
					{ data: [{ x: 40, y: 40 }] },
				]);

				dragDataPoint(chart, SECOND_POINT, { x: 30, y: 35 });
				dragDataPoint(chart, { datasetIndex: 1, index: 0 }, { x: 15, y: 15 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: expect.closeTo(30, DRAG_PRECISION),
					y: expect.closeTo(35, DRAG_PRECISION),
				});
				// the other dataset follows the chart-level defaults (y-axis only)
				expect(chart.data.datasets[1].data[0]).toEqual({
					x: 40,
					y: expect.closeTo(15, DRAG_PRECISION),
				});
			});

			it("lets a dataset override the chart-level dragX & dragY", () => {
				const chart = createScatterChartWithDatasets(
					[{ dragData: { dragX: false, dragY: true } }],
					{ plugins: { dragData: { dragX: true, dragY: false } } },
				);

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 20,
					y: expect.closeTo(35, DRAG_PRECISION),
				});
			});

			it("falls back to the chart-level option for an axis omitted from the override", () => {
				const chart = createScatterChartWithDatasets(
					[{ dragData: { dragY: false } }],
					{ plugins: { dragData: { dragX: true } } },
				);

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: expect.closeTo(40, DRAG_PRECISION),
					y: 20,
				});
			});

			it("lets a data point override its dataset & keeps the override through repeated drags", () => {
				const chart = createScatterChartWithDatasets([
					{
						dragData: { dragX: true },
						data: [
							{ x: 10, y: 10 },
							{ x: 20, y: 20, dragData: { dragX: false } },
							{ x: 30, y: 30 },
						],
					},
				]);

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });
				dragDataPoint(chart, SECOND_POINT, { x: 5, y: 15 });
				dragDataPoint(chart, { datasetIndex: 0, index: 2 }, { x: 40, y: 45 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 20,
					y: expect.closeTo(15, DRAG_PRECISION),
					dragData: { dragX: false },
				});
				expect(chart.data.datasets[0].data[2]).toEqual({
					x: expect.closeTo(40, DRAG_PRECISION),
					y: expect.closeTo(45, DRAG_PRECISION),
				});
			});

			it("does not enable an axis whose scale has dragData: false", () => {
				const chart = createScatterChartWithDatasets(
					[
						{
							dragData: { dragX: true },
							data: [{ x: 20, y: 20, dragData: { dragX: true } }],
						},
					],
					{ scales: { x: { dragData: false } } },
				);

				dragDataPoint(chart, { datasetIndex: 0, index: 0 }, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[0]).toEqual({
					x: 20,
					y: expect.closeTo(35, DRAG_PRECISION),
					dragData: { dragX: true },
				});
			});

			it("does not let an override enable dragging of a chart with dragData: false", () => {
				const chart = createScatterChartWithDatasets(
					[{ dragData: { dragX: true, dragY: true } }],
					{ plugins: { dragData: false } },
				);

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({ x: 20, y: 20 });
			});

			it("does nothing on a chart that does not opt in", () => {
				const chart = createScatterChartWithDatasets([
					{ dragData: { dragX: true, dragY: true } },
				]);
				// createChart enables dragging by default
				delete chart.options.plugins!.dragData;
				chart.update();

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({ x: 20, y: 20 });
			});

			it("does not let a data point override enable dragging of a dataset with dragData: false", () => {
				const onDragStart = vi.fn();
				const chart = createScatterChartWithDatasets(
					[
						{
							dragData: false,
							data: [{ x: 20, y: 20, dragData: { dragX: true, dragY: true } }],
						},
					],
					{ plugins: { dragData: { onDragStart } } },
				);

				dragDataPoint(chart, { datasetIndex: 0, index: 0 }, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[0]).toEqual({
					x: 20,
					y: 20,
					dragData: { dragX: true, dragY: true },
				});
				expect(onDragStart).not.toHaveBeenCalled();
			});

			it("does not grab a point of a radar dataset with dragY: false, even with dragX: true", () => {
				const onDragStart = vi.fn();
				const chart = createChart({
					type: "radar",
					data: {
						labels: ["a", "b", "c", "d"],
						datasets: [{ data: [10, 20, 30, 40], dragData: { dragY: false } }],
					},
					options: {
						scales: { r: { min: 0, max: 50 } },
						plugins: { dragData: { dragX: true, onDragStart } },
					},
				});
				const rScale = chart.scales.r as any;
				const start = getDataPointPixelPosition(chart, {
					datasetIndex: 0,
					index: 0,
				});

				dragBetweenPixels(chart, start, {
					x: rScale.xCenter,
					y: rScale.yCenter - rScale.getDistanceFromCenterForValue(35),
				});

				expect(chart.data.datasets[0].data[0]).toBe(10);
				expect(onDragStart).not.toHaveBeenCalled();
			});
		});

		describe("callbacks", () => {
			it("calls onDragStart, onDrag & onDragEnd in order, with the event, dataset index, point index & value", () => {
				const calls: string[] = [];
				const onDragStart = vi.fn(() => {
					calls.push("onDragStart");
				});
				const onDrag = vi.fn(() => {
					calls.push("onDrag");
				});
				const onDragEnd = vi.fn(() => {
					calls.push("onDragEnd");
				});
				const chart = createLineChart({ onDragStart, onDrag, onDragEnd });

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(calls).toEqual(["onDragStart", "onDrag", "onDragEnd"]);
				// onDragStart receives the value before the drag
				expect(onDragStart).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					1,
					20,
				);
				// onDrag receives the new value
				expect(onDrag).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					1,
					expect.closeTo(35, DRAG_PRECISION),
				);
				// onDragEnd receives the final value
				expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					1,
					chart.data.datasets[0].data[1],
				);
			});

			it("cancels the drag when onDragStart returns false", () => {
				const onDrag = vi.fn();
				const onDragEnd = vi.fn();
				const chart = createLineChart({
					onDragStart: () => false,
					onDrag,
					onDragEnd,
				});

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data[1]).toBe(20);
				expect(onDrag).not.toHaveBeenCalled();
				expect(onDragEnd).not.toHaveBeenCalled();
			});

			it("leaves the tooltip animation untouched when onDragStart returns false", () => {
				let veto = true;
				const chart = createLineChart({ onDragStart: () => !veto });
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragDataPoint(chart, SECOND_POINT, { y: 35 });
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});

				// the next (accepted) drag restores the original setting, too
				veto = false;
				dragDataPoint(chart, SECOND_POINT, { y: 35 });
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
			});

			it("discards a new value for which onDrag returns false, keeping the last accepted one", () => {
				const chart = createLineChart({
					// e.g. only allow values below 27.5
					onDrag: (_event, _datasetIndex, _index, value) =>
						(value as number) < 27.5,
				});

				// 20 -> 25 (accepted) -> 30 (rejected) -> 35 (rejected) -> 40 (rejected)
				dragDataPoint(chart, SECOND_POINT, { y: 40 }, { moves: 4 });

				expect(chart.data.datasets[0].data[1]).toBeCloseTo(25, DRAG_PRECISION);
			});
		});

		describe("values returned by onDrag & onDragEnd", () => {
			it("applies a value returned by onDrag / onDragEnd instead of the computed one", () => {
				const onDragEnd = vi.fn(() => 0);
				const chart = createLineChart({
					// clamp to 25, regardless of how far the point is dragged in a single move
					onDrag: (_event, _datasetIndex, _index, value) =>
						Math.min(value as number, 25),
					onDragEnd,
				});

				dragDataPoint(chart, SECOND_POINT, { y: 45 }, { moves: 1 });

				expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					1,
					25,
				);
				expect(chart.data.datasets[0].data).toEqual([10, 0, 30]);
			});

			it("still discards the new value when onDrag returns false", () => {
				const chart = createLineChart({
					onDrag: (_event, _datasetIndex, _index, value) =>
						(value as number) > 27.5 ? false : 12.5,
				});

				// 20 -> 25 (replaced by 12.5) -> 30 (discarded)
				dragDataPoint(chart, SECOND_POINT, { y: 30 }, { moves: 2 });

				expect(chart.data.datasets[0].data[1]).toBe(12.5);
			});

			it("stores the returned value as is, whatever `round` & the range of the axis are", () => {
				const chart = createScatterChart({
					dragX: true,
					round: { x: 0, y: 1 },
					onDrag: () => ({ x: 20.123, y: 51.987 }),
				});

				dragDataPoint(chart, SECOND_POINT, { x: 30, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 20.123,
					y: 51.987,
				});
			});

			it("merges a returned object into the data point, keeping its per-point dragData", () => {
				const chart = createChart({
					type: "scatter",
					data: {
						datasets: [
							{
								data: [
									{ x: 10, y: 10 },
									{ x: 20, y: 20, dragData: { dragX: true, dragY: false } },
								],
							},
						],
					},
					options: {
						scales: { x: { min: 0, max: 50 }, y: { min: 0, max: 50 } },
						plugins: {
							dragData: {
								round: 0,
								// keep x in steps of 10
								onDrag: (_event, _datasetIndex, _index, value) => {
									const { x, y } = value as { x: number; y: number };

									return { x: Math.round(x / 10) * 10, y };
								},
							},
						},
					},
				});

				// (20, 20) -> (24, 30) -> (28, 40): the override keeps applying on the 2nd move, so only x is dragged
				dragDataPoint(chart, SECOND_POINT, { x: 28, y: 40 }, { moves: 2 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 30,
					y: 20,
					dragData: { dragX: true, dragY: false },
				});
			});

			it("does not snap a value returned by onDrag during the drag, but when the drag ends", () => {
				const magnetTo = vi.fn(
					(value: unknown) => Math.round((value as number) / 10) * 10,
				);
				const shownDuringDrag: unknown[] = [];
				const onDragEnd = vi.fn();
				const chart = createLineChart({
					magnet: { to: magnetTo, applyDuringDrag: true },
					onDrag: (_event, _datasetIndex, index, value) => {
						shownDuringDrag.push(chart.data.datasets[0].data[index]);

						return (value as number) + 3;
					},
					onDragEnd,
				});

				// 20 -> 28.5 (snapped to 30, replaced by 33) -> 37 (snapped to 40, replaced by 43)
				dragDataPoint(chart, SECOND_POINT, { y: 37 }, { moves: 2 });

				expect(shownDuringDrag).toEqual([20, 33]);
				// the next move is computed from the cursor, not from the returned value
				expect(magnetTo.mock.calls.map(([value]) => value)).toEqual([
					expect.closeTo(28.5, DRAG_PRECISION),
					expect.closeTo(37, DRAG_PRECISION),
					43,
				]);
				expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					1,
					40,
				);
				expect(chart.data.datasets[0].data[1]).toBe(40);
			});

			it("does not apply the magnet to a value returned by onDragEnd", () => {
				const chart = createLineChart({
					magnet: {
						to: (value) => Math.round((value as number) / 10) * 10,
						applyDuringDrag: true,
					},
					onDragEnd: (_event, _datasetIndex, _index, value) =>
						(value as number) + 3,
				});

				dragDataPoint(chart, SECOND_POINT, { y: 37 });

				expect(chart.data.datasets[0].data[1]).toBe(43);
			});

			it("merges an object returned by onDragEnd into the data point, keeping its per-point dragData", () => {
				const chart = createChart({
					type: "scatter",
					data: {
						datasets: [
							{
								data: [
									{ x: 10, y: 10 },
									{ x: 20, y: 20, dragData: { dragX: true } },
								],
							},
						],
					},
					options: {
						scales: { x: { min: 0, max: 50 }, y: { min: 0, max: 50 } },
						plugins: { dragData: { onDragEnd: () => ({ x: 1, y: 2 }) } },
					},
				});

				dragDataPoint(chart, SECOND_POINT, { x: 30, y: 40 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: 1,
					y: 2,
					dragData: { dragX: true },
				});
			});

			it("keeps the data point object that onDragEnd returns as it received it", () => {
				let received: unknown;
				const chart = createScatterChart({
					onDragEnd: (_event, _datasetIndex, _index, value) =>
						(received = value),
				});

				dragDataPoint(chart, SECOND_POINT, { y: 40 });

				expect(chart.data.datasets[0].data[1]).toBe(received);
			});

			it("replaces both ends of a floating bar with an array returned by onDragEnd", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b"],
						datasets: [
							{
								data: [
									[5, 10],
									[10, 20],
								],
							},
						],
					},
					options: {
						scales: { y: { min: 0, max: 50 } },
						plugins: { dragData: { onDragEnd: () => [1, 2] } },
					},
				});
				const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

				dragBetweenPixels(
					chart,
					{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
					{ x: topEdge.x, y: chart.scales.y.getPixelForValue(40) },
				);

				expect(chart.data.datasets[0].data[1]).toEqual([1, 2]);
			});

			it("stores nothing once onDragEnd has destroyed the chart", () => {
				const chart = createLineChart({
					onDragEnd: () => {
						chart.destroy();

						return 0;
					},
				});
				const { data } = chart.data.datasets[0];

				expect(() =>
					dragDataPoint(chart, SECOND_POINT, { y: 35 }),
				).not.toThrow();
				expect(data[1]).toBeCloseTo(35, DRAG_PRECISION);
			});
		});

		describe("tooltip", () => {
			/**
			 * Hovers the second point, so that Chart.js shows its tooltip, drags it & returns the number of points
			 * that the tooltip showed at each call of onDrag.
			 */
			async function dragHoveredPoint(
				showTooltip?: boolean,
				onDragResult?: number,
			) {
				const shownDuringDrag: number[] = [];
				const chart = createLineChart({
					showTooltip,
					onDrag: () => {
						shownDuringDrag.push(chart.tooltip!.getActiveElements().length);

						return onDragResult;
					},
				});
				// Chart.js handles the events of the canvas in the next animation frame
				const hover = () => {
					const { x, y } = getDataPointPixelPosition(chart, SECOND_POINT);

					fireEvent.mouseMove(chart.canvas, {
						clientX: x,
						clientY: y,
						bubbles: true,
					});

					return vi.waitFor(() =>
						expect(chart.tooltip!.getActiveElements()).toHaveLength(1),
					);
				};

				await hover();

				dragDataPoint(chart, SECOND_POINT, { y: 35 }, { moves: 3 });

				return { chart, shownDuringDrag, hover };
			}

			it("keeps the tooltip on the dragged point by default", async () => {
				expect((await dragHoveredPoint()).shownDuringDrag).toEqual([1, 1, 1]);
			});

			it("hides the tooltip from the first move of a drag until its end with showTooltip: false", async () => {
				const { chart, shownDuringDrag, hover } = await dragHoveredPoint(false);

				// onDrag is called before the chart is redrawn for a move
				expect(shownDuringDrag).toEqual([1, 0, 0]);
				expect(chart.tooltip!.opacity).toBe(0);
				// the animation of the tooltip is left alone
				expect(chart.config.options!.plugins!.tooltip).toBeUndefined();

				// the tooltip is back with the next mouse event after the drag
				await hover();
			});

			it("shows a value returned by onDrag in the tooltip", async () => {
				const { chart } = await dragHoveredPoint(undefined, 12.5);

				expect(chart.tooltip!.dataPoints[0].raw).toBe(12.5);
			});

			it("keeps the tooltip hidden with showTooltip: false when onDrag returns a value", async () => {
				const { chart, shownDuringDrag } = await dragHoveredPoint(false, 12.5);

				expect(shownDuringDrag).toEqual([1, 0, 0]);
				expect(chart.tooltip!.opacity).toBe(0);
				expect(chart.data.datasets[0].data[1]).toBe(12.5);
			});
		});

		describe("value post-processing", () => {
			it("rounds dragged values to `round` decimal places", () => {
				const chart = createLineChart({ round: 0 });

				dragDataPoint(chart, SECOND_POINT, { y: 35.3 });

				expect(chart.data.datasets[0].data[1]).toBe(35);
			});

			it("rounds both coordinates of a point dragged along both axes", () => {
				const chart = createScatterChart({ dragX: true, round: 0 });

				dragDataPoint(chart, SECOND_POINT, { x: 34.7, y: 25.3 });

				expect(chart.data.datasets[0].data[1]).toEqual({ x: 35, y: 25 });
			});

			it("rounds the value of a radar chart point", () => {
				const chart = createChart({
					type: "radar",
					data: {
						labels: ["a", "b", "c", "d"],
						datasets: [{ data: [10, 20, 30, 40] }],
					},
					options: {
						scales: { r: { min: 0, max: 50 } },
						plugins: { dragData: { round: 0 } },
					},
				});
				const rScale = chart.scales.r as any;

				// the first point lies on the vertical axis above the chart's center
				dragBetweenPixels(
					chart,
					getDataPointPixelPosition(chart, { datasetIndex: 0, index: 0 }),
					{
						x: rScale.xCenter,
						y: rScale.yCenter - rScale.getDistanceFromCenterForValue(34.7),
					},
				);

				expect(chart.data.datasets[0].data[0]).toBe(35);
			});

			it("applies the magnet when the drag ends & passes the snapped value to onDragEnd", () => {
				const onDrag = vi.fn();
				const onDragEnd = vi.fn();
				const chart = createLineChart({
					// snap to multiples of 10
					magnet: { to: (value) => Math.round((value as number) / 10) * 10 },
					onDrag,
					onDragEnd,
				});

				dragDataPoint(chart, SECOND_POINT, { y: 33 });

				// the magnet is not applied during the drag...
				expect(onDrag.mock.calls[0][3]).toBeCloseTo(33, DRAG_PRECISION);
				// ...but when the drag ends
				expect(chart.data.datasets[0].data[1]).toBe(30);
				expect(onDragEnd).toHaveBeenCalledWith(
					expect.any(MouseEvent),
					0,
					1,
					30,
				);
			});
		});

		describe("applying the magnet during the drag (magnet.applyDuringDrag)", () => {
			/** snaps to multiples of 10; idempotent, as required with applyDuringDrag */
			const toTens = (value: number) => Math.round(value / 10) * 10;

			it("snaps the value on every move, before onDrag, & once more when the drag ends", () => {
				// [value passed to onDrag, value shown in the chart at that time]
				const onDragCalls: unknown[][] = [];
				const onDragEnd = vi.fn();
				const chart = createLineChart({
					magnet: {
						to: (value) => toTens(value as number),
						applyDuringDrag: true,
					},
					onDrag: (_event, _datasetIndex, index, value) => {
						onDragCalls.push([value, chart.data.datasets[0].data[index]]);
						// e.g. only allow values up to 30
						return (value as number) <= 30;
					},
					onDragEnd,
				});

				// 20 -> 25.5 -> 31 -> 36.5 -> 42, snapped: 30 (accepted) -> 30 (accepted) -> 40 (rejected) -> 40 (rejected)
				dragDataPoint(chart, SECOND_POINT, { y: 42 }, { moves: 4 });

				// onDrag receives snapped values; the chart shows them, except the rejected ones
				expect(onDragCalls).toEqual([
					[30, 20],
					[30, 30],
					[40, 30],
					[40, 30],
				]);
				expect(chart.data.datasets[0].data[1]).toBe(30);
				expect(onDragEnd).toHaveBeenCalledWith(
					expect.any(MouseEvent),
					0,
					1,
					30,
				);
			});

			it.each([false, true])(
				"ignores a magnet without a `to` function (applyDuringDrag: %s)",
				(applyDuringDrag) => {
					const onDragEnd = vi.fn();
					const chart = createLineChart({
						magnet: { applyDuringDrag } as any,
						onDragEnd,
						round: 0,
					});

					dragDataPoint(chart, SECOND_POINT, { y: 35 });

					expect(chart.data.datasets[0].data[1]).toBe(35);
					expect(onDragEnd).toHaveBeenCalledWith(
						expect.any(MouseEvent),
						0,
						1,
						35,
					);
				},
			);

			it("keeps the value of a move for which the magnet returns nothing", () => {
				const onDrag = vi.fn();
				const chart = createLineChart({
					magnet: {
						// snaps values above 30 only
						to: (value) => ((value as number) > 30 ? 40 : undefined) as number,
						applyDuringDrag: true,
					},
					onDrag,
					round: 0,
				});

				// 20 -> 25 -> 30 -> 35
				dragDataPoint(chart, SECOND_POINT, { y: 35 }, { moves: 3 });

				expect(onDrag.mock.calls.map(([, , , value]) => value)).toEqual([
					25, 30, 40,
				]);
			});

			it("keeps dragging the same end of a floating bar, even if the magnet moves it past the other end", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b", "c"],
						datasets: [
							{
								data: [
									[5, 10],
									[10, 14],
									[15, 30],
								],
							},
						],
					},
					options: {
						scales: { y: { min: 0, max: 50 } },
						plugins: {
							dragData: {
								magnet: {
									to: (value) => (value as number[]).map(toTens) as any,
									applyDuringDrag: true,
								},
							},
						},
					},
				});
				const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);
				const yPixel = (value: number) =>
					chart.scales.y.getPixelForValue(value);
				const mouse = (y: number) => ({
					clientX: topEdge.x,
					clientY: y,
					// in Vitest's jsdom environment the global `window` is not the Window instance
					view: jsdom.window,
				});

				// grab the top end (14), drag it up to 16 (snapped to [10, 20]) & back down to 13
				fireEvent.mouseDown(chart.canvas, mouse(topEdge.y + BAR_GRAB_INSET_PX));
				fireEvent.mouseMove(window, mouse(yPixel(16)));
				expect(chart.data.datasets[0].data[1]).toEqual([10, 20]);
				fireEvent.mouseMove(window, mouse(yPixel(13)));
				fireEvent.mouseUp(window, mouse(yPixel(13)));

				// the top end is still the dragged one (13 is now closer to the bottom end, 10)
				expect(chart.data.datasets[0].data[1]).toEqual([10, 10]);
			});

			it("snaps a stacked bar segment, measuring the drag distance from the drag start", () => {
				const onDrag = vi.fn();
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b"],
						datasets: [{ data: [10, 10] }, { data: [5, 5] }],
					},
					options: {
						scales: {
							x: { stacked: true },
							y: { stacked: true, min: 0, max: 50 },
						},
						plugins: {
							dragData: {
								magnet: {
									to: (value) => toTens(value as number),
									applyDuringDrag: true,
								},
								onDrag,
							},
						},
					},
				});
				const top = getDataPointPixelPosition(chart, {
					datasetIndex: 1,
					index: 1,
				});

				// raise the cursor by 12 units in 2 moves: the segment's value is 5 + 6 = 11 & 5 + 12 = 17
				dragBetweenPixels(
					chart,
					{ x: top.x, y: top.y + BAR_GRAB_INSET_PX },
					{
						x: top.x,
						y: chart.scales.y.getPixelForValue(27) + BAR_GRAB_INSET_PX,
					},
					{ moves: 2 },
				);

				expect(onDrag.mock.calls.map((call) => call[3])).toEqual([10, 20]);
				expect(chart.data.datasets[1].data[1]).toBe(20);
				expect(chart.data.datasets[0].data[1]).toBe(10);
			});
		});

		describe("chart types", () => {
			it("drags a horizontal bar (indexAxis: 'y') along the x-axis when dragX is enabled", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b", "c"],
						datasets: [{ data: [10, 20, 30] }],
					},
					options: {
						indexAxis: "y",
						scales: { x: { min: 0, max: 50 } },
						plugins: { dragData: { dragX: true } },
					},
				});
				const barEnd = getDataPointPixelPosition(chart, SECOND_POINT);

				// grab the bar slightly inside its end edge (bars have no hit radius) & drag to x = 35
				dragBetweenPixels(
					chart,
					{ x: barEnd.x - BAR_GRAB_INSET_PX, y: barEnd.y },
					{ x: chart.scales.x.getPixelForValue(35), y: barEnd.y },
				);

				expect(chart.data.datasets[0].data[1]).toBeCloseTo(35, DRAG_PRECISION);
			});

			it("drags a bar of a dataset that sets its own indexAxis: 'y' along the x-axis", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b"],
						datasets: [{ indexAxis: "y", data: [10, 20] }],
					},
					options: {
						scales: {
							x: { type: "linear", min: 0, max: 50 },
							y: { type: "category" },
						},
						plugins: { dragData: { dragX: true, round: 0 } },
					},
				});
				const rightEdge = getDataPointPixelPosition(chart, SECOND_POINT);

				dragBetweenPixels(
					chart,
					{ x: rightEdge.x - BAR_GRAB_INSET_PX, y: rightEdge.y },
					{ x: chart.scales.x.getPixelForValue(40), y: rightEdge.y },
				);

				expect(chart.data.datasets[0].data).toEqual([10, 40]);
			});

			it("does not grab a horizontal bar that cannot be dragged along the x-axis", () => {
				const onDragStart = vi.fn();
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b", "c"],
						datasets: [
							{ data: [10, 20, 30], dragData: { dragX: false } },
							{ data: [10, 20, 30] },
						],
					},
					options: {
						indexAxis: "y",
						scales: { x: { min: 0, max: 50 } },
						plugins: { dragData: { dragX: true, onDragStart } },
					},
				});

				for (const datasetIndex of [0, 1]) {
					const barEnd = getDataPointPixelPosition(chart, {
						datasetIndex,
						index: 1,
					});

					dragBetweenPixels(
						chart,
						{ x: barEnd.x - BAR_GRAB_INSET_PX, y: barEnd.y },
						{ x: chart.scales.x.getPixelForValue(35), y: barEnd.y },
					);
				}

				expect(chart.data.datasets[0].data).toEqual([10, 20, 30]);
				// only the bar of the second dataset, which follows the dragX of the chart, was grabbed
				expect(onDragStart).toHaveBeenCalledExactlyOnceWith(
					expect.anything(),
					1,
					1,
					20,
				);
			});

			it("drags the edge of a horizontal floating bar along the x-axis", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b", "c"],
						datasets: [
							{
								data: [
									[5, 10],
									[10, 20],
									[15, 30],
								],
							},
						],
					},
					options: {
						indexAxis: "y",
						scales: { x: { min: 0, max: 50 } },
						plugins: { dragData: { dragX: true } },
					},
				});

				// the element's position of a horizontal floating bar is its right edge (the bar's end value)
				const rightEdge = getDataPointPixelPosition(chart, SECOND_POINT);

				dragBetweenPixels(
					chart,
					{ x: rightEdge.x - BAR_GRAB_INSET_PX, y: rightEdge.y },
					{ x: chart.scales.x.getPixelForValue(40), y: rightEdge.y },
				);

				expect(chart.data.datasets[0].data[1]).toEqual([
					10,
					expect.closeTo(40, DRAG_PRECISION),
				]);
			});

			it("sets a polar area segment to the cursor's distance from the center, while the cursor is within 90° of the segment's center line", () => {
				const chart = createChart({
					type: "polarArea",
					data: {
						labels: ["a", "b", "c", "d"],
						datasets: [{ data: [10, 20, 30, 40] }],
					},
					options: { scales: { r: { min: 0, max: 50 } } },
				});
				const rScale = chart.scales.r as any;
				const segment = chart.getDatasetMeta(0).data[0] as any;
				const centerLine = (segment.startAngle + segment.endAngle) / 2;
				/** the position at the distance of `value` from the center, `degrees` away from the segment's center line */
				const position = (value: number, degrees: number) => {
					const distance = rScale.getDistanceFromCenterForValue(value),
						angle = centerLine + (degrees * Math.PI) / 180;

					return {
						x: rScale.xCenter + distance * Math.cos(angle),
						y: rScale.yCenter + distance * Math.sin(angle),
					};
				};

				dragBetweenPixels(chart, position(5, 0), position(35, 80));

				expect(chart.data.datasets[0].data[0]).toBeCloseTo(35, DRAG_PRECISION);

				// beyond 90° the cursor is behind the center, as seen from the segment
				dragBetweenPixels(chart, position(5, 0), position(35, 100));

				expect(chart.data.datasets[0].data[0]).toBe(0);
			});

			it("drags only the edge of a floating bar that is closer to the cursor", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b", "c"],
						datasets: [
							{
								data: [
									[5, 10],
									[10, 20],
									[15, 30],
								],
							},
						],
					},
					options: { scales: { y: { min: 0, max: 50 } } },
				});

				// the element's position of a vertical floating bar is its top edge (the bar's end value)
				const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

				dragBetweenPixels(
					chart,
					{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
					{ x: topEdge.x, y: chart.scales.y.getPixelForValue(40) },
				);

				expect(chart.data.datasets[0].data[1]).toEqual([
					10,
					expect.closeTo(40, DRAG_PRECISION),
				]);
			});

			describe("floating bars", () => {
				/** drags the floating bar at `point` from the value `from` to the value `to` on its value axis */
				function dragFloatingBar(
					chart: Chart<"bar", unknown[]>,
					point: { datasetIndex: number; index: number },
					from: number,
					to: number,
					dragOptions?: { moves?: number },
				) {
					const isHorizontal = chart.options.indexAxis === "y";
					const valueScale = isHorizontal ? chart.scales.x : chart.scales.y;
					const at = (value: number) => {
						const { x, y } = getDataPointPixelPosition(chart, point);
						const pixel = valueScale.getPixelForValue(value);

						return isHorizontal ? { x: pixel, y } : { x, y: pixel };
					};

					dragBetweenPixels(chart, at(from), at(to), dragOptions);
				}

				/** a bar chart with the floating bars [5, 10] & [10, 20] on a [0, 50] y-axis */
				function createFloatingBarChart(
					dragData: NonNullable<ChartOptions<"bar">["plugins"]>["dragData"],
					datasetOverrides: object = {},
				) {
					return createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							labels: ["a", "b"],
							datasets: [
								{
									data: [
										[5, 10],
										[10, 20],
									],
									...datasetOverrides,
								},
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData },
						},
					});
				}

				it("drags floating bars & regular bars of the same chart, each in its own way", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							labels: ["a", "b"],
							datasets: [
								{ data: [10, 20] },
								{
									data: [
										[5, 10],
										[10, 20],
									],
								},
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData: { round: 0 } },
						},
					});

					// the floating bar of the second dataset: its top end follows the cursor
					dragFloatingBar(chart, { datasetIndex: 1, index: 1 }, 19, 30);
					// the regular bar of the first dataset
					dragFloatingBar(chart, SECOND_POINT, 19, 40);

					expect(chart.data.datasets[1].data[1]).toEqual([10, 30]);
					expect(chart.data.datasets[0].data[1]).toBe(40);
				});

				it("drags a floating bar of a bar dataset in a chart of another type", () => {
					const chart = createChart<any, unknown[]>({
						type: "line",
						data: {
							labels: ["a", "b"],
							datasets: [
								{
									type: "bar",
									data: [
										[5, 10],
										[10, 20],
									],
								},
								{ data: [30, 40] },
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData: { round: 0 } },
						},
					});

					dragFloatingBar(chart, SECOND_POINT, 19, 30);

					expect(chart.data.datasets[0].data[1]).toEqual([10, 30]);
				});

				it("drags a line point after a floating bar in a chart that sets the type for each dataset", () => {
					const chart = createChart<any, unknown[]>({
						data: {
							labels: ["a", "b"],
							datasets: [
								{
									type: "bar",
									data: [
										[5, 10],
										[10, 20],
									],
								},
								{ type: "line", data: [30, 40] },
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData: { round: 0 } },
						},
					} as any);

					dragFloatingBar(chart, SECOND_POINT, 19, 30);
					dragDataPoint(chart, { datasetIndex: 1, index: 1 }, { y: 25 });

					expect(chart.data.datasets[0].data[1]).toEqual([10, 30]);
					expect(chart.data.datasets[1].data[1]).toBe(25);
				});

				it("resizes a floating bar given as date strings at the end that is closer to the cursor", () => {
					const DAY_MS = 24 * 60 * 60 * 1000;
					const day = (dayOfMonth: number) =>
						new Date(Date.UTC(2026, 0, dayOfMonth)).getTime();
					const end = new Date(day(15)).toISOString();
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							labels: ["a", "b"],
							datasets: [
								{
									data: [
										[day(2), day(5)],
										[new Date(day(5)).toISOString(), end],
									],
								},
							],
						},
						options: {
							indexAxis: "y",
							scales: { x: { type: "time", min: day(1), max: day(31) } },
							plugins: { dragData: { dragX: true } },
						},
					});

					dragFloatingBar(chart, SECOND_POINT, day(6), day(3));

					const bar = chart.data.datasets[0].data[1] as [number, string];
					expect((bar[0] - day(3)) / DAY_MS).toBeCloseTo(0, DRAG_PRECISION);
					expect(bar[1]).toBe(end);
				});

				it.each(["resize", "move"] as const)(
					"does not grab a floating bar whose value axis is disabled (floatingBarMode: %s)",
					(floatingBarMode) => {
						const onDragStart = vi.fn();
						const chart = createFloatingBarChart(
							// the x-axis is enabled, but bars are dragged along their value axis only
							{ floatingBarMode, dragX: true, onDragStart },
							{ dragData: { dragY: false } },
						);

						dragFloatingBar(chart, SECOND_POINT, 19, 30);

						expect(onDragStart).not.toHaveBeenCalled();
						expect(chart.data.datasets[0].data[1]).toEqual([10, 20]);
					},
				);

				it("resizes a floating bar on a stacked scale by its own values (floatingBarMode: resize)", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							labels: ["a", "b"],
							datasets: [
								{
									data: [
										[0, 10],
										[0, 10],
									],
								},
								{
									data: [
										[0, 5],
										[0, 5],
									],
								},
							],
						},
						options: {
							scales: {
								x: { stacked: true },
								y: { stacked: true, min: 0, max: 50 },
							},
							plugins: { dragData: { round: 0 } },
						},
					});

					// Chart.js draws the upper bar of "b" offset by the bar below it, i.e. from 10 to 15;
					// its end takes the value under the cursor, so it is then drawn from 10 to 32
					dragFloatingBar(chart, { datasetIndex: 1, index: 1 }, 14, 22);

					expect(chart.data.datasets[1].data[1]).toEqual([0, 22]);
					expect(chart.data.datasets[0].data[1]).toEqual([0, 10]);
				});

				describe("floatingBarMode: 'move'", () => {
					it.each([
						["vertical", "x"],
						["horizontal (indexAxis: 'y')", "y"],
					] as const)(
						"moves a whole %s floating bar, keeping its size & extra elements, within the scale's bounds",
						(_orientation, indexAxis) => {
							const valueAxis = indexAxis === "y" ? "x" : "y";
							const chart = createChart<"bar", unknown[]>({
								type: "bar",
								data: {
									labels: ["a", "b"],
									datasets: [
										{
											data: [
												[5, 10],
												[10, 20, { id: 7 }],
											],
										},
									],
								},
								options: {
									indexAxis,
									scales: { [valueAxis]: { min: 0, max: 50 } },
									plugins: {
										dragData: {
											floatingBarMode: "move",
											round: 0,
											dragX: true,
										},
									},
								},
							});

							// grab the bar in its middle & move the cursor by 10 units
							dragFloatingBar(chart, SECOND_POINT, 15, 25);
							expect(chart.data.datasets[0].data[1]).toEqual([
								20,
								30,
								{ id: 7 },
							]);

							// a move beyond the scale's max stops the bar at the max
							dragFloatingBar(chart, SECOND_POINT, 25, 60);
							expect(chart.data.datasets[0].data[1]).toEqual([
								40,
								50,
								{ id: 7 },
							]);
						},
					);

					it("moves a floating bar on a time scale", () => {
						const DAY_MS = 24 * 60 * 60 * 1000;
						const day = (dayOfMonth: number) =>
							new Date(Date.UTC(2026, 0, dayOfMonth)).getTime();
						const chart = createChart<"bar", unknown[]>({
							type: "bar",
							data: {
								labels: ["a", "b"],
								datasets: [
									{
										data: [
											[day(2), day(5)],
											// dates as strings are parsed by the time scale
											[
												new Date(day(5)).toISOString(),
												new Date(day(15)).toISOString(),
											],
										],
									},
								],
							},
							options: {
								indexAxis: "y",
								scales: { x: { type: "time", min: day(1), max: day(31) } },
								plugins: { dragData: { floatingBarMode: "move", dragX: true } },
							},
						});

						dragFloatingBar(chart, SECOND_POINT, day(10), day(13));

						const [start, end] = chart.data.datasets[0].data[1] as number[];
						expect((start - day(8)) / DAY_MS).toBeCloseTo(0, DRAG_PRECISION);
						expect(end - start).toBe(day(15) - day(5));
					});

					it("moves a floating bar on a stacked scale by the distance the cursor moved", () => {
						const chart = createChart<"bar", unknown[]>({
							type: "bar",
							data: {
								labels: ["a", "b"],
								datasets: [
									{
										data: [
											[0, 10],
											[0, 10],
										],
									},
									{
										data: [
											[0, 5],
											[0, 5],
										],
									},
								],
							},
							options: {
								scales: {
									x: { stacked: true },
									y: { stacked: true, min: 0, max: 50 },
								},
								plugins: { dragData: { floatingBarMode: "move", round: 0 } },
							},
						});

						// Chart.js draws the upper bar of "b" offset by the bar below it, i.e. from 10 to 15
						dragFloatingBar(chart, { datasetIndex: 1, index: 1 }, 12.5, 22.5);

						expect(chart.data.datasets[1].data[1]).toEqual([10, 15]);
						expect(chart.data.datasets[0].data[1]).toEqual([0, 10]);
					});

					/** snaps both ends of a bar to multiples of 10 */
					const toTens = (value: unknown) =>
						(value as number[]).map((end) => Math.round(end / 10) * 10);

					it("passes the whole moved bar to the magnet when the drag ends", () => {
						const magnetTo = vi.fn(toTens);
						const onDrag = vi.fn();
						const chart = createFloatingBarChart({
							floatingBarMode: "move",
							round: 0,
							magnet: { to: magnetTo as any },
							onDrag,
						});

						// [10, 20] moved by 13 units
						dragFloatingBar(chart, SECOND_POINT, 15, 28);

						expect(onDrag.mock.calls[0][3]).toEqual([23, 33]);
						expect(magnetTo).toHaveBeenCalledExactlyOnceWith([23, 33]);
						expect(chart.data.datasets[0].data[1]).toEqual([20, 30]);
					});

					it("snaps the whole moved bar on every move with magnet.applyDuringDrag, measuring the distance from the drag start", () => {
						const onDrag = vi.fn();
						const chart = createFloatingBarChart({
							floatingBarMode: "move",
							round: 0,
							magnet: { to: toTens as any, applyDuringDrag: true },
							onDrag,
						});

						// [10, 20] moved by 6 units, then by 12 units: [16, 26] & [22, 32] before the magnet
						dragFloatingBar(chart, SECOND_POINT, 15, 27, { moves: 2 });

						expect(onDrag.mock.calls.map((call) => call[3])).toEqual([
							[20, 30],
							[20, 30],
						]);
						expect(chart.data.datasets[0].data[1]).toEqual([20, 30]);
					});

					it("stores an array returned by onDrag as is & keeps moving the bar from where it was grabbed", () => {
						const computed: unknown[] = [];
						const chart = createFloatingBarChart({
							floatingBarMode: "move",
							round: 0,
							// the bar may not start above 12
							onDrag: (_event, _datasetIndex, _index, value) => {
								const [start, end] = value as number[];
								computed.push(value);

								if (start > 12) return [12, 12 + end - start];
							},
						});

						// [10, 20] moved by 5 units (replaced), then by 10 units (replaced)
						dragFloatingBar(chart, SECOND_POINT, 15, 25, { moves: 2 });

						// the 2nd move is measured from the bar as it was grabbed, not from the returned one
						expect(computed).toEqual([
							[15, 25],
							[20, 30],
						]);
						expect(chart.data.datasets[0].data[1]).toEqual([12, 22]);
					});

					it("stores an array returned by onDragEnd as the final value of the moved bar", () => {
						const chart = createFloatingBarChart({
							floatingBarMode: "move",
							round: 0,
							onDragEnd: () => [1, 2],
						});

						dragFloatingBar(chart, SECOND_POINT, 15, 25);

						expect(chart.data.datasets[0].data[1]).toEqual([1, 2]);
					});
				});
			});

			it("moves a stacked bar segment by the distance the cursor moved, not to the cursor position", () => {
				const chart = createChart({
					type: "bar",
					data: {
						labels: ["a", "b"],
						datasets: [{ data: [10, 10] }, { data: [5, 5] }],
					},
					options: {
						scales: {
							x: { stacked: true },
							y: { stacked: true, min: 0, max: 50 },
						},
					},
				});
				// the top of the second (upper) segment of bar "b" is at 10 + 5 = 15
				const top = getDataPointPixelPosition(chart, {
					datasetIndex: 1,
					index: 1,
				});

				// grab the segment just below its top edge & raise the cursor by 10 units (as if moving the top edge to 25)
				dragBetweenPixels(
					chart,
					{ x: top.x, y: top.y + BAR_GRAB_INSET_PX },
					{
						x: top.x,
						y: chart.scales.y.getPixelForValue(25) + BAR_GRAB_INSET_PX,
					},
				);

				expect(chart.data.datasets[1].data[1]).toBeCloseTo(15, DRAG_PRECISION);
				// the lower segment is not affected
				expect(chart.data.datasets[0].data[1]).toBe(10);
			});

			it("drags a radar chart point outwards along its axis", () => {
				const chart = createChart({
					type: "radar",
					data: {
						labels: ["a", "b", "c", "d"],
						datasets: [{ data: [10, 20, 30, 40] }],
					},
					options: { scales: { r: { min: 0, max: 50 } } },
				});
				const rScale = chart.scales.r as any;
				// the first point lies on the vertical axis above the chart's center
				const start = getDataPointPixelPosition(chart, {
					datasetIndex: 0,
					index: 0,
				});

				dragBetweenPixels(chart, start, {
					x: rScale.xCenter,
					y: rScale.yCenter - rScale.getDistanceFromCenterForValue(35),
				});

				expect(chart.data.datasets[0].data[0]).toBeCloseTo(35, DRAG_PRECISION);
			});
		});

		describe("object data points & the parsing option", () => {
			it("writes the dragged coordinates under the parsing keys, preserving the other properties", () => {
				const chart = createChart({
					type: "line",
					data: {
						datasets: [
							{
								data: [
									{ time: 10, percentage: 10, uuid: "a" },
									{ time: 20, percentage: 20, uuid: "b" },
								],
							},
						],
					},
					options: {
						parsing: { xAxisKey: "time", yAxisKey: "percentage" },
						scales: {
							x: { type: "linear", min: 0, max: 50 },
							y: { min: 0, max: 50 },
						},
						plugins: { dragData: { dragX: true } },
					},
				});

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					time: expect.closeTo(40, DRAG_PRECISION),
					percentage: expect.closeTo(35, DRAG_PRECISION),
					uuid: "b",
				});
				expect(chart.data.datasets[0].data[0]).toEqual({
					time: 10,
					percentage: 10,
					uuid: "a",
				});
			});

			it("passes the object data point to the callbacks & to magnet.to", () => {
				const onDrag = vi.fn(),
					onDragEnd = vi.fn(),
					magnetTo = vi.fn((point: any) => ({
						...point,
						percentage: Math.round(point.percentage),
					}));
				const chart = createLineChart(
					{ onDrag, onDragEnd, magnet: { to: magnetTo } },
					{
						data: [
							{ time: 0, percentage: 10 },
							{ time: 1, percentage: 20 },
						],
						parsing: { xAxisKey: "time", yAxisKey: "percentage" },
					},
				);

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				const dragged = {
					time: 1,
					percentage: expect.closeTo(35, DRAG_PRECISION),
				};
				expect(onDrag).toHaveBeenLastCalledWith(
					expect.anything(),
					0,
					1,
					dragged,
				);
				expect(magnetTo).toHaveBeenCalledWith(dragged);
				expect(onDragEnd).toHaveBeenCalledWith(
					expect.anything(),
					0,
					1,
					chart.data.datasets[0].data[1],
				);
				expect(chart.data.datasets[0].data[1]).toEqual({
					time: 1,
					percentage: 35,
				});
			});

			it("merges the dataset's parsing keys with the chart's ones (as chart.js does) & supports nested & escaped keys", () => {
				const chart = createChart({
					type: "line",
					data: {
						datasets: [
							{
								data: [
									{ time: 10, stats: { "value.max": 10 } },
									{ time: 20, stats: { "value.max": 20 } },
								],
								parsing: { yAxisKey: "stats.value\\.max" },
							},
						],
					},
					options: {
						parsing: { xAxisKey: "time", yAxisKey: "percentage" },
						scales: {
							x: { type: "linear", min: 0, max: 50 },
							y: { min: 0, max: 50 },
						},
						plugins: { dragData: { dragX: true } },
					},
				});

				dragDataPoint(chart, SECOND_POINT, { x: 40, y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					time: expect.closeTo(40, DRAG_PRECISION),
					stats: { "value.max": expect.closeTo(35, DRAG_PRECISION) },
				});
			});

			it("keeps arrays along a nested key path arrays", () => {
				const chart = createLineChart(undefined, {
					data: [
						{ x: "a", vals: [0, 10] },
						{ x: "b", vals: [0, 20] },
					],
					parsing: { yAxisKey: "vals.1" },
				});

				dragDataPoint(chart, SECOND_POINT, { y: 35 });

				expect(chart.data.datasets[0].data[1]).toEqual({
					x: "b",
					vals: [0, expect.closeTo(35, DRAG_PRECISION)],
				});
			});

			it("rounds each coordinate with the per-axis `round` of its axis, whatever its key", () => {
				const chart = createChart({
					type: "line",
					data: {
						datasets: [
							{
								data: [
									{ time: 10, percentage: 10 },
									{ time: 20, percentage: 20 },
								],
							},
						],
					},
					options: {
						parsing: { xAxisKey: "time", yAxisKey: "percentage" },
						scales: {
							x: { type: "linear", min: 0, max: 50 },
							y: { min: 0, max: 50 },
						},
						plugins: { dragData: { dragX: true, round: { x: -1, y: 0 } } },
					},
				});

				dragDataPoint(chart, SECOND_POINT, { x: 40.3, y: 35.3 });

				const { time, percentage } = chart.data.datasets[0].data[1] as any;
				// a negative number of decimal places does not round
				expect(time).not.toBe(Math.round(time));
				expect(time).toBeCloseTo(40.3, DRAG_PRECISION);
				expect(percentage).toBe(35);
			});

			it.each([
				["only y by default", {}, [20, 40]],
				["x as well with dragX: true", { dragX: true }, [35, 40]],
			])(
				"drags an [x, y] array of a line chart, which stays an array: %s",
				(_description, dragData, expected) => {
					const chart = createChart<"line", unknown[]>({
						type: "line",
						data: {
							datasets: [
								{
									data: [
										[10, 10],
										[20, 20],
										[30, 30, "kept"],
									],
								},
							],
						},
						options: {
							scales: {
								x: { type: "linear", min: 0, max: 50 },
								y: { min: 0, max: 50 },
							},
							plugins: { dragData: { round: 0, ...dragData } },
						},
					});

					dragDataPoint(chart, SECOND_POINT, { x: 35, y: 40 });
					dragDataPoint(chart, { datasetIndex: 0, index: 2 }, { y: 5 });

					expect(chart.data.datasets[0].data).toEqual([
						[10, 10],
						expected,
						[30, 5, "kept"],
					]);
				},
			);

			it("does not drag a dataset whose data is an object", () => {
				const onDragStart = vi.fn();
				const data = { a: 10, b: 20, c: 30 };
				const chart = createChart<"bar", any>({
					type: "bar",
					data: { datasets: [{ data }] },
					options: {
						scales: { y: { min: 0, max: 50 } },
						plugins: { dragData: { onDragStart } },
					},
				});
				const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

				dragBetweenPixels(
					chart,
					{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
					{ x: topEdge.x, y: chart.scales.y.getPixelForValue(40) },
				);

				expect(onDragStart).not.toHaveBeenCalled();
				expect(chart.data.datasets[0].data).toEqual({ a: 10, b: 20, c: 30 });
			});

			it("drags the object points of a line dataset in a bar chart along both axes", () => {
				const chart = createChart<any, unknown[]>({
					type: "bar",
					data: {
						datasets: [
							{
								type: "line",
								data: [
									{ x: 10, y: 10 },
									{ x: 20, y: 20 },
								],
							},
							{ data: [{ x: 15, y: 5 }] },
						],
					},
					options: {
						scales: {
							x: { type: "linear", min: 0, max: 50 },
							y: { min: 0, max: 50 },
						},
						plugins: { dragData: { dragX: true, round: 0 } },
					},
				});

				dragDataPoint(chart, SECOND_POINT, { x: 30, y: 40 });

				expect(chart.data.datasets[0].data[1]).toEqual({ x: 30, y: 40 });
			});

			describe("bars", () => {
				/** drags the end of the second bar of a horizontal bar chart to x = 35 */
				function dragHorizontalBarEnd(chart: Chart<"bar", unknown[]>) {
					const barEnd = getDataPointPixelPosition(chart, SECOND_POINT);

					dragBetweenPixels(
						chart,
						{ x: barEnd.x - BAR_GRAB_INSET_PX, y: barEnd.y },
						{
							x: chart.scales.x.getPixelForValue(35),
							// also move across the categories, which must not change the index of the bar
							y: barEnd.y - 100,
						},
					);
				}

				it.each([
					["with dragY left enabled", {}],
					["with dragY: false", { dragY: false }],
				])(
					"drags a horizontal bar (indexAxis: 'y') with custom keys along the x-axis only (%s)",
					(_description, dragData) => {
						const chart = createChart<"bar", unknown[]>({
							type: "bar",
							data: {
								datasets: [
									{
										data: [
											{ name: "a", amount: 10 },
											{ name: "b", amount: 20 },
										],
									},
								],
							},
							options: {
								indexAxis: "y",
								parsing: { xAxisKey: "amount", yAxisKey: "name" },
								scales: { x: { min: 0, max: 50 } },
								plugins: { dragData: { dragX: true, ...dragData } },
							},
						});

						dragHorizontalBarEnd(chart);

						expect(chart.data.datasets[0].data[1]).toEqual({
							name: "b",
							amount: expect.closeTo(35, DRAG_PRECISION),
						});
					},
				);

				it("does not write the index key of a horizontal { x, y } bar", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							datasets: [
								{
									data: [
										{ x: 10, y: "a" },
										{ x: 20, y: "b" },
									],
								},
							],
						},
						options: {
							indexAxis: "y",
							scales: { x: { min: 0, max: 50 } },
							plugins: { dragData: { dragX: true } },
						},
					});

					dragHorizontalBarEnd(chart);

					expect(chart.data.datasets[0].data[1]).toEqual({
						x: expect.closeTo(35, DRAG_PRECISION),
						y: "b",
					});
				});

				it("does not write the index key of a vertical { x, y } bar with dragX enabled", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							datasets: [
								{
									data: [
										{ x: "a", y: 10 },
										{ x: "b", y: 20 },
									],
								},
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData: { dragX: true } },
						},
					});
					const top = getDataPointPixelPosition(chart, SECOND_POINT);

					dragBetweenPixels(
						chart,
						{ x: top.x, y: top.y + BAR_GRAB_INSET_PX },
						{ x: top.x - 100, y: chart.scales.y.getPixelForValue(35) },
					);

					expect(chart.data.datasets[0].data[1]).toEqual({
						x: "b",
						y: expect.closeTo(35, DRAG_PRECISION),
					});
				});

				it("writes the value, not the index key, of a bar whose dataset sets indexAxis: 'y' itself", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							datasets: [
								{
									indexAxis: "y",
									data: [
										{ y: "a", x: 10 },
										{ y: "b", x: 20 },
									],
								},
							],
						},
						options: {
							scales: {
								x: { type: "linear", min: 0, max: 50 },
								y: { type: "category" },
							},
							plugins: { dragData: { dragX: true } },
						},
					});

					dragHorizontalBarEnd(chart);

					expect(chart.data.datasets[0].data[1]).toEqual({
						y: "b",
						x: expect.closeTo(35, DRAG_PRECISION),
					});
				});

				it("does not write the index key of a bar dataset in a line chart with dragX enabled", () => {
					const chart = createChart<any, unknown[]>({
						type: "line",
						data: {
							datasets: [
								{
									type: "bar",
									data: [
										{ x: "a", y: 10 },
										{ x: "b", y: 20 },
									],
								},
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData: { dragX: true } },
						},
					});
					const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

					dragBetweenPixels(
						chart,
						{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
						{ x: topEdge.x - 100, y: chart.scales.y.getPixelForValue(35) },
					);

					expect(chart.data.datasets[0].data[1]).toEqual({
						x: "b",
						y: expect.closeTo(35, DRAG_PRECISION),
					});
				});

				/** a bar chart with the object floating bars [5, 10] & [10, 20] on a [0, 50] y-axis */
				function createObjectFloatingBarChart(
					dragData?: NonNullable<ChartOptions<"bar">["plugins"]>["dragData"],
				) {
					return createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							datasets: [
								{
									data: [
										{ x: "a", y: [5, 10] },
										{ x: "b", y: [10, 20], id: 7 },
									],
								},
							],
						},
						options: {
							scales: { y: { min: 0, max: 50 } },
							plugins: { dragData },
						},
					});
				}

				it("drags the end of an object floating bar that is closer to the cursor", () => {
					const chart = createObjectFloatingBarChart();
					const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

					dragBetweenPixels(
						chart,
						{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
						{ x: topEdge.x, y: chart.scales.y.getPixelForValue(40) },
					);

					expect(chart.data.datasets[0].data[1]).toEqual({
						x: "b",
						y: [10, expect.closeTo(40, DRAG_PRECISION)],
						id: 7,
					});
				});

				it.each([null, [1], [1, NaN], 15])(
					"ignores an object returned by onDragEnd whose value is %j instead of a floating bar",
					(y) => {
						const chart = createObjectFloatingBarChart({
							round: 0,
							onDragEnd: (() => ({ x: "b", y })) as any,
						});
						const topEdge = getDataPointPixelPosition(chart, SECOND_POINT);

						dragBetweenPixels(
							chart,
							{ x: topEdge.x, y: topEdge.y + BAR_GRAB_INSET_PX },
							{ x: topEdge.x, y: chart.scales.y.getPixelForValue(40) },
						);

						expect(chart.data.datasets[0].data[1]).toEqual({
							x: "b",
							y: [10, 40],
							id: 7,
						});
					},
				);

				it("moves a whole object floating bar with floatingBarMode: 'move' & passes the object to the magnet", () => {
					const magnetTo = vi.fn((point: any) => point);
					const chart = createObjectFloatingBarChart({
						floatingBarMode: "move",
						round: 0,
						magnet: { to: magnetTo },
					});
					const { x } = getDataPointPixelPosition(chart, SECOND_POINT);
					const y = (value: number) => chart.scales.y.getPixelForValue(value);

					// grab the bar in its middle & move the cursor by 10 units
					dragBetweenPixels(chart, { x, y: y(15) }, { x, y: y(25) });

					expect(magnetTo).toHaveBeenCalledExactlyOnceWith({
						x: "b",
						y: [20, 30],
						id: 7,
					});
					expect(chart.data.datasets[0].data[1]).toEqual({
						x: "b",
						y: [20, 30],
						id: 7,
					});
					// the object of the chart's data is replaced, not mutated
					expect(chart.data.datasets[0].data[0]).toEqual({
						x: "a",
						y: [5, 10],
					});
				});

				it("moves an object stacked bar segment by the distance the cursor moved", () => {
					const chart = createChart<"bar", unknown[]>({
						type: "bar",
						data: {
							datasets: [
								{
									data: [
										{ label: "a", v: 10 },
										{ label: "b", v: 10 },
									],
								},
								{
									data: [
										{ label: "a", v: 5 },
										{ label: "b", v: 5 },
									],
								},
							],
						},
						options: {
							parsing: { xAxisKey: "label", yAxisKey: "v" },
							scales: {
								x: { stacked: true },
								y: { stacked: true, min: 0, max: 50 },
							},
						},
					});
					const top = getDataPointPixelPosition(chart, {
						datasetIndex: 1,
						index: 1,
					});

					dragBetweenPixels(
						chart,
						{ x: top.x, y: top.y + BAR_GRAB_INSET_PX },
						{
							x: top.x,
							y: chart.scales.y.getPixelForValue(25) + BAR_GRAB_INSET_PX,
						},
					);

					expect(chart.data.datasets[1].data[1]).toEqual({
						label: "b",
						v: expect.closeTo(15, DRAG_PRECISION),
					});
				});
			});

			it.each([
				["radar", {}, "r"],
				["polarArea", { key: "value" }, "value"],
			] as const)(
				"writes the dragged value of a %s chart's object data point under the parsing key",
				(type, parsing, key) => {
					const chart = createChart({
						type,
						data: {
							labels: ["a", "b", "c", "d"],
							datasets: [
								{
									data: [10, 20, 30, 40].map((value, index) => ({
										[key]: value,
										id: index,
									})),
									parsing,
								},
							],
						},
						options: { scales: { r: { min: 0, max: 50 } } },
					} as any);
					const rScale = chart.scales.r as any;
					const point = { datasetIndex: 0, index: 0 };
					const element = chart.getDatasetMeta(0).data[0] as any;
					// the polar area segment is grabbed at its outer edge's middle
					const start =
						type === "radar"
							? getDataPointPixelPosition(chart, point)
							: element.getCenterPoint();
					const angle = Math.atan2(
						start.y - rScale.yCenter,
						start.x - rScale.xCenter,
					);
					const distance = rScale.getDistanceFromCenterForValue(35);

					dragBetweenPixels(chart, start, {
						x: rScale.xCenter + Math.cos(angle) * distance,
						y: rScale.yCenter + Math.sin(angle) * distance,
					});

					expect(chart.data.datasets[0].data[0]).toEqual({
						[key]: expect.closeTo(35, DRAG_PRECISION),
						id: 0,
					});
				},
			);

			describe("values returned by onDrag & onDragEnd", () => {
				/** a line chart with the points { time, stats: { percentage }, uuid } */
				function createNestedKeysChart(dragData: LineDragDataOptions) {
					return createLineChart(dragData, {
						data: [
							{ time: 0, stats: { percentage: 10 }, uuid: "a" },
							{ time: 1, stats: { percentage: 20 }, uuid: "b" },
						],
						parsing: { xAxisKey: "time", yAxisKey: "stats.percentage" },
					});
				}

				it.each(["onDrag", "onDragEnd"] as const)(
					"merges an object returned by %s that has the coordinates under the parsing keys",
					(callback) => {
						const chart = createNestedKeysChart({
							[callback]: () => ({ time: 1, stats: { percentage: 12.5 } }),
						});

						dragDataPoint(chart, SECOND_POINT, { y: 35 });

						expect(chart.data.datasets[0].data[1]).toEqual({
							time: 1,
							stats: { percentage: 12.5 },
							uuid: "b",
						});
					},
				);

				it.each(["onDrag", "onDragEnd"] as const)(
					"ignores an object returned by %s that has the coordinates under other keys",
					(callback) => {
						const chart = createNestedKeysChart({
							round: 0,
							[callback]: () => ({ x: 1, y: 12.5 }),
						});

						dragDataPoint(chart, SECOND_POINT, { y: 35 });

						expect(chart.data.datasets[0].data[1]).toEqual({
							time: 1,
							stats: { percentage: 35 },
							uuid: "b",
						});
					},
				);

				it("merges an object returned by onDrag into the object data point of a radar chart", () => {
					const chart = createChart({
						type: "radar",
						data: {
							labels: ["a", "b", "c", "d"],
							datasets: [
								{
									data: [10, 20, 30, 40].map((r, id) => ({ r, id })),
								},
							],
						},
						options: {
							scales: { r: { min: 0, max: 50 } },
							plugins: { dragData: { onDrag: () => ({ r: 12.5 }) } },
						},
					} as any);
					const rScale = chart.scales.r as any;

					dragBetweenPixels(
						chart,
						getDataPointPixelPosition(chart, { datasetIndex: 0, index: 0 }),
						{
							x: rScale.xCenter,
							y: rScale.yCenter - rScale.getDistanceFromCenterForValue(35),
						},
					);

					expect(chart.data.datasets[0].data[0]).toEqual({ r: 12.5, id: 0 });
				});
			});
		});

		describe("pie & doughnut charts", () => {
			it.each(["pie", "doughnut"] as const)(
				"moves the end boundary of a %s arc grabbed in its middle by the angle the cursor moved",
				(type) => {
					const chart = createArcChart(type, [{ data: [1, 2, 3, 4] }]);
					const before = getArc(chart, { datasetIndex: 0, index: 2 });

					dragArc(
						chart,
						{ datasetIndex: 0, index: 2 },
						(before.startAngle + before.endAngle) / 2,
						[10 * DEG],
					);

					// the boundary lands under the cursor, after the chart re-laid out all arcs
					expectAngleCloseTo(
						getArc(chart, { datasetIndex: 0, index: 2 }).endAngle,
						before.endAngle + 10 * DEG,
					);
					expect(chart.data.datasets[0].data).toEqual([
						1,
						2,
						expect.any(Number),
						4,
					]);
					expect(chart.data.datasets[0].data[2]).toBeGreaterThan(3);
				},
			);

			it("keeps the sign of a negative value, which Chart.js draws like a positive one", () => {
				const chart = createArcChart("pie", [{ data: [-1, 2, 3, 4] }]);
				const before = getArc(chart, { datasetIndex: 0, index: 0 });

				dragArc(
					chart,
					{ datasetIndex: 0, index: 0 },
					(before.startAngle + before.endAngle) / 2,
					[10 * DEG],
				);

				expectAngleCloseTo(
					getArc(chart, { datasetIndex: 0, index: 0 }).endAngle,
					before.endAngle + 10 * DEG,
				);
				expect(chart.data.datasets[0].data[0]).toBeLessThan(-1);
			});

			it("does not move an arc that is smaller than the minimum size to it, but lets it grow", () => {
				// the first arc has 1 % of the circle
				const chart = createArcChart("pie", [{ data: [1, 99, 0, 0] }]);
				const first = { datasetIndex: 0, index: 0 };
				const { startAngle, endAngle } = getArc(chart, first);

				dragArc(chart, first, (startAngle + endAngle) / 2, [-0.5 * DEG]);

				expect(chart.data.datasets[0].data[0]).toBe(1);

				dragArc(chart, first, (startAngle + endAngle) / 2, [1 * DEG]);

				expect(chart.data.datasets[0].data[0]).toBeGreaterThan(1);
				expect(chart.data.datasets[0].data[0]).toBeLessThan(
					(99 * MIN_ARC_SHARE) / (1 - MIN_ARC_SHARE),
				);
			});

			it("follows the cursor over many moves, also beyond half a turn", () => {
				const chart = createArcChart("pie", [{ data: [1, 1, 1, 1] }]);
				const before = getArc(chart, { datasetIndex: 0, index: 0 });

				// 200 degrees clockwise in 20 moves
				dragArc(
					chart,
					{ datasetIndex: 0, index: 0 },
					before.endAngle - 5 * DEG,
					Array(20).fill(10 * DEG),
				);

				expectAngleCloseTo(
					getArc(chart, { datasetIndex: 0, index: 0 }).endAngle,
					before.endAngle + 200 * DEG,
				);
				// (b * O - C * P) / (C - b) with b = 290 degrees, C = 360 degrees, O = 3 & P = 0
				expect(chart.data.datasets[0].data[0]).toBeCloseTo(
					(290 * 3) / 70,
					DRAG_PRECISION,
				);
			});

			it("keeps an arc dragged counter-clockwise past its start at the minimum size, & it can be grabbed again", () => {
				const chart = createArcChart("pie", [{ data: [1, 1, 1, 1] }]);
				const arc = { datasetIndex: 0, index: 1 };
				const before = getArc(chart, arc);

				// from the end of the arc to 3 degrees before its start
				dragArc(chart, arc, before.endAngle - 1 * DEG, [-93 * DEG]);

				const minValue = (3 * MIN_ARC_SHARE) / (1 - MIN_ARC_SHARE);
				expect(chart.data.datasets[0].data).toEqual([
					1,
					expect.closeTo(minValue, 6),
					1,
					1,
				]);

				// the arc can still be grabbed (in its middle) & dragged back
				const shrunk = getArc(chart, arc);
				dragArc(chart, arc, (shrunk.startAngle + shrunk.endAngle) / 2, [
					60 * DEG,
				]);
				expect(chart.data.datasets[0].data[1]).toBeGreaterThan(minValue);
			});

			it("limits the arc to all but the minimum share of the circumference", () => {
				const chart = createArcChart("doughnut", [{ data: [1, 1, 1, 1] }], {
					rotation: -90,
					circumference: 180,
				});
				const arc = { datasetIndex: 0, index: 2 };

				// beyond the end of the half doughnut
				dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [60 * DEG]);

				expect(chart.data.datasets[0].data[2]).toBeCloseTo(
					(3 * (1 - MIN_ARC_SHARE)) / MIN_ARC_SHARE,
				);
			});

			it("does not wrap an arc dragged beyond the end of a half doughnut around", () => {
				const chart = createArcChart("doughnut", [{ data: [1, 1, 1, 1] }], {
					rotation: -90,
					circumference: 180,
				});
				const arc = { datasetIndex: 0, index: 2 };
				const before = getArc(chart, arc);

				// beyond the end of the half doughnut, then back by more than the overshoot
				dragArc(chart, arc, before.endAngle - 1 * DEG, [
					60 * DEG,
					60 * DEG,
					-129 * DEG,
				]);

				expectAngleCloseTo(
					getArc(chart, arc).endAngle,
					before.endAngle - 9 * DEG,
				);
				// (b * O - C * P) / (C - b) with b = 135 - 9 degrees, C = 180 degrees, O = 3 & P = 2
				expect(chart.data.datasets[0].data[2]).toBeCloseTo(1 / 3, 1);
			});

			it("moves the start boundary of the last arc, as its end is the end of the chart", () => {
				const chart = createArcChart("doughnut", [{ data: [1, 1, 1, 1] }], {
					rotation: -90,
					circumference: 180,
				});
				const arc = { datasetIndex: 0, index: 3 };
				const before = getArc(chart, arc);

				dragArc(chart, arc, before.startAngle + 1 * DEG, [-20 * DEG]);

				const after = getArc(chart, arc);
				expectAngleCloseTo(after.startAngle, before.startAngle - 20 * DEG);
				expectAngleCloseTo(after.endAngle, before.endAngle);
				expect(chart.data.datasets[0].data).toEqual([
					1,
					1,
					1,
					// (C * P - s * O) / s with s = 135 - 20 degrees, C = 180 degrees & P = O = 3
					expect.closeTo((65 * 3) / 115, 1),
				]);
			});

			it("ignores hidden arcs", () => {
				const chart = createArcChart("pie", [{ data: [1, 2, 3, 4] }]);
				chart.toggleDataVisibility(1);
				chart.update();
				const arc = { datasetIndex: 0, index: 2 };
				const before = getArc(chart, arc);

				dragArc(chart, arc, before.endAngle - 1 * DEG, [10 * DEG]);

				expectAngleCloseTo(
					getArc(chart, arc).endAngle,
					before.endAngle + 10 * DEG,
				);
				expect(chart.data.datasets[0].data[1]).toBe(2);
			});

			it("keeps the value of the only visible arc, which no angle determines", () => {
				const onDrag = vi.fn();
				const chart = createArcChart("pie", [{ data: [1, 2, 3, 4] }], {
					plugins: { dragData: { onDrag } },
				});
				[1, 2, 3].forEach((index) => chart.toggleDataVisibility(index));
				chart.update();

				dragArc(chart, { datasetIndex: 0, index: 0 }, 0, [10 * DEG, 10 * DEG]);

				expect(chart.data.datasets[0].data).toEqual([1, 2, 3, 4]);
				expect(onDrag.mock.calls.map((call) => call[3])).toEqual([1, 1]);
			});

			it("drags the arc of the grabbed ring of a doughnut chart with multiple datasets", () => {
				const chart = createArcChart("doughnut", [
					{ data: [1, 2, 3, 4] },
					{ data: [4, 3, 2, 1] },
				]);
				const arc = { datasetIndex: 1, index: 1 };
				const before = getArc(chart, arc);

				dragArc(chart, arc, before.endAngle - 1 * DEG, [-20 * DEG]);

				expectAngleCloseTo(
					getArc(chart, arc).endAngle,
					before.endAngle - 20 * DEG,
				);
				expect(chart.data.datasets[0].data).toEqual([1, 2, 3, 4]);
				expect(chart.data.datasets[1].data[1]).toBeLessThan(3);
			});

			it("keeps the boundary under the cursor when onDrag changes the value of another arc", () => {
				const chart = createArcChart("pie", [{ data: [1, 1, 1, 1] }], {
					plugins: {
						dragData: {
							onDrag: () => {
								chart.data.datasets[0].data[3] = 2;
							},
						},
					},
				});
				const arc = { datasetIndex: 0, index: 1 };
				const before = getArc(chart, arc);

				dragArc(chart, arc, before.endAngle - 1 * DEG, [10 * DEG, 10 * DEG]);

				expectAngleCloseTo(
					getArc(chart, arc).endAngle,
					before.endAngle + 20 * DEG,
				);
				expect(chart.data.datasets[0].data[3]).toBe(2);
			});

			it("writes the value of an object data point under the parsing key", () => {
				const chart = createArcChart("pie", [
					{
						data: [1, 2, 3, 4].map((amount, id) => ({ id, amount })),
						parsing: { key: "amount" },
					},
				]);
				const arc = { datasetIndex: 0, index: 0 };

				dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [10 * DEG]);

				expect(chart.data.datasets[0].data[0]).toEqual({
					id: 0,
					amount: expect.any(Number),
				});
				expect((chart.data.datasets[0].data[0] as any).amount).toBeGreaterThan(
					1,
				);
			});

			it.each([
				["dragY: false", { dragY: false }],
				["dragX: true, dragY: false", { dragX: true, dragY: false }],
			])("does not drag arcs with %s", (_description, dragData) => {
				const chart = createArcChart("pie", [{ data: [1, 2, 3, 4] }], {
					plugins: { dragData },
				});
				const arc = { datasetIndex: 0, index: 0 };

				dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [10 * DEG]);

				expect(chart.data.datasets[0].data).toEqual([1, 2, 3, 4]);
			});

			describe("per-dataset & per-data-point options", () => {
				/** drags the end boundary of the first arc of each of the two rings by 10 degrees */
				function dragFirstArcs(chart: Chart<any, any, any>) {
					for (const datasetIndex of [0, 1]) {
						const arc = { datasetIndex, index: 0 };

						dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [
							10 * DEG,
						]);
					}
				}

				it.each([
					["dragData: false", false],
					["dragData: { dragY: false }", { dragY: false }],
				])(
					"does not drag the arcs of a dataset with %s, but those of the other dataset",
					(_description, dragData) => {
						const chart = createArcChart("doughnut", [
							{ data: [1, 2, 3, 4], dragData },
							{ data: [1, 2, 3, 4] },
						]);

						dragFirstArcs(chart);

						expect(chart.data.datasets[0].data).toEqual([1, 2, 3, 4]);
						expect(chart.data.datasets[1].data[0]).toBeGreaterThan(1);
					},
				);

				it("drags the arcs of a dataset with dragData: { dragY: true } in a chart with dragY: false", () => {
					const chart = createArcChart(
						"doughnut",
						[
							{ data: [1, 2, 3, 4], dragData: { dragY: true } },
							{ data: [1, 2, 3, 4] },
						],
						{ plugins: { dragData: { dragY: false } } },
					);

					dragFirstArcs(chart);

					expect(chart.data.datasets[0].data[0]).toBeGreaterThan(1);
					expect(chart.data.datasets[1].data).toEqual([1, 2, 3, 4]);
				});

				it.each([
					["dragData: false", false],
					["dragData: { dragY: false }", { dragY: false }],
				])(
					"does not drag an object data point with %s, but the other ones, under the default key `value`",
					(_description, dragData) => {
						const chart = createArcChart("pie", [
							{ data: [{ value: 1, dragData }, { value: 2 }, { value: 3 }] },
						]);

						for (const index of [0, 1]) {
							const arc = { datasetIndex: 0, index };

							dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [
								10 * DEG,
							]);
						}

						expect(chart.data.datasets[0].data).toEqual([
							{ value: 1, dragData },
							{ value: expect.any(Number) },
							{ value: 3 },
						]);
						expect(
							(chart.data.datasets[0].data[1] as any).value,
						).toBeGreaterThan(2);
					},
				);
			});

			describe("rounding, magnet & values returned by the callbacks", () => {
				/**
				 * Drags the end boundary of the third arc of a pie chart with the values 1, 2, 3, 4 by 11 degrees
				 * (in 2 moves), which changes its value from 3 to about 3.83, & returns the chart.
				 */
				function dragThirdArc(
					dragData: NonNullable<ChartOptions<"pie">["plugins"]>["dragData"],
					datasets: { data: unknown[]; [key: string]: unknown }[] = [
						{ data: [1, 2, 3, 4] },
					],
				) {
					const chart = createArcChart("pie", datasets, {
						plugins: { dragData },
					});
					const arc = { datasetIndex: 0, index: 2 };

					dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [
						5 * DEG,
						6 * DEG,
					]);

					return chart;
				}

				it.each([
					["round: 0", 0, 4],
					["round: { y: 1 }", { y: 1 }, 3.8],
				])(
					"rounds the value of an arc with %s",
					(_description, round, value) => {
						expect(dragThirdArc({ round }).data.datasets[0].data[2]).toBe(
							value,
						);
					},
				);

				it("does not round the value of an arc with the `x` or `r` of a per-axis round", () => {
					const value = dragThirdArc({ round: { x: 0, r: 0 } }).data.datasets[0]
						.data[2];

					expect(value).toBeCloseTo(3.83, 1);
					expect(Number.isInteger(value)).toBe(false);
				});

				it("keeps the minimum share of an arc whose value would be rounded below it", () => {
					const chart = createArcChart("pie", [{ data: [1, 1, 1, 1] }], {
						plugins: { dragData: { round: 0 } },
					});
					const arc = { datasetIndex: 0, index: 1 };

					dragArc(chart, arc, getArc(chart, arc).endAngle - 1 * DEG, [
						-93 * DEG,
					]);

					expect(chart.data.datasets[0].data[1]).toBeCloseTo(
						(3 * MIN_ARC_SHARE) / (1 - MIN_ARC_SHARE),
						6,
					);
				});

				it("applies the magnet when the drag ends", () => {
					const onDrag = vi.fn();
					const onDragEnd = vi.fn();
					const chart = dragThirdArc({
						magnet: { to: (value) => Math.ceil(value as number) },
						onDrag,
						onDragEnd,
					});

					expect(
						onDrag.mock.calls.every((call) => !Number.isInteger(call[3])),
					).toBe(true);
					expect(chart.data.datasets[0].data[2]).toBe(4);
					expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
						expect.any(MouseEvent),
						0,
						2,
						4,
					);
				});

				it("applies the magnet on every move with applyDuringDrag", () => {
					const onDrag = vi.fn();
					const chart = dragThirdArc({
						magnet: {
							to: (value) => Math.ceil(value as number),
							applyDuringDrag: true,
						},
						onDrag,
					});

					expect(onDrag.mock.calls.map((call) => call[3])).toEqual([4, 4]);
					expect(chart.data.datasets[0].data[2]).toBe(4);
				});

				it("stores a number returned by onDrag / onDragEnd as it is, also beyond the limits of an arc", () => {
					// less than the minimum share & not rounded
					expect(
						dragThirdArc({ round: 0, onDrag: () => 0.001 }).data.datasets[0]
							.data,
					).toEqual([1, 2, 0.001, 4]);
					// more than the maximum share
					expect(
						dragThirdArc({ round: 0, onDragEnd: () => 1000 }).data.datasets[0]
							.data,
					).toEqual([1, 2, 1000, 4]);
				});

				it("merges an object returned by onDrag that has the value under the parsing key", () => {
					const chart = dragThirdArc(
						{
							// (the types of Chart.js only know numbers as the data of a pie chart)
							onDrag: (_event, _datasetIndex, _index, value) =>
								({ amount: Math.floor((value as any).amount) }) as any,
						},
						[
							{
								data: [1, 2, 3, 4].map((amount, id) => ({ id, amount })),
								parsing: { key: "amount" },
							},
						],
					);

					expect(chart.data.datasets[0].data[2]).toEqual({ id: 2, amount: 3 });
				});

				it("ignores an object returned by onDrag that lacks the value under the parsing key", () => {
					const chart = dragThirdArc({ onDrag: () => ({ value: 1 }) as any }, [
						{
							data: [1, 2, 3, 4].map((amount, id) => ({ id, amount })),
							parsing: { key: "amount" },
						},
					]);

					expect(chart.data.datasets[0].data[2]).toEqual({
						id: 2,
						amount: expect.closeTo(3.83, 1),
					});
				});
			});

			describe("tooltip", () => {
				/**
				 * Hovers the third arc, so that Chart.js shows its tooltip, drags it & returns the number of arcs
				 * that the tooltip showed at each call of onDrag.
				 */
				async function dragHoveredArc(showTooltip?: boolean) {
					const shownDuringDrag: number[] = [];
					const chart = createArcChart("pie", [{ data: [1, 2, 3, 4] }], {
						plugins: {
							dragData: {
								showTooltip,
								onDrag: () => {
									shownDuringDrag.push(
										chart.tooltip!.getActiveElements().length,
									);
								},
							},
						},
					});
					const arc = { datasetIndex: 0, index: 2 };
					const { x, y, startAngle, endAngle, outerRadius } = getArc(
						chart,
						arc,
					);
					const grabAngle = (startAngle + endAngle) / 2;

					// Chart.js handles the events of the canvas in the next animation frame
					fireEvent.mouseMove(chart.canvas, {
						clientX: x + (outerRadius / 2) * Math.cos(grabAngle),
						clientY: y + (outerRadius / 2) * Math.sin(grabAngle),
						bubbles: true,
					});
					await vi.waitFor(() =>
						expect(chart.tooltip!.getActiveElements()).toHaveLength(1),
					);

					dragArc(chart, arc, grabAngle, [3 * DEG, 3 * DEG, 3 * DEG]);

					return { chart, shownDuringDrag };
				}

				it("keeps the tooltip on the dragged arc by default, with its new value", async () => {
					const { chart, shownDuringDrag } = await dragHoveredArc();

					expect(shownDuringDrag).toEqual([1, 1, 1]);
					expect(chart.tooltip!.dataPoints[0].raw).toBe(
						chart.data.datasets[0].data[2],
					);
				});

				it("hides the tooltip from the first move of a drag until its end with showTooltip: false", async () => {
					const { chart, shownDuringDrag } = await dragHoveredArc(false);

					expect(shownDuringDrag).toEqual([1, 0, 0]);
					expect(chart.tooltip!.opacity).toBe(0);
				});
			});
		});

		describe("polar area charts: dragging segment boundaries", () => {
			it("transfers angle between the adjacent segments, moving the boundary with the cursor", () => {
				const onBoundaryDragStart = vi.fn(),
					onBoundaryDrag = vi.fn(),
					onBoundaryDragEnd = vi.fn();
				const chart = createPolarChart(undefined, {
					onBoundaryDragStart,
					onBoundaryDrag,
					onBoundaryDragEnd,
				});
				const boundaryBefore = getArc(chart, {
					datasetIndex: 0,
					index: 1,
				}).startAngle;

				dragBoundary(chart, { index: 1 }, [10 * DEG]);

				expectAngleCloseTo(
					getArc(chart, { datasetIndex: 0, index: 1 }).startAngle,
					boundaryBefore + 10 * DEG,
				);
				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(100, 0),
					expect.closeTo(80, 0),
					expect.closeTo(90),
					expect.closeTo(90),
				]);
				expect(chart.data.datasets[0].data).toEqual([40, 40, 40, 40]);
				expect(onBoundaryDragStart).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					0,
					1,
					[90, 90],
				);
				const finalAngles = getSegmentAngles(chart).slice(0, 2);
				expect(onBoundaryDrag).toHaveBeenLastCalledWith(
					expect.any(MouseEvent),
					0,
					0,
					1,
					finalAngles.map((angle) => expect.closeTo(angle)),
				);
				expect(onBoundaryDragEnd).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					0,
					0,
					1,
					finalAngles.map((angle) => expect.closeTo(angle)),
				);
			});

			it("withholds the pointerdown of a press that grabs a boundary, without starting the drag yet", () => {
				const onBoundaryDragStart = vi.fn();
				const chart = createPolarChart(undefined, { onBoundaryDragStart });
				const listener = vi.fn();
				chart.canvas.addEventListener("pointerdown", listener);
				const { x, y, outerRadius, startAngle } = getArc(chart, {
					datasetIndex: 0,
					index: 1,
				});

				fireEvent(
					chart.canvas,
					new MouseEvent("pointerdown", {
						clientX: x + (outerRadius / 2) * Math.cos(startAngle),
						clientY: y + (outerRadius / 2) * Math.sin(startAngle),
						button: 0,
						bubbles: true,
					}),
				);

				expect(listener).not.toHaveBeenCalled();
				// the drag itself starts with the mousedown or touchstart that follows
				expect(onBoundaryDragStart).not.toHaveBeenCalled();
				const state = ChartJSDragDataPlugin.statesStore.get(chart.id)!;
				expect(state.element).toBeNull();
				expect(state.boundaryDrag).toBeUndefined();
			});

			it("applies the angles to all polar area datasets of the chart", () => {
				const chart = createPolarChart([
					{ data: [40, 40, 40, 40] },
					{ data: [30, 20, 30, 20] },
				]);

				dragBoundary(chart, { index: 1 }, [10 * DEG]);

				expect(getSegmentAngles(chart, 0)[0]).toBeCloseTo(100, 0);
				expect(getSegmentAngles(chart, 1)).toEqual(
					getSegmentAngles(chart, 0).map((angle) => expect.closeTo(angle)),
				);
				// the `angle` option of the datasets is now a function
				expect(
					chart.data.datasets.map((dataset) => typeof (dataset as any).angle),
				).toEqual(["function", "function"]);
			});

			it("grabs the nearest boundary", () => {
				const onBoundaryDragStart = vi.fn();
				const chart = createPolarChart(
					[
						{ data: [40, 40, 40, 40], angle: [90, 90, 90, 90] },
						{ data: [40, 40, 40, 40], angle: [86, 94, 90, 90] },
					],
					{ onBoundaryDragStart, polarArea: { boundaryHitTolerancePx: 100 } },
				);

				// 1 degree after the boundary of the second dataset, 3 degrees before the one of the first dataset
				dragBoundary(chart, { datasetIndex: 1, index: 1 }, [], 1 * DEG);

				expect(onBoundaryDragStart).toHaveBeenCalledWith(
					expect.anything(),
					1,
					0,
					1,
					[86, 94],
				);
			});

			it("follows the cursor over many moves, also beyond half a turn", () => {
				const chart = createPolarChart([
					{ data: [40, 40, 40, 40], angle: [20, 300, 20, 20] },
				]);

				// 200 degrees clockwise in 20 moves
				dragBoundary(chart, { index: 1 }, Array(20).fill(10 * DEG));

				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(220, 0),
					expect.closeTo(100, 0),
					expect.closeTo(20),
					expect.closeTo(20),
				]);
			});

			it("keeps both segments at least minSegmentAngleDeg wide", () => {
				const chart = createPolarChart(undefined, {
					polarArea: { minSegmentAngleDeg: 5 },
				});

				dragBoundary(chart, { index: 1 }, [120 * DEG]);

				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(175),
					expect.closeTo(5),
					expect.closeTo(90),
					expect.closeTo(90),
				]);
			});

			it("discards the new angles for which onBoundaryDrag returns false", () => {
				const chart = createPolarChart(undefined, {
					onBoundaryDrag: (_event, _datasetIndex, _left, _right, [left]) =>
						left <= 100,
				});

				dragBoundary(chart, { index: 1 }, [5 * DEG, 20 * DEG]);

				// the first move was accepted, the second one was not
				expect(getSegmentAngles(chart)[0]).toBeCloseTo(95, 0);
			});

			it.each([
				[
					"dragData: false on the dataset",
					[{ data: [40, 40, 40, 40], dragData: false }],
					undefined,
				],
				[
					"dragData: false on the data point",
					[
						{
							data: [
								{ r: 40 },
								{ r: 40, dragData: false },
								{ r: 40 },
								{ r: 40 },
							],
						},
					],
					undefined,
				],
				["dragY: false on the chart", undefined, { dragY: false }],
				[
					"dragY: false on the dataset",
					[{ data: [40, 40, 40, 40], dragData: { dragY: false } }],
					undefined,
				],
				[
					"dragY: false on the data point",
					[
						{
							data: [
								{ r: 40 },
								{ r: 40, dragData: { dragY: false } },
								{ r: 40 },
								{ r: 40 },
							],
						},
					],
					undefined,
				],
			] as const)(
				"does not drag a boundary of a segment that cannot be dragged, with %s",
				(_description, datasets, dragData) => {
					const onBoundaryDragStart = vi.fn();
					const chart = createPolarChart(datasets as any, {
						...dragData,
						onBoundaryDragStart,
					});

					dragBoundary(chart, { index: 1 }, [10 * DEG]);

					expect(onBoundaryDragStart).not.toHaveBeenCalled();
					expect(getSegmentAngles(chart)).toEqual([90, 90, 90, 90]);
				},
			);

			it("drags a boundary between two segments that can be dragged, next to one that cannot", () => {
				const chart = createPolarChart([
					{
						data: [{ r: 40 }, { r: 40, dragData: false }, { r: 40 }, { r: 40 }],
					},
				]);

				const boundaryBefore = getArc(chart, {
					datasetIndex: 0,
					index: 3,
				}).startAngle;

				dragBoundary(chart, { index: 3 }, [10 * DEG]);

				expectAngleCloseTo(
					getArc(chart, { datasetIndex: 0, index: 3 }).startAngle,
					boundaryBefore + 10 * DEG,
				);
				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(90),
					expect.closeTo(90),
					expect.closeTo(100, 0),
					expect.closeTo(80, 0),
				]);
			});

			it("does not grab the boundary between the last & the first segment, where the layout starts", () => {
				const onBoundaryDragStart = vi.fn();
				const chart = createPolarChart(undefined, { onBoundaryDragStart });

				dragBoundary(chart, { index: 0 }, [10 * DEG]);
				dragBoundary(chart, { index: 0 }, [-10 * DEG], -1 * DEG);

				expect(onBoundaryDragStart).not.toHaveBeenCalled();
				expect(getSegmentAngles(chart)).toEqual([90, 90, 90, 90]);
				expect(
					getArc(chart, { datasetIndex: 0, index: 0 }).startAngle,
				).toBeCloseTo(-90 * DEG);
			});

			it("does not move a segment that is narrower than minSegmentAngleDeg to it, but lets it get wider", () => {
				const chart = createPolarChart(
					[{ data: [40, 40, 40, 40], angle: [5, 175, 90, 90] }],
					{ polarArea: { minSegmentAngleDeg: 10 } },
				);

				dragBoundary(chart, { index: 1 }, [-0.5 * DEG]);

				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(5),
					expect.closeTo(175),
					expect.closeTo(90),
					expect.closeTo(90),
				]);

				dragBoundary(chart, { index: 1 }, [3 * DEG]);

				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(8, 0),
					expect.closeTo(172, 0),
					expect.closeTo(90),
					expect.closeTo(90),
				]);
			});

			it("keeps the total of angles that do not fill the circle, & reports the angles as they are laid out", () => {
				const onBoundaryDrag = vi.fn();
				const chart = createPolarChart(
					[{ data: [40, 40, 40], angle: [100, 100, 100] }],
					{ onBoundaryDrag },
				);

				dragBoundary(chart, { index: 1 }, [10 * DEG]);

				const angles = getSegmentAngles(chart);
				expect(angles).toEqual([
					expect.closeTo(110, 0),
					expect.closeTo(90, 0),
					expect.closeTo(100),
				]);
				expect(onBoundaryDrag.mock.lastCall![4]).toEqual([
					expect.closeTo(angles[0]),
					expect.closeTo(angles[1]),
				]);
			});

			it("leaves the layout to Chart.js again once a data point is added after a boundary drag", () => {
				const chart = createPolarChart();

				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				chart.data.labels!.push(4);
				chart.data.datasets[0].data.push(40);
				chart.update();

				expect(getSegmentAngles(chart)).toEqual([72, 72, 72, 72, 72]);

				// the boundaries can be dragged again
				dragBoundary(chart, { index: 1 }, [10 * DEG]);

				expect(getSegmentAngles(chart)).toEqual([
					expect.closeTo(82, 0),
					expect.closeTo(62, 0),
					expect.closeTo(72),
					expect.closeTo(72),
					expect.closeTo(72),
				]);
			});

			it("ignores a press on a chart without data", () => {
				const chart = createPolarChart([{ data: [] }]);

				fireEvent.mouseDown(chart.canvas, {
					clientX: 200,
					clientY: 100,
					button: 0,
					view: jsdom.window,
				});
				fireEvent.mouseUp(window, { button: 0, view: jsdom.window });

				expect(
					ChartJSDragDataPlugin.statesStore.get(chart.id)!.element,
				).toBeFalsy();
			});

			it("drags the value of a segment along its centre line as laid out after a boundary drag, from anywhere inside it", () => {
				const chart = createPolarChart([{ data: [40, 40, 40] }], { round: 0 });
				const rScale = chart.scales.r as any;

				// the first segment gets 220 degrees wide
				dragBoundary(chart, { index: 1 }, Array(10).fill(10 * DEG));

				const { endAngle } = getArc(chart, { datasetIndex: 0, index: 0 });
				/** the position at the distance of `value` from the center, 20 degrees before the end of the segment */
				const position = (value: number) => {
					const distance = rScale.getDistanceFromCenterForValue(value),
						angle = endAngle - 20 * DEG;

					return {
						x: rScale.xCenter + distance * Math.cos(angle),
						y: rScale.yCenter + distance * Math.sin(angle),
					};
				};

				dragBetweenPixels(chart, position(10), position(24));

				expect(chart.data.datasets[0].data).toEqual([24, 40, 40]);
			});

			it("does not drag boundaries unless polarArea.dragBoundaries is true, also not when it is set in the defaults", () => {
				Chart.defaults.plugins.dragData = {
					polarArea: { dragBoundaries: true },
				} as any;

				try {
					// lodash's merge skips `undefined`, so the option is removed after the chart's options were merged
					const chart = createPolarChart(undefined, { polarArea: {} });
					delete (chart.config.options!.plugins!.dragData as any).polarArea
						.dragBoundaries;
					chart.update();

					dragBoundary(chart, { index: 1 }, [10 * DEG]);

					expect(getSegmentAngles(chart)).toEqual([90, 90, 90, 90]);
				} finally {
					delete Chart.defaults.plugins.dragData;
				}
			});

			it("drags the value of a segment grabbed in its middle, even if it is narrow", () => {
				const data = Array.from({ length: 36 }, () => 20);
				const chart = createPolarChart([{ data }]);
				const segment = getArc(chart, { datasetIndex: 0, index: 3 });
				const angle = (segment.startAngle + segment.endAngle) / 2,
					rScale = chart.scales.r as any;

				dragBetweenPixels(
					chart,
					{
						x: segment.x + 0.8 * segment.outerRadius * Math.cos(angle),
						y: segment.y + 0.8 * segment.outerRadius * Math.sin(angle),
					},
					{
						x:
							segment.x +
							rScale.getDistanceFromCenterForValue(35) * Math.cos(angle),
						y:
							segment.y +
							rScale.getDistanceFromCenterForValue(35) * Math.sin(angle),
					},
				);

				expect(chart.data.datasets[0].data[3]).toBeCloseTo(35, DRAG_PRECISION);
				expect(getSegmentAngles(chart)[3]).toBeCloseTo(10);
			});

			it("keeps the layout gap-free when segments are hidden & shown again after a boundary drag", () => {
				const chart = createPolarChart();

				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				const anglesAfterDrag = getSegmentAngles(chart);

				chart.toggleDataVisibility(2);
				chart.update();

				const visibleAngles = getSegmentAngles(chart);
				expect(visibleAngles[2]).toBe(0);
				expect(visibleAngles.reduce((sum, angle) => sum + angle)).toBeCloseTo(
					360,
				);
				// the visible segments keep their proportions
				expect(visibleAngles[0] / visibleAngles[1]).toBeCloseTo(
					anglesAfterDrag[0] / anglesAfterDrag[1],
				);

				// dragging the boundary between the segments around the hidden one
				dragBoundary(chart, { index: 3 }, [-10 * DEG]);
				expect(getSegmentAngles(chart)[1]).toBeCloseTo(
					visibleAngles[1] - 10,
					0,
				);

				chart.toggleDataVisibility(2);
				chart.update();

				expect(
					getSegmentAngles(chart).reduce((sum, angle) => sum + angle),
				).toBeCloseTo(360);
				expect(getSegmentAngles(chart)[2]).toBeCloseTo(anglesAfterDrag[2]);
			});

			it("does not drag the boundaries of a hidden dataset", () => {
				const onBoundaryDragStart = vi.fn();
				const chart = createPolarChart(
					[{ data: [40, 40, 40, 40] }, { data: [40, 40, 40, 40] }],
					{ onBoundaryDragStart },
				);

				chart.setDatasetVisibility(0, false);
				chart.update();

				dragBoundary(chart, { datasetIndex: 1, index: 1 }, [10 * DEG]);

				// the boundaries of both datasets are at the same place: the first one would be grabbed if it was visible
				expect(onBoundaryDragStart).toHaveBeenCalledExactlyOnceWith(
					expect.any(MouseEvent),
					1,
					0,
					1,
					[90, 90],
				);
			});

			it("stops dragging boundaries when dragging is disabled at runtime, until it is enabled again", () => {
				const chart = createPolarChart();
				const dragData = chart.options.plugins!.dragData;

				chart.options.plugins!.dragData = false;
				chart.update();
				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				expect(getSegmentAngles(chart)).toEqual([90, 90, 90, 90]);

				chart.options.plugins!.dragData = dragData;
				chart.update();
				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				expect(getSegmentAngles(chart)[0]).toBeCloseTo(100, 0);
			});

			it("aborts the boundary drag in progress when dragging gets disabled from onBoundaryDrag", () => {
				const onBoundaryDragEnd = vi.fn();
				const chart = createPolarChart(undefined, {
					onBoundaryDrag: () => {
						chart.options.plugins!.dragData = false;
						chart.update();
					},
					onBoundaryDragEnd,
				});
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragBoundary(chart, { index: 1 }, [10 * DEG, 10 * DEG]);

				const state = ChartJSDragDataPlugin.statesStore.get(chart.id)!;
				expect(state.isDragging).toBe(false);
				expect(state.boundaryDrag).toBeUndefined();
				expect(state.element).toBeNull();
				expect(onBoundaryDragEnd).not.toHaveBeenCalled();
				// the angles of the move that disabled dragging are discarded
				expect(getSegmentAngles(chart)).toEqual([90, 90, 90, 90]);
				expect(
					chart.data.datasets.map((dataset) => (dataset as any).angle),
				).toEqual([undefined]);
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
			});

			it("leaves the tooltip animation as it is", () => {
				const chart = createPolarChart();
				chart.options.plugins!.tooltip = {
					animation: { duration: 123 },
				} as any;
				chart.update();

				dragBoundary(chart, { index: 1 }, [10 * DEG]);

				expect(getSegmentAngles(chart)[0]).toBeCloseTo(100, 0);
				expect(chart.config.options!.plugins!.tooltip!.animation).toEqual({
					duration: 123,
				});
			});

			it("hides gestures that grab a boundary from other listeners & passes the other ones through", () => {
				let cancelled = false;
				const chart = createPolarChart(undefined, {
					onBoundaryDragStart: () => !cancelled,
				});
				const onMouseDown = vi.fn();
				chart.canvas.addEventListener("mousedown", onMouseDown);

				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				expect(onMouseDown).not.toHaveBeenCalled();

				// a boundary drag cancelled by onBoundaryDragStart: it does not drag the value of the segment either
				cancelled = true;
				dragBoundary(chart, { index: 1 }, [10 * DEG]);
				expect(onMouseDown).toHaveBeenCalledTimes(1);
				expect(chart.data.datasets[0].data).toEqual([40, 40, 40, 40]);

				// neither a boundary nor a segment: a corner of the canvas
				dragBetweenPixels(chart, { x: 1, y: 1 }, { x: 20, y: 20 });
				expect(onMouseDown).toHaveBeenCalledTimes(2);
				expect(getSegmentAngles(chart)[0]).toBeCloseTo(100, 0);
			});

			describe("tooltip", () => {
				/**
				 * Hovers the second segment next to its start, so that Chart.js shows its tooltip, drags that boundary
				 * & returns the number of segments that the tooltip showed at each call of onBoundaryDrag.
				 */
				async function dragHoveredBoundary(showTooltip?: boolean) {
					const shownDuringDrag: number[] = [];
					const chart = createPolarChart(undefined, {
						showTooltip,
						onBoundaryDrag: () => {
							shownDuringDrag.push(chart.tooltip!.getActiveElements().length);
						},
					});
					const { x, y, startAngle, outerRadius } = getArc(chart, {
						datasetIndex: 0,
						index: 1,
					});

					// Chart.js handles the events of the canvas in the next animation frame
					fireEvent.mouseMove(chart.canvas, {
						clientX: x + (outerRadius / 2) * Math.cos(startAngle + 1 * DEG),
						clientY: y + (outerRadius / 2) * Math.sin(startAngle + 1 * DEG),
						bubbles: true,
					});
					await vi.waitFor(() =>
						expect(chart.tooltip!.getActiveElements()).toHaveLength(1),
					);

					dragBoundary(
						chart,
						{ index: 1 },
						[3 * DEG, 3 * DEG, 3 * DEG],
						1 * DEG,
					);

					return { chart, shownDuringDrag };
				}

				it("keeps the tooltip on the segment it is on by default", async () => {
					const { chart, shownDuringDrag } = await dragHoveredBoundary();

					expect(shownDuringDrag).toEqual([1, 1, 1]);
					expect(chart.tooltip!.getActiveElements()[0].index).toBe(1);
				});

				it("hides the tooltip from the first move of a boundary drag until its end with showTooltip: false", async () => {
					const { chart, shownDuringDrag } = await dragHoveredBoundary(false);

					expect(shownDuringDrag).toEqual([1, 0, 0]);
					expect(chart.tooltip!.opacity).toBe(0);
				});
			});
		});

		describe("multiple charts", () => {
			it("keeps the drag state of each chart separate", () => {
				const firstChart = createLineChart();
				const secondChart = createLineChart();

				dragDataPoint(firstChart, SECOND_POINT, { y: 35 });

				expect(firstChart.data.datasets[0].data[1]).toBeCloseTo(
					35,
					DRAG_PRECISION,
				);
				expect(secondChart.data.datasets[0].data).toEqual([10, 20, 30]);
			});

			it("forgets the state of a chart once it is destroyed", () => {
				const chart = createLineChart();
				expect(ChartJSDragDataPlugin.statesStore.has(chart.id)).toBe(true);

				chart.destroy();

				expect(ChartJSDragDataPlugin.statesStore.has(chart.id)).toBe(false);
			});
		});
	},
);
