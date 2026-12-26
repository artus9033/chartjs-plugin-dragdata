import type { Integration } from "../../__utils__/testsConfig";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";

export function integrationAllowed(integration: Integration): boolean {
	return isTestsConfigWhitelistItemAllowed(
		"integration",
		"whitelistedIntegrations",
		integration,
	);
}
