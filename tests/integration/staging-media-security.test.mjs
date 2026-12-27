import test from "node:test";
import {securityHarness} from "./media-security-harness.mjs";
import {runMediaSecurity} from "./media-security-suite.mjs";
test("Stage 4.3 real hosted staging media security matrix",{timeout:1800000},async t=>runMediaSecurity(t,securityHarness("staging")));
