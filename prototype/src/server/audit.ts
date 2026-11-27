// SPDX-License-Identifier: Apache-2.0
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export interface AuditRecord {
  at: string;
  principal: string;
  groups: string[];
  method: string;
  uri?: string;
  digest?: string;
  version?: string;
  decision: "allow" | "deny" | "not-found";
  reason?: string;
  count?: number;
  requestId?: string | number;
}

export class AuditLog {
  constructor(private path?: string, private echo = false) {
    if (path) mkdirSync(dirname(path), { recursive: true });
  }
  write(r: Omit<AuditRecord, "at">): void {
    const line = JSON.stringify({ at: new Date().toISOString(), ...r });
    if (this.path) appendFileSync(this.path, line + "\n");
    if (this.echo) console.error(line);
  }
}
