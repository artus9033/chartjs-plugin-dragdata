// not a .d.ts, so that Rollup bundles it with the other sources
import type { ChartType, Plugin } from "chart.js";

import type {
	DataPointDraggingConfiguration,
	DatasetDraggingConfiguration,
	PluginConfiguration,
	ScaleDraggingConfiguration,
} from "./types/Configuration";

declare module "chart.js" {
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	export interface ChartDatasetProperties<TType extends ChartType, TData> {
		/**
		 * `false` disables dragging the points of this dataset.
		 */
		dragData?: DatasetDraggingConfiguration | boolean;
	}

	export interface PluginOptionsByType<TType extends ChartType> {
		/**
		 * Options of chartjs-plugin-dragdata for this chart, or `false` to disable dragging in it.
		 *
		 * By default, every point can be dragged along the y-axis. `dragData: false` on a dataset, a scale
		 * or a data point disables dragging there, and a lower level cannot enable it again.
		 */
		dragData?: PluginConfiguration<TType> | boolean;
	}

	export interface CoreScaleOptions {
		/**
		 * `false` disables dragging along this scale.
		 *
		 * `true` enables it along an x-axis, as `dragX` does for every x-axis.
		 */
		dragData?: ScaleDraggingConfiguration | boolean;
	}

	export interface Point {
		/**
		 * `false` disables dragging this data point.
		 */
		dragData?: DataPointDraggingConfiguration | false;
	}
}

declare const ChartJSDragDataPlugin: Plugin;

export default ChartJSDragDataPlugin;
