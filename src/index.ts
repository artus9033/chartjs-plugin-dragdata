import ChartJSDragDataPlugin from "./plugin";

// ensure Chart.js type augmentations are bundled
export type * from "./typeAugmentations";

// export all types
export type * from "./types";

// export all utility functions: they are internal (and marked as such), but remain exported for backwards compatibility
export * from "./util";

export { ChartJSDragDataPlugin };
export default ChartJSDragDataPlugin;
