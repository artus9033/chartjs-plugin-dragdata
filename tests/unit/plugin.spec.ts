/* eslint-disable jest/no-standalone-expect */
// above: mitigate ESLint false-positive due to wrapping inside conditional test / it.skip
import { Chart, Plugin } from "chart.js";

import ChartJSDragDataPlugin from "../../src";
import * as util from "../../src/util";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import { UNIT_TEST_CHART_TYPES } from "./__utils__/constants";
import { setupChartInstance, unitTestCategoryAllowed } from "./__utils__/utils";

jest.mock("../../src/util", () => ({
	dragStartCallback: jest.fn(),
	dragEndCallback: jest.fn(),
	updateData: jest.fn(),
}));

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"plugin",
)
	? describe
	: describe.skip)("plugin", () => {
	for (const chartType of UNIT_TEST_CHART_TYPES) {
		(isTestsConfigWhitelistItemAllowed(
			"unit",
			"whitelistedTestedChartTypes",
			chartType,
		)
			? describe
			: describe.skip)(`${chartType} chart`, () => {
			let chartInstance: Chart<typeof chartType>;

			beforeEach(() => {
				chartInstance = setupChartInstance(chartType);

				Chart.register(ChartJSDragDataPlugin);
			});

			afterEach(() => {
				jest.restoreAllMocks(); // undo spyOn() calls
				jest.clearAllMocks(); // clear mocks
			});

			(unitTestCategoryAllowed("pluginRegistration") ? test : it.skip)(
				`plugin should be accepted by chart.js register() method`,
				() => {
					expect(
						Chart.registry.getPlugin(ChartJSDragDataPlugin.id),
					).toStrictEqual(ChartJSDragDataPlugin);
				},
			);

			(unitTestCategoryAllowed("pluginRegistration") ? test : it.skip)(
				`plugin should clear its state after dragging when the chart is destroy()-ed`,
				() => {
					const plugin = Chart.registry.getPlugin(
						ChartJSDragDataPlugin.id,
					) as typeof ChartJSDragDataPlugin;

					// ensure the chart instance reference is placed in the internal states store
					plugin.beforeEvent(chartInstance as any);
					expect(plugin.statesStore.has(chartInstance.id)).toBeTrue();

					// destroy the chart
					chartInstance.destroy();

					// assert that the chart is not kept in the internal states store any more
					expect(plugin.statesStore.has(chartInstance.id)).not.toBeTrue();
				},
			);

			(unitTestCategoryAllowed("pluginRegistration") ? test : it.skip)(
				`plugin should register proper logic to be executed on beforeEvent`,
				() => {
					const mockedEvent = {
							cancelable: true,
							event: {
								native: null,
								type: "mousedown",
								x: 10,
								y: 15,
							},
							inChartArea: true,
							replay: false,
						} as Parameters<NonNullable<Plugin["beforeEvent"]>>[1],
						plugin = Chart.registry.getPlugin(ChartJSDragDataPlugin.id);

					let state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id)!;

					(chartInstance.tooltip as any).update = jest.fn();

					// first, test when isDragging is false - chartInstance.tooltip.update() should not be called
					state.isDragging = false;

					expect(
						plugin!.beforeEvent!(chartInstance as Chart, mockedEvent, {}),
					).toStrictEqual(undefined); // nothing should be returned (void)
					expect((chartInstance.tooltip as any).update).not.toHaveBeenCalled();

					// then, test when isDragging is true - chartInstance.tooltip.update() should be called
					state.isDragging = true;

					expect(
						plugin!.beforeEvent!(chartInstance as Chart, mockedEvent, {}),
					).toStrictEqual(false); // false should be returned
					expect((chartInstance.tooltip as any).update).toHaveBeenCalledTimes(
						1,
					);
				},
			);

			const mouseEventInit = (
				clientX: number,
				clientY: number,
				extra: MouseEventInit = {},
			): MouseEventInit => ({
				bubbles: true,
				cancelable: true,
				button: 0,
				clientX,
				clientY,
				...extra,
			});

			/** jsdom does not implement the Touch constructor, thus touch events are built manually */
			const createTouchEvent = (
				type: "touchstart" | "touchmove" | "touchend" | "touchcancel",
				touches: { identifier: number; clientX: number; clientY: number }[],
			) => {
				const event = new Event(type, { bubbles: true, cancelable: true });
				const touchList = {
					length: touches.length,
					item: (i: number) => touches[i] ?? null,
				};

				Object.defineProperty(event, "changedTouches", { value: touchList });
				Object.defineProperty(event, "touches", {
					value:
						type === "touchend" || type === "touchcancel"
							? { length: 0, item: () => null }
							: touchList,
				});

				return event;
			};

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should handle a mouse drag gesture",
				() => {
					const state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);

					const mouseDownEvent = new MouseEvent(
						"mousedown",
						mouseEventInit(10, 15),
					);
					chartInstance.canvas.dispatchEvent(mouseDownEvent);

					expect(util.dragStartCallback).toHaveBeenCalledExactlyOnceWith(
						mouseDownEvent,
						chartInstance,
						state,
					);
					expect(document.documentElement.style.userSelect).toBe("none");

					// mouse moves are tracked on the window, so that dragging continues outside of the canvas
					const mouseMoveEvent = new MouseEvent(
						"mousemove",
						mouseEventInit(20, 15),
					);
					window.dispatchEvent(mouseMoveEvent);

					expect(util.updateData).toHaveBeenCalledExactlyOnceWith(
						mouseMoveEvent,
						chartInstance,
						state,
					);
					expect(mouseMoveEvent.defaultPrevented).toBeTrue();

					const mouseUpEvent = new MouseEvent(
						"mouseup",
						mouseEventInit(20, 15),
					);
					window.dispatchEvent(mouseUpEvent);

					expect(util.dragEndCallback).toHaveBeenCalledExactlyOnceWith(
						mouseUpEvent,
						chartInstance,
						state,
					);
					expect(document.documentElement.style.userSelect).not.toBe("none");

					// the click following a drag that moved the cursor should be suppressed;
					// note: the canvas must be attached to the document for the event to propagate to the window
					document.body.appendChild(chartInstance.canvas);
					const clickEvent = new MouseEvent("click", mouseEventInit(20, 15));
					chartInstance.canvas.dispatchEvent(clickEvent);
					expect(clickEvent.defaultPrevented).toBeTrue();
					chartInstance.canvas.remove();

					// after the gesture has ended, window mouse events should not be handled any more
					window.dispatchEvent(
						new MouseEvent("mousemove", mouseEventInit(30, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(30, 15)),
					);

					expect(util.updateData).toHaveBeenCalledTimes(1);
					expect(util.dragEndCallback).toHaveBeenCalledTimes(1);
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should not start a mouse drag gesture for non-primary buttons or ctrl-clicks",
				() => {
					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15, { button: 2 })),
					);
					chartInstance.canvas.dispatchEvent(
						new MouseEvent(
							"mousedown",
							mouseEventInit(10, 15, { ctrlKey: true }),
						),
					);

					window.dispatchEvent(
						new MouseEvent("mousemove", mouseEventInit(20, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(20, 15)),
					);

					expect(util.dragStartCallback).not.toHaveBeenCalled();
					expect(util.updateData).not.toHaveBeenCalled();
					expect(util.dragEndCallback).not.toHaveBeenCalled();
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should handle a touch drag gesture",
				() => {
					jest.useFakeTimers();

					try {
						const state = ChartJSDragDataPlugin.statesStore.get(
							chartInstance.id,
						);

						const touchStartEvent = createTouchEvent("touchstart", [
							{ identifier: 1, clientX: 10, clientY: 15 },
						]);
						chartInstance.canvas.dispatchEvent(touchStartEvent);

						expect(util.dragStartCallback).toHaveBeenCalledExactlyOnceWith(
							touchStartEvent,
							chartInstance,
							state,
						);

						// a second touch should not start another gesture
						chartInstance.canvas.dispatchEvent(
							createTouchEvent("touchstart", [
								{ identifier: 2, clientX: 50, clientY: 50 },
							]),
						);
						expect(util.dragStartCallback).toHaveBeenCalledTimes(1);

						// moves of other touches should be ignored
						chartInstance.canvas.dispatchEvent(
							createTouchEvent("touchmove", [
								{ identifier: 2, clientX: 60, clientY: 50 },
							]),
						);
						expect(util.updateData).not.toHaveBeenCalled();

						const touchMoveEvent = createTouchEvent("touchmove", [
							{ identifier: 1, clientX: 20, clientY: 15 },
						]);
						chartInstance.canvas.dispatchEvent(touchMoveEvent);

						expect(util.updateData).toHaveBeenCalledExactlyOnceWith(
							touchMoveEvent,
							chartInstance,
							state,
						);
						// scrolling should be prevented while dragging
						expect(touchMoveEvent.defaultPrevented).toBeTrue();

						const touchEndEvent = createTouchEvent("touchend", [
							{ identifier: 1, clientX: 20, clientY: 15 },
						]);
						chartInstance.canvas.dispatchEvent(touchEndEvent);

						expect(util.dragEndCallback).toHaveBeenCalledExactlyOnceWith(
							touchEndEvent,
							chartInstance,
							state,
						);

						// emulated mouse events right after the touch gesture should be ignored
						chartInstance.canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(20, 15)),
						);
						expect(util.dragStartCallback).toHaveBeenCalledTimes(1);

						// ...but a mouse gesture should work again after the suppression period
						jest.advanceTimersByTime(1000);
						chartInstance.canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(20, 15)),
						);
						expect(util.dragStartCallback).toHaveBeenCalledTimes(2);
						window.dispatchEvent(
							new MouseEvent("mouseup", mouseEventInit(20, 15)),
						);
					} finally {
						jest.useRealTimers();
					}
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should unbind drag listeners when the chart is destroy()-ed",
				() => {
					const canvas = chartInstance.canvas;

					chartInstance.destroy();

					canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					canvas.dispatchEvent(
						createTouchEvent("touchstart", [
							{ identifier: 1, clientX: 10, clientY: 15 },
						]),
					);

					expect(util.dragStartCallback).not.toHaveBeenCalled();
				},
			);
		});
	}
});
