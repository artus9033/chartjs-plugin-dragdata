import { expect, it } from "vitest";

import type { PluginConfiguration } from "../../src";

it("lets an options object be typed as PluginConfiguration with only some of the options", () => {
	// checked by the type checker: this did not compile when the properties were declared as required
	const options: PluginConfiguration<"line"> = { round: 1 };

	expect(options).toEqual({ round: 1 });
});
