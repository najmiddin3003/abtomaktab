import { route, json } from "@/lib/api";
import { getPracticalConfig } from "@/lib/practical/service";

export const GET = route(async () => json(await getPracticalConfig()));
