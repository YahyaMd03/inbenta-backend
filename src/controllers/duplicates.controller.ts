import type { FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import * as duplicateService from "../services/duplicate.service";

const listDuplicatesQuerySchema = z.object({
  tenantId: z.string().min(1).optional(),
});

export async function listDuplicates(req: FastifyRequest, reply: FastifyReply) {
  const parsed = listDuplicatesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return reply.status(400).send({ error: "Invalid query", details: parsed.error.flatten() });
  }
  const items = await duplicateService.listDuplicates(parsed.data);
  return reply.send({ items });
}
