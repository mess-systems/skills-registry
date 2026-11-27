#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
import { main } from "../src/cli.ts";
import { UserError } from "../src/util.ts";

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    if (e instanceof UserError || (e as { code?: string }).code?.startsWith?.("ERR_PARSE_ARGS")) console.error(`mess-skills: ${(e as Error).message}`);
    else console.error(e);
    process.exit(2);
  },
);
