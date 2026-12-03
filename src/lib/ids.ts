import { randomBytes } from "node:crypto";

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

/** MongoDB ObjectId formatidagi identifikator (4 bayt vaqt + 8 bayt tasodifiy). */
export function newObjectId(): string {
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0");
  return ts + randomBytes(8).toString("hex");
}

export function isObjectId(v: unknown): v is string {
  return typeof v === "string" && OBJECT_ID_RE.test(v);
}
