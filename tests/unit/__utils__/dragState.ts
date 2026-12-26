import type { ChartType, InteractionItem, Chart as TChart } from "chart.js";
import { vi } from "vitest";

import ChartJSDragDataPlugin, { type DragDataState } from "../../../src";
import { setupChartInstance } from "./utils";

/**
 * Creates a chart via {@link setupChartInstance} and builds its scales & dataset metadata.
 *
 * Chart.js never updates charts whose canvas is not attached to the document, so without
 * the explicit `update()` such charts have no `chart.scales` and no scale IDs in their dataset metadata.
 * Note: the canvas has a 0x0 layout in jsdom, so pixel <-> value conversions still need to be mocked.
 */
export function setupChartWithScales<TType extends ChartType>(
	...args: Parameters<typeof setupChartInstance<TType>>
): TChart<TType> {
	const chart = setupChartInstance<TType>(...args);
	chart.update();

	return chart;
}

/**
 * Makes Chart.js's hit-testing (`chart.getElementsAtEventForMode`) return `items`,
 * i.e. simulates that `items` are under the cursor, regardless of the canvas layout in jsdom.
 */
export function mockHitTest(chart: TChart<any>, items: InteractionItem[]) {
	return vi
		.spyOn(chart, "getElementsAtEventForMode")
		.mockImplementation(() => items);
}

/**
 * Returns the plugin's internal drag state for `chart`, as stored by the plugin's `afterInit` hook.
 */
export function getDragState(chart: TChart<any>): DragDataState {
	return ChartJSDragDataPlugin.statesStore.get(chart.id)!;
}
