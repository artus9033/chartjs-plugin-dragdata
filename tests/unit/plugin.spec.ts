/* eslint-disable vitest/no-standalone-expect */
// above: mitigate ESLint false-positive due to wrapping inside conditional test / it.skip
import type { InteractionItem, Plugin } from "chart.js";
import { Chart } from "chart.js";
import { afterEach, beforeEach, describe, expect, it, test, vi } from "vitest";

import ChartJSDragDataPlugin from "../../src";
import * as util from "../../src/util";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import { UNIT_TEST_CHART_TYPES } from "./__utils__/constants";
import { setupChartInstance, unitTestCategoryAllowed } from "./__utils__/utils";

vi.mock("../../src/util", () => ({
	dragStartCallback: vi.fn(),
	dragEndCallback: vi.fn(),
	updateData: vi.fn(),
}));

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"plugin",
)
	? describe
	: describe.skip)("plugin", () => {
	// runs before any test registers the plugin
	(unitTestCategoryAllowed("pluginRegistration") ? test : it.skip)(
		"plugin should not register itself globally upon import",
		() => {
			expect(ChartJSDragDataPlugin.id).toBe("dragdata");
			expect(
				Chart.registry.plugins.get(ChartJSDragDataPlugin.id),
			).toBeUndefined();
		},
	);

	for (const chartType of UNIT_TEST_CHART_TYPES) {
		(isTestsConfigWhitelistItemAllowed(
			"unit",
			"whitelistedTestedChartTypes",
			chartType,
		)
			? describe
			: describe.skip)(`${chartType} chart`, () => {
			let chartInstance: Chart<typeof chartType>;

			/** makes the mocked dragStartCallback grab a data point (or not), which controls whether the gesture is tracked */
			const mockDragStartGrabbing = (grabs: boolean) =>
				vi
					.mocked(util.dragStartCallback)
					.mockImplementation((_event, _chart, state) => {
						state!.element = grabs
							? ({ datasetIndex: 0, index: 0 } as InteractionItem)
							: null;
					});

			beforeEach(() => {
				Chart.register(ChartJSDragDataPlugin);

				chartInstance = setupChartInstance(chartType);

				mockDragStartGrabbing(true);
			});

			afterEach(() => {
				// destroy the chart first, so that the plugin unbinds its listeners
				chartInstance.destroy();
				Chart.unregister(ChartJSDragDataPlugin);
				vi.restoreAllMocks(); // undo spyOn() calls
				vi.clearAllMocks(); // clear mocks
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
					expect(plugin.statesStore.has(chartInstance.id)).toBe(true);

					// destroy the chart
					chartInstance.destroy();

					// assert that the chart is not kept in the internal states store any more
					expect(plugin.statesStore.has(chartInstance.id)).not.toBe(true);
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

					(chartInstance.tooltip as any).update = vi.fn();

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
				// array-like, as Chart.js reads touches[0]
				const touchList = Object.assign([...touches], {
					item: (i: number) => touches[i] ?? null,
				});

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
					expect(mouseMoveEvent.defaultPrevented).toBe(true);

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
					expect(clickEvent.defaultPrevented).toBe(true);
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
				"should end a mouse drag gesture whose mouseup was lost when the button is pressed again",
				() => {
					const state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);

					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);

					const mouseDownEvent = new MouseEvent(
						"mousedown",
						mouseEventInit(30, 15),
					);
					chartInstance.canvas.dispatchEvent(mouseDownEvent);

					expect(util.dragEndCallback).toHaveBeenCalledExactlyOnceWith(
						mouseDownEvent,
						chartInstance,
						state,
					);
					expect(util.dragStartCallback).toHaveBeenCalledTimes(2);
					expect(util.dragStartCallback).toHaveBeenLastCalledWith(
						mouseDownEvent,
						chartInstance,
						state,
					);

					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(30, 15)),
					);
					expect(util.dragEndCallback).toHaveBeenCalledTimes(2);
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should leave a chart on an OffscreenCanvas, which has no style, alone",
				() => {
					const canvas = { addEventListener: vi.fn() };
					const offscreenChart = {
						id: "offscreen",
						canvas,
						options: { plugins: { dragData: true } },
					} as unknown as Chart;

					expect(() =>
						ChartJSDragDataPlugin.afterInit(offscreenChart),
					).not.toThrow();
					expect(canvas.addEventListener).not.toHaveBeenCalled();

					ChartJSDragDataPlugin.beforeDestroy(offscreenChart);
					ChartJSDragDataPlugin.afterDestroy(offscreenChart);
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should handle a touch drag gesture",
				() => {
					vi.useFakeTimers();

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
						expect(touchMoveEvent.defaultPrevented).toBe(true);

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
						vi.advanceTimersByTime(1000);
						chartInstance.canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(20, 15)),
						);
						expect(util.dragStartCallback).toHaveBeenCalledTimes(2);
						window.dispatchEvent(
							new MouseEvent("mouseup", mouseEventInit(20, 15)),
						);
					} finally {
						vi.useRealTimers();
					}
				},
			);

			(unitTestCategoryAllowed("pluginEnablement") ? test : it.skip)(
				"should not bind drag listeners when the plugin is not enabled for the chart",
				() => {
					for (const pluginsOptions of [{}, { dragData: false }]) {
						chartInstance.destroy();
						// note: the base options are overridden, since they enable the plugin by default
						chartInstance = setupChartInstance(chartType, undefined, {
							baseOptions: {
								animation: false,
								plugins: pluginsOptions,
							} as any,
						});

						chartInstance.canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(10, 15)),
						);
						chartInstance.canvas.dispatchEvent(
							createTouchEvent("touchstart", [
								{ identifier: 1, clientX: 10, clientY: 15 },
							]),
						);

						expect(util.dragStartCallback).not.toHaveBeenCalled();
					}
				},
			);

			(unitTestCategoryAllowed("pluginEnablement") ? test : it.skip)(
				"should pass through events of a gesture that did not grab any data point",
				() => {
					mockDragStartGrabbing(false);

					document.body.appendChild(chartInstance.canvas);
					const documentMouseDownListener = vi.fn();
					document.addEventListener("mousedown", documentMouseDownListener);

					try {
						const mouseDownEvent = new MouseEvent(
							"mousedown",
							mouseEventInit(10, 15),
						);
						chartInstance.canvas.dispatchEvent(mouseDownEvent);

						expect(util.dragStartCallback).toHaveBeenCalledTimes(1);
						// mousedown is never suppressed & bubbles up to other listeners
						expect(documentMouseDownListener).toHaveBeenCalledTimes(1);
						expect(mouseDownEvent.defaultPrevented).toBe(false);
						expect(document.documentElement.style.userSelect).not.toBe("none");

						const mouseMoveEvent = new MouseEvent(
							"mousemove",
							mouseEventInit(20, 15),
						);
						window.dispatchEvent(mouseMoveEvent);
						const mouseUpEvent = new MouseEvent(
							"mouseup",
							mouseEventInit(20, 15),
						);
						window.dispatchEvent(mouseUpEvent);

						expect(mouseMoveEvent.defaultPrevented).toBe(false);
						expect(mouseUpEvent.defaultPrevented).toBe(false);
						expect(util.updateData).not.toHaveBeenCalled();
						expect(util.dragEndCallback).not.toHaveBeenCalled();

						// the same applies to touch gestures
						const touchMoveEvent = createTouchEvent("touchmove", [
							{ identifier: 1, clientX: 20, clientY: 15 },
						]);
						chartInstance.canvas.dispatchEvent(
							createTouchEvent("touchstart", [
								{ identifier: 1, clientX: 10, clientY: 15 },
							]),
						);
						chartInstance.canvas.dispatchEvent(touchMoveEvent);
						chartInstance.canvas.dispatchEvent(
							createTouchEvent("touchend", [
								{ identifier: 1, clientX: 20, clientY: 15 },
							]),
						);

						expect(util.dragStartCallback).toHaveBeenCalledTimes(2);
						expect(touchMoveEvent.defaultPrevented).toBe(false);
						expect(util.updateData).not.toHaveBeenCalled();
						expect(util.dragEndCallback).not.toHaveBeenCalled();
					} finally {
						document.removeEventListener(
							"mousedown",
							documentMouseDownListener,
						);
						chartInstance.canvas.remove();
					}
				},
			);

			(unitTestCategoryAllowed("pluginEnablement") ? test : it.skip)(
				"should bind & unbind drag listeners when the plugin is toggled at runtime",
				() => {
					const pressCanvas = () =>
						chartInstance.canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(10, 15)),
						);
					const releaseMouse = () =>
						window.dispatchEvent(
							new MouseEvent("mouseup", mouseEventInit(10, 15)),
						);

					// enabled initially (JsdomTestChartOptions sets dragData: true)
					pressCanvas();
					releaseMouse();
					expect(util.dragStartCallback).toHaveBeenCalledTimes(1);

					// disable with `false`
					chartInstance.options.plugins!.dragData = false;
					chartInstance.update();
					pressCanvas();
					expect(util.dragStartCallback).toHaveBeenCalledTimes(1);

					// re-enable with an options object
					chartInstance.options.plugins!.dragData = { dragY: true } as any;
					chartInstance.update();
					pressCanvas();
					releaseMouse();
					expect(util.dragStartCallback).toHaveBeenCalledTimes(2);

					// disable by removing the option
					delete chartInstance.options.plugins!.dragData;
					chartInstance.update();
					pressCanvas();
					expect(util.dragStartCallback).toHaveBeenCalledTimes(2);

					// enable again
					chartInstance.options.plugins!.dragData = true;
					chartInstance.update();
					pressCanvas();
					releaseMouse();
					expect(util.dragStartCallback).toHaveBeenCalledTimes(3);
				},
			);

			(unitTestCategoryAllowed("pluginEnablement") ? test : it.skip)(
				"should hide a mousedown that grabs a data point from canvas listeners bound before the plugin's",
				() => {
					// e.g. chartjs-plugin-zoom's listener, bound before the plugin gets enabled at runtime
					const canvasListener = vi.fn();
					chartInstance.options.plugins!.dragData = false;
					chartInstance.update();
					chartInstance.canvas.addEventListener("mousedown", canvasListener);
					chartInstance.options.plugins!.dragData = true;
					chartInstance.update();

					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(10, 15)),
					);
					expect(canvasListener).not.toHaveBeenCalled();

					// a mousedown that grabs nothing is passed through
					mockDragStartGrabbing(false);
					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					expect(canvasListener).toHaveBeenCalledOnce();
				},
			);

			(unitTestCategoryAllowed("pluginEnablement") ? test : it.skip)(
				"should bind drag listeners only once even if afterInit is run twice",
				() => {
					const plugin = Chart.registry.getPlugin(
						ChartJSDragDataPlugin.id,
					) as typeof ChartJSDragDataPlugin;

					plugin.afterInit(chartInstance as any);
					plugin.afterInit(chartInstance as any);

					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(10, 15)),
					);

					expect(util.dragStartCallback).toHaveBeenCalledTimes(1);
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should not suppress the click following a mouse gesture that did not move the cursor",
				async () => {
					// let the click suppression after the drags of previous tests expire
					await new Promise((resolve) => setTimeout(resolve, 0));

					document.body.appendChild(chartInstance.canvas);

					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(10, 15)),
					);

					const clickEvent = new MouseEvent("click", mouseEventInit(10, 15));
					chartInstance.canvas.dispatchEvent(clickEvent);
					expect(clickEvent.defaultPrevented).toBe(false);

					chartInstance.canvas.remove();
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should end a touch drag gesture on touchcancel",
				() => {
					const state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);
					const touch = { identifier: 1, clientX: 10, clientY: 15 };

					chartInstance.canvas.dispatchEvent(
						createTouchEvent("touchstart", [touch]),
					);

					const touchCancelEvent = createTouchEvent("touchcancel", [touch]);
					chartInstance.canvas.dispatchEvent(touchCancelEvent);

					expect(util.dragEndCallback).toHaveBeenCalledExactlyOnceWith(
						touchCancelEvent,
						chartInstance,
						state,
					);

					// moves of the cancelled touch should be ignored
					chartInstance.canvas.dispatchEvent(
						createTouchEvent("touchmove", [touch]),
					);
					expect(util.updateData).not.toHaveBeenCalled();
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should stop the propagation of handled events, like d3-drag",
				() => {
					const canvas = chartInstance.canvas;
					const touch = { identifier: 1, clientX: 10, clientY: 15 };
					const containerListener = vi.fn();
					const eventTypes = [
						"mousedown",
						"mousemove",
						"mouseup",
						"touchstart",
						"touchmove",
						"touchend",
						"touchcancel",
					];

					document.body.appendChild(canvas);
					for (const type of eventTypes) {
						document.body.addEventListener(type, containerListener);
					}

					try {
						// a mousedown that does not start a gesture should propagate
						canvas.dispatchEvent(
							new MouseEvent(
								"mousedown",
								mouseEventInit(10, 15, { button: 2 }),
							),
						);
						expect(containerListener).toHaveBeenCalledOnce();
						containerListener.mockClear();

						canvas.dispatchEvent(
							new MouseEvent("mousedown", mouseEventInit(10, 15)),
						);
						canvas.dispatchEvent(
							new MouseEvent("mousemove", mouseEventInit(20, 15)),
						);
						canvas.dispatchEvent(
							new MouseEvent("mouseup", mouseEventInit(20, 15)),
						);
						canvas.dispatchEvent(createTouchEvent("touchstart", [touch]));
						canvas.dispatchEvent(createTouchEvent("touchmove", [touch]));
						canvas.dispatchEvent(createTouchEvent("touchend", [touch]));
						canvas.dispatchEvent(createTouchEvent("touchstart", [touch]));
						canvas.dispatchEvent(createTouchEvent("touchcancel", [touch]));

						expect(util.dragEndCallback).toHaveBeenCalledTimes(3);
						expect(containerListener).not.toHaveBeenCalled();
					} finally {
						for (const type of eventTypes) {
							document.body.removeEventListener(type, containerListener);
						}
						canvas.remove();
					}
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should end an active mouse drag gesture when the chart is destroy()-ed",
				() => {
					const prevUserSelect = document.documentElement.style.userSelect;

					chartInstance.canvas.dispatchEvent(
						new MouseEvent("mousedown", mouseEventInit(10, 15)),
					);
					expect(document.documentElement.style.userSelect).toBe("none");

					chartInstance.destroy();

					expect(document.documentElement.style.userSelect).toBe(
						prevUserSelect,
					);

					const selectStartEvent = new Event("selectstart", {
						cancelable: true,
					});
					window.dispatchEvent(selectStartEvent);
					expect(selectStartEvent.defaultPrevented).toBe(false);

					window.dispatchEvent(
						new MouseEvent("mousemove", mouseEventInit(20, 15)),
					);
					window.dispatchEvent(
						new MouseEvent("mouseup", mouseEventInit(20, 15)),
					);
					expect(util.updateData).not.toHaveBeenCalled();
					expect(util.dragEndCallback).not.toHaveBeenCalled();
				},
			);

			(unitTestCategoryAllowed("dragListenersRegistration") ? test : it.skip)(
				"should disable touch scrolling on the canvas until the chart is destroy()-ed",
				() => {
					const canvas = chartInstance.canvas;
					chartInstance.destroy();

					// set a touch-action that the plugin should restore
					canvas.style.touchAction = "pan-y";
					const chart = new Chart(canvas, chartInstance.config as any);
					expect(canvas.style.touchAction).toBe("none");

					chart.destroy();
					expect(canvas.style.touchAction).toBe("pan-y");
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
