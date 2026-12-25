import type { ChartType } from "chart.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { dragStartCallback, updateData } from "../../src";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import {
	getDragState,
	mockHitTest,
	setupChartWithScales,
} from "./__utils__/dragState";

/** an arbitrary event; pixel -> value conversions are mocked, so the cursor position is irrelevant */
const DUMMY_EVENT = { clientX: 50, clientY: 200, type: "mousemove" } as any;

/** the dragged point: dataset 0, point 1 */
const DATASET_INDEX = 0,
	POINT_INDEX = 1;

/**
 * Sets up a chart, starts dragging point {@link POINT_INDEX} of dataset {@link DATASET_INDEX}
 * & makes the cursor translate to the value returned by `cursorValue()` on both axes.
 */
function setupDragInProgress<TType extends ChartType>(
	chartType: TType,
	data: unknown[],
	options?: Parameters<typeof setupChartWithScales<TType>>[1],
) {
	let cursorValue = 0;

	const chart = setupChartWithScales(chartType, options, {
		chartData: {
			labels: data.map((_, index) => `label ${index}`),
			datasets: [{ data }],
		} as any,
	});

	if (chart.scales.y) {
		for (const scale of [chart.scales.x, chart.scales.y]) {
			vi.spyOn(scale, "getValueForPixel").mockImplementation(() => cursorValue);
		}
	}

	mockHitTest(chart, [
		{
			datasetIndex: DATASET_INDEX,
			index: POINT_INDEX,
			element: {} as any,
		},
	]);

	return {
		chart,
		/** simulates pressing the pointer over the dragged point, with the cursor at `value` */
		startDragAt(value: number) {
			cursorValue = value;
			dragStartCallback(DUMMY_EVENT, chart);
		},
		/** simulates moving the pointer, so that the cursor is at `value` */
		dragTo(value: number) {
			cursorValue = value;
			updateData(DUMMY_EVENT, chart);
		},
		draggedValue: () => chart.data.datasets[DATASET_INDEX].data[POINT_INDEX],
	};
}

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"updateData",
)
	? describe
	: describe.skip)("updateData (drag move handler)", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("does nothing when no point is being dragged", () => {
		const onDrag = vi.fn();
		const { chart, draggedValue } = setupDragInProgress("line", [1, 2, 3], {
			plugins: { dragData: { onDrag } },
		});
		const update = vi.spyOn(chart, "update");

		updateData(DUMMY_EVENT, chart);

		expect(draggedValue()).toBe(2);
		expect(onDrag).not.toHaveBeenCalled();
		expect(update).not.toHaveBeenCalled();
		expect(getDragState(chart).isDragging).toBe(false);
	});

	it("does nothing for a chart that is unknown to the plugin", () => {
		expect(() =>
			updateData(DUMMY_EVENT, { id: -1, options: {} } as any),
		).not.toThrow();
	});

	it("marks the drag as in progress & remembers the dragged point", () => {
		const { chart, startDragAt, dragTo } = setupDragInProgress(
			"line",
			[1, 2, 3],
		);

		startDragAt(2);
		dragTo(2.5);

		expect(getDragState(chart)).toMatchObject({
			isDragging: true,
			curDatasetIndex: DATASET_INDEX,
			curIndex: POINT_INDEX,
		});
	});

	it("writes the value under the cursor into the dataset & re-renders the chart without animation", () => {
		const { chart, startDragAt, dragTo, draggedValue } = setupDragInProgress(
			"line",
			[1, 2, 3],
		);
		startDragAt(2);
		const update = vi.spyOn(chart, "update");

		dragTo(2.5);

		expect(draggedValue()).toBe(2.5);
		expect(update).toHaveBeenCalledExactlyOnceWith("none");
	});

	it("rounds the new value to `round` decimal places", () => {
		const { startDragAt, dragTo, draggedValue } = setupDragInProgress(
			"line",
			[1, 2, 3],
			{ plugins: { dragData: { round: 1 } } },
		);
		startDragAt(2);

		dragTo(2.4567);

		expect(draggedValue()).toBe(2.5);
	});

	describe("onDrag callback", () => {
		it("is called with the event, dataset index, point index & the new value", () => {
			const onDrag = vi.fn();
			const { startDragAt, dragTo } = setupDragInProgress("line", [1, 2, 3], {
				plugins: { dragData: { onDrag } },
			});
			startDragAt(2);

			dragTo(2.5);

			expect(onDrag).toHaveBeenCalledExactlyOnceWith(
				DUMMY_EVENT,
				DATASET_INDEX,
				POINT_INDEX,
				2.5,
			);
		});

		it("discards the new value when it returns false", () => {
			const { chart, startDragAt, dragTo, draggedValue } = setupDragInProgress(
				"line",
				[1, 2, 3],
				{ plugins: { dragData: { onDrag: () => false } } },
			);
			startDragAt(2);
			const update = vi.spyOn(chart, "update");

			dragTo(2.5);

			expect(draggedValue()).toBe(2);
			expect(update).not.toHaveBeenCalled();
		});
	});

	describe("stacked bar charts", () => {
		it("keeps the offset between the grab position & the bar's value, so the bar does not jump to the cursor", () => {
			const { startDragAt, dragTo, draggedValue } = setupDragInProgress(
				"bar",
				// 30 widens the y-scale so that cursor values used below are not clipped to the scale's max
				[12, 10, 30],
				{ scales: { x: { stacked: true }, y: { stacked: true } } },
			);

			// grab the bar (value 10) 3 units above its value...
			startDragAt(13);
			// ...and move the cursor up by 5 units
			dragTo(18);

			expect(draggedValue()).toBe(15);
		});

		it("rounds the new value to `round` decimal places", () => {
			const { startDragAt, dragTo, draggedValue } = setupDragInProgress(
				"bar",
				[12, 10, 30],
				{
					scales: { x: { stacked: true }, y: { stacked: true } },
					plugins: { dragData: { round: 1 } },
				},
			);

			startDragAt(10);
			dragTo(14.06);

			expect(draggedValue()).toBe(14.1);
		});

		it.each([
			// [indexAxis, round]: the value axis gets 1 decimal place, the other one 0
			["x", { x: 0, y: 1 }],
			["y", { x: 1, y: 0 }],
		] as const)(
			"rounds the new value with the value axis' per-axis `round` (indexAxis: %s)",
			(indexAxis, round) => {
				const { startDragAt, dragTo, draggedValue } = setupDragInProgress(
					"bar",
					[12, 10, 30],
					{
						indexAxis,
						scales: { x: { stacked: true }, y: { stacked: true } },
						plugins: { dragData: { round, dragX: true } },
					},
				);

				// grab the bar 3 units above its value, so that the result is a subtraction of floats
				startDragAt(13.04);
				dragTo(18.06);

				// 18.1 - 3 = 15.100000000000001 without the final rounding
				expect(draggedValue()).toBe(15.1);
			},
		);
	});

	describe.each(["radar", "polarArea"] as const)("%s charts", (chartType) => {
		it("takes the new value from the radial scale", () => {
			/** the value the mocked radial scale reports for any distance from the chart's center */
			const RADIAL_VALUE = 2.5;
			const { chart, startDragAt, dragTo, draggedValue } = setupDragInProgress(
				chartType,
				[1, 2, 3],
			);
			const getValueForDistanceFromCenter = vi
				.spyOn(chart.scales.r as any, "getValueForDistanceFromCenter")
				.mockReturnValue(RADIAL_VALUE);

			startDragAt(0);
			dragTo(0);

			expect(getValueForDistanceFromCenter).toHaveBeenCalled();
			expect(draggedValue()).toBe(RADIAL_VALUE);
		});
	});
});
