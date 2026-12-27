import Chart, {
	type ChartConfiguration,
	type ChartOptions,
	type ChartType,
	type DefaultDataPoint,
	type Point,
} from "chart.js/auto";
import _ from "lodash";
import { afterEach, describe, expect, it, vi } from "vitest";

import ChartJSDragDataPlugin from "../../../src";
import { integrationAllowed } from "../__utils__";
import {
	CHART_CANVAS_SIZE_PX,
	dragBetweenPixels,
	dragDataPoint,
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
 * Creates a real, rendered Chart.js chart (non-responsive, without animations) with the plugin enabled,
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
				options: { responsive: false, animation: false },
				// passed explicitly, so that tests do not depend on the plugin registering itself globally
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
