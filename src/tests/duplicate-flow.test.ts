import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../server";
import { prisma } from "../db/prisma";

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("duplicate article flow", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp();
    await prisma.duplicateRecord.deleteMany();
    await prisma.alias.deleteMany();
    await prisma.articleTopic.deleteMany();
    await prisma.article.deleteMany();
    await prisma.tenant.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it("creating duplicate article triggers DuplicateRecord and sets needsReview", async () => {
    const tenantRes = await app.inject({
      method: "POST",
      url: "/tenants",
      payload: { name: "Test Tenant", primaryLocale: "en-US" },
      headers: { "content-type": "application/json" },
    });
    expect(tenantRes.statusCode).toBe(201);
    const tenant = JSON.parse(tenantRes.payload) as { id: string };
    const tenantId = tenant.id;

    const articleARes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "Unique Title For Duplicate Test",
        body: "Body A",
        publishedYear: 2024,
        tenantId,
        aliases: ["Alias A"],
      },
      headers: { "content-type": "application/json" },
    });
    expect(articleARes.statusCode).toBe(201);
    const articleA = JSON.parse(articleARes.payload) as { id: string };

    const articleBRes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "Unique Title For Duplicate Test",
        body: "Body B",
        publishedYear: 2024,
        tenantId,
        aliases: [],
      },
      headers: { "content-type": "application/json" },
    });
    expect(articleBRes.statusCode).toBe(201);
    const articleB = JSON.parse(articleBRes.payload) as { id: string };

    await delay(100);

    const records = await prisma.duplicateRecord.findMany({
      where: { newArticleId: articleB.id },
    });
    expect(records.length).toBe(1);
    expect(records[0].existingArticleId).toBe(articleA.id);
    expect(records[0].matchedOn).toBe("title");
    expect(records[0].matchedValue).toBe("Unique Title For Duplicate Test");

    const articleBUpdated = await prisma.article.findUnique({
      where: { id: articleB.id },
    });
    expect(articleBUpdated?.needsReview).toBe(true);
  });

  it("duplicate by alias creates DuplicateRecord and sets needsReview", async () => {
    const tenantRes = await app.inject({
      method: "POST",
      url: "/tenants",
      payload: { name: "Alias Test Tenant", primaryLocale: "en-US" },
      headers: { "content-type": "application/json" },
    });
    expect(tenantRes.statusCode).toBe(201);
    const tenantId = (JSON.parse(tenantRes.payload) as { id: string }).id;

    const firstRes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "First Article",
        body: "Body",
        publishedYear: 2024,
        tenantId,
        aliases: ["Shared Alias Name"],
      },
      headers: { "content-type": "application/json" },
    });
    expect(firstRes.statusCode).toBe(201);

    const secondRes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "Second Article",
        body: "Body",
        publishedYear: 2024,
        tenantId,
        aliases: ["Shared Alias Name"],
      },
      headers: { "content-type": "application/json" },
    });
    expect(secondRes.statusCode).toBe(201);
    const second = JSON.parse(secondRes.payload) as { id: string };

    await delay(100);

    const records = await prisma.duplicateRecord.findMany({
      where: { newArticleId: second.id },
    });
    expect(records.length).toBe(1);
    expect(records[0].matchedOn).toBe("alias");

    const secondUpdated = await prisma.article.findUnique({
      where: { id: second.id },
    });
    expect(secondUpdated?.needsReview).toBe(true);
  });
});
