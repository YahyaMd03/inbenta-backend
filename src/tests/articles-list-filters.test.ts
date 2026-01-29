import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../server";
import { prisma } from "../db/prisma";

describe("articles list filters", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tenantId: string;
  let articleWithAliasId: string;

  beforeAll(async () => {
    app = await buildApp();
    await prisma.duplicateRecord.deleteMany();
    await prisma.alias.deleteMany();
    await prisma.articleTopic.deleteMany();
    await prisma.article.deleteMany();
    await prisma.tenant.deleteMany();

    const tenantRes = await app.inject({
      method: "POST",
      url: "/tenants",
      payload: { name: "Filter Tenant", primaryLocale: "en-US" },
      headers: { "content-type": "application/json" },
    });
    tenantId = (JSON.parse(tenantRes.payload) as { id: string }).id;

    const articleRes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "How to reset password",
        body: "Steps...",
        publishedYear: 2023,
        tenantId,
        aliases: ["Password reset", "Forgot password"],
      },
      headers: { "content-type": "application/json" },
    });
    articleWithAliasId = (JSON.parse(articleRes.payload) as { id: string }).id;

    await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "Billing guide",
        body: "Billing...",
        publishedYear: 2022,
        tenantId,
      },
      headers: { "content-type": "application/json" },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /articles?title=alias returns article containing that alias", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/articles?title=Password%20reset",
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload) as {
      items: { id: string; aliases: { name: string }[] }[];
    };
    expect(body.items.length).toBeGreaterThanOrEqual(1);
    const found = body.items.find((a) => a.id === articleWithAliasId);
    expect(found).toBeDefined();
    expect(found?.aliases.some((a) => a.name === "Password reset")).toBe(true);
  });

  it("GET /articles?title=title returns article with that title", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/articles?title=How%20to%20reset%20password",
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload) as { items: { id: string }[] };
    expect(body.items.some((a) => a.id === articleWithAliasId)).toBe(true);
  });

  it("GET /articles?tenantId= filters by tenant", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/articles?tenantId=${tenantId}`,
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload) as { items: { tenantId: string }[] };
    expect(body.items.every((a) => a.tenantId === tenantId)).toBe(true);
  });

  it("GET /articles?year= filters by published year", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/articles?year=2023",
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload) as { items: { publishedYear: number }[] };
    expect(body.items.every((a) => a.publishedYear === 2023)).toBe(true);
  });
});
