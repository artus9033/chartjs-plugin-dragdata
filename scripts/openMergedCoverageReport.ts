import open from "open";
import path from "path";

import { mergedCoverageDirPath } from "./utils/paths";

const htmlPath = path.join(
	mergedCoverageDirPath,
	"report",
	"html",
	"index.html",
);

console.info(`Opening coverage report: ${htmlPath}`);

void open(htmlPath);
