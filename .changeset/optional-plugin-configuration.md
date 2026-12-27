---
"chartjs-plugin-dragdata": patch
---

Declare the properties of the `PluginConfiguration` type as optional, so that an options object can be typed with it: `const options: PluginConfiguration<"line"> = { round: 1 }` no longer fails to compile.
