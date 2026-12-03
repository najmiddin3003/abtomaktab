import "server-only";
import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/api";

function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined || v === null) return undefined;
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x))) as Prisma.InputJsonValue;
}

/** Admin paneldagi har bir o'zgarishni audit jurnaliga yozish. */
export async function audit(
  req: NextRequest | null,
  actorId: string,
  action: string,
  entity: string,
  entityId: string | number | null,
  before?: unknown,
  after?: unknown,
) {
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      entity,
      entityId: entityId === null ? null : String(entityId),
      before: toJson(before),
      after: toJson(after),
      ip: req ? clientIp(req) : null,
    },
  });
}
