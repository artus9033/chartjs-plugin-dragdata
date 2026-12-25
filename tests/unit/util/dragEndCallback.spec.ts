import type { Chart, InteractionItem } from "chart.js";
import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";

import type { PluginConfiguration } from "../../../src";
import ChartJSDragDataPlugin, {
	type DragDataEvent,
	type DragEventCallback,
	dragEndCallback,
} from "../../../src";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";
import { setupChartInstance } from "../__utils__/utils";

const rAxisID = "y";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"dragEndCallback",
)
	? describe
	: describe.skip)("dragEndCallback", () => {
	let chartInstance: Chart<"line">;
	let callback: Mock<DragEventCallback<"line">>;

	beforeEach(() => {
		callback = vi.fn();

		chartInstance = setupChartInstance("line", {
			plugins: {
				dragData: {
					round: 4,
					onDragEnd: callback,
				},
			},
			scales: {
				[rAxisID]: {
					max: 100,
					min: 0,
					reverse: false,
				},
			},
		});
	});

	it("should return early if state is undefined", () => {
		dragEndCallback<"line">({} as DragDataEvent, { id: 99, config: {} } as any);

		expect(callback).not.toHaveBeenCalled();
	});

	it("should restore the tooltip animation setting saved when the drag started", () => {
		const savedTooltipAnimation = { duration: 123 };
		chartInstance.config.options = {
			plugins: {
				// the animation is disabled by dragStartCallback when the drag starts
				tooltip: { animation: false },
			},
		};
		ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!.eventSettings =
			savedTooltipAnimation;

		const chartUpdateFunctionSpy = vi.spyOn(chartInstance, "update");

		dragEndCallback<"line">({} as DragDataEvent, chartInstance);

		expect(chartInstance.config.options.plugins?.tooltip?.animation).toBe(
			savedTooltipAnimation,
		);
		expect(chartUpdateFunctionSpy).toHaveBeenCalledWith("none");
	});

	it("should end the drag without calling onDragEnd when no point was being dragged", () => {
		ChartJSDragDataPlugin.statesStore.set(chartInstance.id, {
			...ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!,
			element: null,
			isDragging: true,
			curIndex: 1,
		});

		dragEndCallback<"line">({} as DragDataEvent, chartInstance);

		expect(callback).not.toHaveBeenCalled();
		expect(
			ChartJSDragDataPlugin.statesStore.get(chartInstance.id),
		).toMatchObject({ isDragging: false, curIndex: undefined });
	});

	// regression test for https://github.com/artus9033/chartjs-plugin-dragdata/issues/163
	it("should apply the magnet even if onDragEnd is not configured", () => {
		const magnetTo = vi.fn(() => 42);
		chartInstance.options.plugins!.dragData = { magnet: { to: magnetTo } };
		ChartJSDragDataPlugin.statesStore.set(chartInstance.id, {
			...ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!,
			element: { datasetIndex: 0, index: 1, element: {} as any },
			isDragging: true,
		});

		dragEndCallback<"line">({} as DragDataEvent, chartInstance);

		expect(magnetTo).toHaveBeenCalledOnce();
		expect(chartInstance.data.datasets[0].data[1]).toBe(42);
	});

	describe("values returned by onDragEnd", () => {
		const startDrag = () =>
			ChartJSDragDataPlugin.statesStore.set(chartInstance.id, {
				...ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!,
				element: { datasetIndex: 0, index: 1, element: {} as any },
				isDragging: true,
			});

		it.each([0, 1234.56789])(
			"replaces the final value with %s, after the magnet & without rounding it",
			(replacement) => {
				const magnetTo = vi.fn(() => 42);
				chartInstance.options.plugins!.dragData = {
					round: 1,
					magnet: { to: magnetTo },
					onDragEnd: callback,
				};
				callback.mockReturnValue(replacement as any);
				startDrag();
				const update = vi.spyOn(chartInstance, "update");

				dragEndCallback<"line">({} as DragDataEvent, chartInstance);

				expect(magnetTo).toHaveBeenCalledOnce();
				expect(callback).toHaveBeenCalledWith(expect.anything(), 0, 1, 42);
				expect(chartInstance.data.datasets[0].data[1]).toBe(replacement);
				expect(update).toHaveBeenLastCalledWith("none");
			},
		);

		it.each([
			false,
			true,
			null,
			undefined,
			"7",
			Promise.resolve(7),
			{ type: "set", payload: 7 },
		])("ignores %s", (returned) => {
			callback.mockReturnValue(returned as any);
			startDrag();
			const valueBefore = chartInstance.data.datasets[0].data[1];

			dragEndCallback<"line">({} as DragDataEvent, chartInstance);

			expect(chartInstance.data.datasets[0].data[1]).toBe(valueBefore);
		});
	});

	for (const withMagnet of [true, false]) {
		// eslint-disable-next-line vitest/valid-title
		describe(withMagnet ? "with magnet" : "without magnet", () => {
			it("should invoke callback with correct arguments and update isDragging to false", () => {
				const event = {} as DragDataEvent;
				const mockedMagnetReturnValue = 42;

				if (withMagnet) {
					(chartInstance.options.plugins!
						.dragData as PluginConfiguration<"line">)!.magnet ??= {
						to: () => mockedMagnetReturnValue,
					};
				}

				let element: InteractionItem = {
					datasetIndex: 0,
					index: 1,
					element: {} as any,
				};

				// since no previous interaction had happened, we need to set the element in state manually
				// note that the state before the below was a valid object, but element was null
				ChartJSDragDataPlugin.statesStore.set(chartInstance.id, {
					...ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!,
					element,
					isDragging: true, // we want to set this to true to test if it was properly set to false by dragEndCallback
				});

				const expectedValue = withMagnet
					? mockedMagnetReturnValue
					: chartInstance.data.datasets[element.datasetIndex].data[
							element.index
						];

				dragEndCallback<"line">(event, chartInstance);

				expect(callback).toHaveBeenCalledWith(
					event,
					element.datasetIndex,
					element.index,
					expectedValue,
				);
				expect(
					ChartJSDragDataPlugin.statesStore.get(chartInstance.id)?.isDragging,
				).toBe(false);
			});
		});
	}
});
