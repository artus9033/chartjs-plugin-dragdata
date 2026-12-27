import {
	type ChartType,
	type InteractionItem,
	type Point,
	PointElement,
	type Chart as TChart,
} from "chart.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { dragStartCallback } from "../../src";
import { maxValueCustomMode } from "../__utils__/chartUtils";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import {
	getDragState,
	mockHitTest,
	setupChartWithScales,
} from "./__utils__/dragState";

/** an arbitrary event; getElementsAtEventForMode is mocked, so the cursor position is irrelevant */
const DUMMY_EVENT = { clientX: 50, clientY: 200, type: "mousedown" } as any;

/** a point that the mocked hit-test returns, i.e. the point "under the cursor" */
const HIT_ITEM: InteractionItem = {
	datasetIndex: 1,
	index: 2,
	element: new PointElement({}),
};

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"dragStartCallback",
)
	? describe
	: describe.skip)("dragStartCallback (drag start handler)", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe("hit-testing", () => {
		it("asks Chart.js for elements using the chart's interaction mode & options, without final positions", () => {
			Chart.Interaction.modes.maxValueCustomMode = maxValueCustomMode;
			const chart = setupChartWithScales("line", {
				interaction: { mode: "maxValueCustomMode" as any },
			});
			const hitTest = mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(hitTest).toHaveBeenCalledExactlyOnceWith(
				DUMMY_EVENT,
				"maxValueCustomMode",
				// as in Chart.js, `intersect` is `true` unless the chart's `interaction` sets it
				{ mode: "maxValueCustomMode", intersect: true },
				false,
			);
		});

		it("selects the first element when several are under the cursor", () => {
			const chart = setupChartWithScales("line");
			const secondItem = { ...HIT_ITEM, datasetIndex: 0 };
			mockHitTest(chart, [HIT_ITEM, secondItem]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).element).toBe(HIT_ITEM);
		});

		it("selects nothing and does not call onDragStart when no element is under the cursor", () => {
			const onDragStart = vi.fn();
			const chart = setupChartWithScales("line", {
				plugins: { dragData: { onDragStart } },
			});
			mockHitTest(chart, []);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).element).toBeFalsy();
			expect(onDragStart).not.toHaveBeenCalled();
		});

		it("does nothing for a chart that is unknown to the plugin", () => {
			const unknownChart = {
				id: -1,
				options: {},
				getElementsAtEventForMode: vi.fn(),
			} as any;

			expect(() => dragStartCallback(DUMMY_EVENT, unknownChart)).not.toThrow();
			expect(unknownChart.getElementsAtEventForMode).not.toHaveBeenCalled();
		});
	});

	describe("recording the drag state", () => {
		it("stores the dragged element, the chart type & the IDs of the dataset's scales", () => {
			const chart = setupChartWithScales("line");
			mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart)).toMatchObject({
				element: HIT_ITEM,
				type: "line",
				xAxisID: "x",
				yAxisID: "y",
			});
		});

		it("takes the chart type from the dataset in mixed charts with no top-level type", () => {
			const chart = setupChartWithScales("line", undefined, {
				chartData: {
					labels: ["a", "b", "c"],
					datasets: [
						{ type: "line", data: [1, 2, 3] },
						{ type: "bar", data: [4, 5, 6] } as any,
					],
				},
			});
			// simulate a ChartConfigurationCustomTypesPerDataset (no `type` on the chart's config)
			(chart.config as any)._config.type = undefined;
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 1, index: 0 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).type).toBe("bar");
		});
	});

	describe("onDragStart callback", () => {
		it("is called with the event, dataset index, point index & current value", () => {
			const onDragStart = vi.fn();
			const chart = setupChartWithScales("line", {
				plugins: { dragData: { onDragStart } },
			});
			mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(onDragStart).toHaveBeenCalledExactlyOnceWith(
				DUMMY_EVENT,
				HIT_ITEM.datasetIndex,
				HIT_ITEM.index,
				chart.data.datasets[HIT_ITEM.datasetIndex].data[HIT_ITEM.index],
			);
		});

		it("cancels the drag when it returns false", () => {
			const chart = setupChartWithScales("line", {
				plugins: { dragData: { onDragStart: () => false } },
			});
			mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).element).toBeNull();
		});

		it.each([undefined, true])(
			"lets the drag proceed when it returns %s",
			(returnValue) => {
				const chart = setupChartWithScales("line", {
					plugins: { dragData: { onDragStart: () => returnValue } },
				});
				mockHitTest(chart, [HIT_ITEM]);

				dragStartCallback(DUMMY_EVENT, chart);

				expect(getDragState(chart).element).toBe(HIT_ITEM);
			},
		);
	});

	describe("refusing to drag when dragging is disabled", () => {
		function setupScatterChartWithHit(
			options: Parameters<typeof setupChartWithScales<"scatter">>[1],
			transformData?: (chart: TChart<"scatter">) => void,
		) {
			const onDragStart = vi.fn();
			const chart = setupChartWithScales(
				"scatter",
				{ ...options, plugins: { dragData: { onDragStart } } },
				{
					chartData: {
						datasets: [
							{
								data: [
									{ x: 1, y: 2 },
									{ x: 3, y: 4 },
								],
							},
						],
					},
				},
			);
			transformData?.(chart);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 0, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			return { chart, onDragStart };
		}

		it("for the whole dataset (dataset.dragData = false)", () => {
			const { chart, onDragStart } = setupScatterChartWithHit({}, (c) => {
				c.data.datasets[0].dragData = false;
			});

			expect(getDragState(chart).element).toBeNull();
			expect(onDragStart).not.toHaveBeenCalled();
		});

		it("for the data point under the cursor (point.dragData = false)", () => {
			const { chart, onDragStart } = setupScatterChartWithHit({}, (c) => {
				(c.data.datasets[0].data[1] as Point).dragData = false;
			});

			expect(getDragState(chart).element).toBeNull();
			expect(onDragStart).not.toHaveBeenCalled();
		});

		it("on both axes (y-axis disabled per-scale, x-axis disabled by default)", () => {
			const { chart, onDragStart } = setupScatterChartWithHit({
				scales: { y: { dragData: false } },
			});

			expect(getDragState(chart).element).toBeNull();
			expect(onDragStart).not.toHaveBeenCalled();
		});
	});

	describe("tooltip animation", () => {
		it("remembers the tooltip animation setting & disables the animation while dragging by default", () => {
			const tooltipAnimation = { duration: 123 };
			const chart = setupChartWithScales("line", {
				plugins: { tooltip: { animation: tooltipAnimation } },
			});
			mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).eventSettings).toEqual(tooltipAnimation);
			expect(chart.config.options!.plugins!.tooltip!.animation).toBe(false);
		});

		it("leaves the tooltip animation untouched when showTooltip is false", () => {
			const tooltipAnimation = { duration: 123 };
			const chart = setupChartWithScales("line", {
				plugins: {
					tooltip: { animation: tooltipAnimation },
					dragData: { showTooltip: false },
				},
			});
			mockHitTest(chart, [HIT_ITEM]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(chart.config.options!.plugins!.tooltip!.animation).toEqual(
				tooltipAnimation,
			);
		});
	});

	describe("bar charts", () => {
		/** the value the mocked y-scale reports for any cursor position */
		const CURSOR_VALUE = 15;

		function setupBarChart<TType extends ChartType = "bar">(
			datasets: { data: unknown[] }[],
			options?: Parameters<typeof setupChartWithScales<TType>>[1],
		) {
			const chart = setupChartWithScales("bar" as TType, options, {
				chartData: { labels: ["a", "b", "c"], datasets } as any,
			});
			// make the cursor position always translate to CURSOR_VALUE, regardless of the jsdom layout
			vi.spyOn(chart.scales.x, "getValueForPixel").mockReturnValue(0);
			vi.spyOn(chart.scales.y, "getValueForPixel").mockReturnValue(
				CURSOR_VALUE,
			);

			return chart;
		}

		it("stores the offset between the cursor value & the grabbed bar value (used when dragging stacked bars)", () => {
			// 30 widens the y-scale so that CURSOR_VALUE is not clipped to the scale's max
			const chart = setupBarChart([{ data: [12, 4, 30] }], {
				scales: { x: { stacked: true }, y: { stacked: true } },
			});
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 0, index: 0 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart)).toMatchObject({
				stacked: true,
				initValue: CURSOR_VALUE - 12,
			});
		});

		it("detects floating bars (data points being [start, end] pairs)", () => {
			const chart = setupBarChart([
				{
					data: [
						[1, 5],
						[2, 6],
						[3, 7],
					],
				},
			]);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 0, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).floatingBar).toBe(true);
		});

		it("remembers the floating bar's interval, the value under the cursor & the end closer to it", () => {
			const chart = setupBarChart([
				{
					data: [
						[1, 5],
						[6, 2],
						[3, 17],
					],
				},
			]);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 0, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart)).toMatchObject({
				floatingBarInitInterval: [6, 2],
				floatingBarGrabValue: CURSOR_VALUE,
				// 15 is closer to 6 than to 2
				floatingBarEnd: 0,
			});
		});

		it("does not treat regular bars as floating bars", () => {
			const chart = setupBarChart([{ data: [1, 2, 3] }]);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 0, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).floatingBar).toBe(false);
		});

		it("detects floating bars in the dragged dataset, even if it is not the first one", () => {
			const chart = setupBarChart([
				{ data: [1, 2, 3] },
				{
					data: [
						[1, 5],
						[2, 6],
						[3, 7],
					],
				},
			]);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 1, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).floatingBar).toBe(true);
		});

		it("does not treat the regular bars of a chart whose first dataset has floating bars as floating bars", () => {
			const chart = setupBarChart([
				{
					data: [
						[1, 5],
						[2, 6],
						[3, 7],
					],
				},
				{ data: [1, 2, 3] },
			]);
			mockHitTest(chart, [{ ...HIT_ITEM, datasetIndex: 1, index: 1 }]);

			dragStartCallback(DUMMY_EVENT, chart);

			expect(getDragState(chart).floatingBar).toBe(false);
		});
	});
});
