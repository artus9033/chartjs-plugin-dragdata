/** @internal */
export type DraggingConfiguration = Record<
	| "chartDraggingDisabled"
	| "datasetDraggingDisabled"
	| "xAxisDraggingDisabled"
	| "yAxisDraggingDisabled"
	| "dataPointDraggingDisabled",
	boolean
>;

/** @internal */
export type AxisDraggingConfiguration = Pick<
	DraggingConfiguration,
	"xAxisDraggingDisabled" | "yAxisDraggingDisabled"
>;
