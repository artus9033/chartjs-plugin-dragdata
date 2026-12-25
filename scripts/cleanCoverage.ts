import fs from "fs";

import { coverageReportsDirPath } from "./utils/paths";

if (fs.existsSync(coverageReportsDirPath)) {
	console.log(`Removing coverage reports directory: ${coverageReportsDirPath}`);

	fs.rmSync(coverageReportsDirPath, { recursive: true });
}
