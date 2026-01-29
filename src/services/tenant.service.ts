import { prisma } from "../db/prisma";
import type { TenantCreateInput, TenantDTO } from "../types/dtos";

function toTenantDTO(t: { id: string; name: string; primaryLocale: string; createdAt: Date }): TenantDTO {
  return {
    id: t.id,
    name: t.name,
    primaryLocale: t.primaryLocale,
    createdAt: t.createdAt.toISOString(),
  };
}

export async function getTenants(): Promise<TenantDTO[]> {
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: "asc" } });
  return tenants.map(toTenantDTO);
}

export async function createTenant(data: TenantCreateInput): Promise<TenantDTO> {
  const tenant = await prisma.tenant.create({
    data: {
      name: data.name,
      primaryLocale: data.primaryLocale,
    },
  });
  return toTenantDTO(tenant);
}
