import type { FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import * as tenantService from "../services/tenant.service";

const createTenantSchema = z.object({
  name: z.string().min(1),
  primaryLocale: z.string().min(1),
});

export async function listTenants(_req: FastifyRequest, reply: FastifyReply) {
  const tenants = await tenantService.getTenants();
  return reply.send(tenants);
}

export async function createTenant(req: FastifyRequest, reply: FastifyReply) {
  const parsed = createTenantSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.status(400).send({ error: "Validation failed", details: parsed.error.flatten() });
  }
  const tenant = await tenantService.createTenant(parsed.data);
  return reply.status(201).send(tenant);
}
