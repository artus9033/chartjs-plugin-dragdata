import type { ChartType } from "chart.js";

import type { ChartDataItemType } from "./ChartJSTypes";
import type {
	BoundaryDragEventCallback,
	DragEventCallback,
} from "./EventTypes";

/** @internal */
export type OptionalPluginConfiguration<TType extends ChartType> =
	PluginConfiguration<TType> | undefined;

/**
 * Options of the plugin for a chart, set as `options.plugins.dragData`. All are optional.
 *
 * Dragging is enabled for a chart only if `options.plugins.dragData` is this object or `true`, and disabled if it
 * is omitted or `false`. `dragData: false` also disables dragging on a dataset, a scale or a data point:
 * see [Configuration](https://artus9033.github.io/chartjs-plugin-dragdata/guide/configuration).
 *
 * @group Configuration
 */
export type PluginConfiguration<TType extends ChartType = ChartType> = {
	/**
	 * Allows dragging along the x-axis, which has to be numeric (linear, logarithmic or time).
	 *
	 * @defaultValue `false`
	 */
	dragX?: boolean;

	/**
	 * Allows dragging along the y-axis. The values of radar, polar area, pie and doughnut charts follow it as well.
	 *
	 * @defaultValue `true`
	 */
	dragY?: boolean;

	/**
	 * Number of decimal places the dragged value is rounded to, e.g. `1` turns `0.1234` into `0.1`.
	 *
	 * A number applies to every axis. An object sets it for each axis, e.g. `{ x: 0, y: 1 }`.
	 *
	 * @defaultValue `undefined` (no rounding)
	 */
	round?: number | PerAxisRoundConfiguration;

	/**
	 * Whether to show the tooltip of the dragged point during a drag. Its animation is turned off meanwhile,
	 * so that it keeps up with the point.
	 *
	 * `false` hides the tooltip from the first move of a drag until its end.
	 *
	 * @defaultValue `true`
	 */
	showTooltip?: boolean;

	/**
	 * How a floating bar, a `[start, end]` data point, is dragged.
	 *
	 * - `"resize"`: the end that is closer to the cursor when the drag starts follows the cursor.
	 * - `"move"`: the whole bar moves by the distance the cursor moves, and keeps its length.
	 *
	 * @defaultValue `"resize"`
	 */
	floatingBarMode?: "resize" | "move";

	/**
	 * Polar area charts only: lets the boundaries between the segments be dragged around the centre, which makes
	 * one segment wider and its neighbour narrower.
	 *
	 * @defaultValue `undefined` (boundaries are not dragged)
	 */
	polarArea?: PolarAreaBoundaryDraggingConfiguration;

	/**
	 * Called when a drag starts. Return `false` to cancel the drag.
	 *
	 * @example
	 * // keep the first data point of the first dataset fixed
	 * onDragStart: (event, datasetIndex, index) => {
	 * 	if (datasetIndex === 0 && index === 0) return false;
	 * }
	 */
	onDragStart?: DragEventCallback<TType>;

	/**
	 * Called on every move of a drag, with the new value.
	 *
	 * Return `false` to discard the new value. Return a data point of the same shape to store it instead of the
	 * new value: a number for a number, an array of the same length for a floating bar, an object with the
	 * coordinates of the data point under the same keys for an object, which is merged into the data point.
	 * It is stored as it is, neither rounded nor limited to the range of the axis, and the `magnet` is applied
	 * to it only when the drag ends. Any other return value is ignored.
	 *
	 * @example
	 * onDrag: (event, datasetIndex, index, value) => {
	 * 	// only allow positive values
	 * 	if ((value as number) < 0) return false;
	 * 	// stop at 20, however fast the point is dragged
	 * 	if ((value as number) > 20) return 20;
	 * }
	 */
	onDrag?: DragEventCallback<TType, boolean | void | ChartDataItemType<TType>>;

	/**
	 * Called when a drag ends, with the final value, e.g. to store it.
	 *
	 * Return a data point of the same shape, as from `onDrag`, to store it instead: the `magnet` is not applied
	 * to it. Any other return value is ignored.
	 */
	onDragEnd?: DragEventCallback<
		TType,
		boolean | void | ChartDataItemType<TType>
	>;

	/**
	 * Called when a boundary between two segments of a polar area chart is grabbed, with `polarArea.dragBoundaries`.
	 * Return `false` to cancel the drag.
	 */
	onBoundaryDragStart?: BoundaryDragEventCallback;

	/**
	 * Called on every move of a boundary drag, with the new angles of the two segments.
	 * Return `false` to discard them.
	 *
	 * @example
	 * // no segment gets wider than half of the chart
	 * onBoundaryDrag: (event, datasetIndex, leftIndex, rightIndex, angles) => {
	 * 	if (Math.max(...angles) > 180) return false;
	 * }
	 */
	onBoundaryDrag?: BoundaryDragEventCallback;

	/**
	 * Called when a boundary drag ends, with the final angles of the two segments, e.g. to store them.
	 */
	onBoundaryDragEnd?: BoundaryDragEventCallback;

	/**
	 * Snaps the value when a drag ends, or on every move with `applyDuringDrag`.
	 *
	 * @example
	 * // snap to whole numbers
	 * magnet: { to: (value) => Math.round(value as number) }
	 */
	magnet?: {
		/**
		 * Receives the dragged data point and returns the one to store instead.
		 *
		 * With `applyDuringDrag` it must return its own result unchanged, as it is called on every move
		 * and once more when the drag ends.
		 */
		to: (value: ChartDataItemType<TType>) => ChartDataItemType<TType>;

		/**
		 * Whether to snap the value on every move of a drag as well, before `onDrag` is called.
		 *
		 * @defaultValue `false`
		 */
		applyDuringDrag?: boolean;
	};
};

/**
 * Dragging the boundaries between the segments of a polar area chart, as the `polarArea` option.
 *
 * @group Configuration
 */
export type PolarAreaBoundaryDraggingConfiguration = {
	/**
	 * Whether the boundaries between the segments can be dragged, except the one between the last and the first
	 * segment, where Chart.js starts to lay out the segments.
	 *
	 * @defaultValue `false`
	 */
	dragBoundaries?: boolean;

	/**
	 * How far from a boundary, in pixels, a drag may start to grab it. Whatever the value, a boundary is
	 * grabbed within a quarter of the angle of the segment under the cursor only.
	 *
	 * @defaultValue `8`
	 */
	boundaryHitTolerancePx?: number;

	/**
	 * The smallest angle, in degrees, that a segment can be narrowed to. A narrower one cannot be narrowed.
	 *
	 * @defaultValue `1`
	 */
	minSegmentAngleDeg?: number;
};

/**
 * Decimal places for each axis, as the `round` option. An axis that is left out is not rounded.
 *
 * `x` and `y` are the horizontal and the vertical direction, not scale ids: every y-axis of a chart uses `y`.
 *
 * @group Configuration
 */
export type PerAxisRoundConfiguration = {
	/** Decimal places of values along the x-axis. */
	x?: number;

	/** Decimal places of values along the y-axis, and of the values of pie and doughnut charts. */
	y?: number;

	/** Decimal places of the values of radar and polar area charts. */
	r?: number;
};

/**
 * Per-scale configuration, set as `dragData` in the options of a scale.
 *
 * @hidden
 */
export type ScaleDraggingConfiguration = boolean;

/**
 * `dragX` and `dragY` of a single dataset or data point, set as its `dragData`.
 *
 * They replace the `dragX` and `dragY` of the chart, and those of a data point replace those of its dataset.
 * An axis that is left out is decided by the level above.
 *
 * @group Configuration
 */
export type AxisDraggingOptions = {
	/** Allows dragging along the x-axis. */
	dragX?: boolean;

	/** Allows dragging along the y-axis. */
	dragY?: boolean;
};

/**
 * Per-dataset configuration, set as `dragData` on a dataset.
 *
 * @hidden
 */
export type DatasetDraggingConfiguration = boolean | AxisDraggingOptions;

/**
 * Per-data-point configuration, set as `dragData` on a data point (object data points only).
 *
 * @hidden
 */
export type DataPointDraggingConfiguration = boolean | AxisDraggingOptions;
