---
"chartjs-plugin-dragdata": patch
---

Stop declaring `d3-drag`, `d3-selection` and `playwright-test-coverage` as runtime dependencies: they were installed needlessly alongside the plugin.
