// A test that compiles a PDF needs Tectonic, installed only on navigator-vm.
// On GitHub's runner (CI=true) it is missing, so those tests skip there; on
// the VM a missing Tectonic still fails them, as a broken setup should (#169).
import { test } from "bun:test";

export const needsTectonic = test.skipIf(process.env.CI === "true" && !Bun.which("tectonic"));
