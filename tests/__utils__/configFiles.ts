import fs from "fs";
import path from "path";
import { parse } from "yaml";

/**
 * Loads the tests configuration from the YAML files in tests/__config__ & deep-merges them in the order (later files
 * override earlier ones): default.yml, {env}.yml, local.yml, local-{env}.yml, where {env} is the value of the
 * NODE_CONFIG_ENV or NODE_ENV (set to 'test' by Vitest) environment variable, or 'development' if neither is set.
 * To tweak the tests locally, copy default.yml to local.yml or e.g. local-test.yml (Vitest only) & modify it there.
 */

type ConfigObject = { [key: string]: unknown };

const CONFIG_DIR = path.join(__dirname, "..", "__config__");

const env =
	process.env["NODE_CONFIG_ENV"] || process.env["NODE_ENV"] || "development";

function isConfigObject(value: unknown): value is ConfigObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeDeep(into: ConfigObject, from: ConfigObject) {
	for (const [key, value] of Object.entries(from)) {
		// keys that would reach Object.prototype through `into`
		if (key === "__proto__" || key === "constructor") {
			continue;
		}

		const existing = into[key];

		if (isConfigObject(existing) && isConfigObject(value)) {
			mergeDeep(existing, value);
		} else {
			into[key] = value;
		}
	}
}

/** Paths of the configuration files that were loaded, in the order of merging */
export const configSources: string[] = [];

const config: ConfigObject = {};

for (const baseName of ["default", env, "local", `local-${env}`]) {
	const filePath = path.join(CONFIG_DIR, `${baseName}.yml`);

	if (fs.existsSync(filePath)) {
		const content: unknown = parse(fs.readFileSync(filePath, "utf8"));

		configSources.push(filePath);

		if (isConfigObject(content)) {
			mergeDeep(config, content);
		}
	}
}

/**
 * Returns the value at the given dot-separated key of the merged configuration
 * @param key the dot-separated path of the value, e.g. `unit.whitelistedTestCategories`
 * @returns the value (`null` if the key is present without a value) or `undefined` if the key is not present
 */
export function getConfigValue(key: string): unknown {
	return key
		.split(".")
		.reduce<unknown>(
			(value, part) => (isConfigObject(value) ? value[part] : undefined),
			config,
		);
}
