/**
 * @jest-config-loader ts-node
 * @jest-config-loader-options {"transpileOnly": true}
 */
import type { Config } from "jest";

import commonJestConfig from "../__config__/commonJestConfig";

const config: Config = {
	...commonJestConfig,
	displayName: "integration",
	testMatch: ["**/*.spec.[jt]s?(x)"],
};

export default config;
