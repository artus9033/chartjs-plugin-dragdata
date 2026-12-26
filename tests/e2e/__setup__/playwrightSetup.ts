import { expect as playwrightExpect } from "playwright-test-coverage";

import { customMatchers } from "../../__setup__/commonSetup";

playwrightExpect.extend(customMatchers);
