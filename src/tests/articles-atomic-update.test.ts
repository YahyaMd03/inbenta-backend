import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../server";
import { prisma } from "../db/prisma";

describe("articles atomic update", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tenantId: string;
  let topicId: string;

  beforeAll(async () => {
    app = await buildApp();
    await prisma.duplicateRecord.deleteMany();
    await prisma.alias.deleteMany();
    await prisma.articleTopic.deleteMany();
    await prisma.article.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.topic.deleteMany();

    const tenantRes = await app.inject({
      method: "POST",
      url: "/tenants",
      payload: { name: "Atomic Tenant", primaryLocale: "en-US" },
      headers: { "content-type": "application/json" },
    });
    tenantId = (JSON.parse(tenantRes.payload) as { id: string }).id;

    const topic = await prisma.topic.create({ data: { name: "Atomic Topic" } });
    topicId = topic.id;

    const articleRes = await app.inject({
      method: "POST",
      url: "/articles",
      payload: {
        title: "Original Title",
        body: "Original body",
        publishedYear: 2023,
        tenantId,
        aliases: ["Original Alias"],
        topicIds: [topicId],
      },
      headers: { "content-type": "application/json" },
    });
    expect(articleRes.statusCode).toBe(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it("PUT /articles/:id atomically updates article, aliases, and topics", async () => {
    const listRes = await app.inject({ method: "GET", url: `/articles?tenantId=${tenantId}` });
    const list = JSON.parse(listRes.payload) as { items: { id: string }[] };
    const articleId = list.items[0].id;

    const updateRes = await app.inject({
      method: "PUT",
      url: `/articles/${articleId}`,
      payload: {
        title: "Updated Title",
        body: "Updated body",
        publishedYear: 2024,
        aliases: ["New Alias 1", "New Alias 2"],
        topicIds: [topicId],
      },
      headers: { "content-type": "application/json" },
    });
    expect(updateRes.statusCode).toBe(200);
    const updated = JSON.parse(updateRes.payload) as {
      title: string;
      body: string;
      publishedYear: number;
      aliases: { name: string }[];
      topics: { id: string }[];
    };
    expect(updated.title).toBe("Updated Title");
    expect(updated.body).toBe("Updated body");
    expect(updated.publishedYear).toBe(2024);
    expect(updated.aliases.map((a) => a.name).sort()).toEqual(["New Alias 1", "New Alias 2"]);
    expect(updated.topics.map((t) => t.id)).toContain(topicId);
  });

  it("PUT /articles/:id with invalid topicId returns 400 and leaves article unchanged", async () => {
    const listRes = await app.inject({ method: "GET", url: `/articles?tenantId=${tenantId}` });
    const list = JSON.parse(listRes.payload) as { items: { id: string; title: string; aliases: { name: string }[] }[] };
    const article = list.items.find((a) => a.title === "Updated Title") ?? list.items[0];
    const articleId = article.id;
    const titleBefore = article.title;
    const aliasesBefore = [...article.aliases.map((a) => a.name)];

    const fakeTopicId = "00000000-0000-0000-0000-000000000000";
    const updateRes = await app.inject({
      method: "PUT",
      url: `/articles/${articleId}`,
      payload: {
        title: "Should Not Update",
        topicIds: [fakeTopicId],
      },
      headers: { "content-type": "application/json" },
    });
    expect(updateRes.statusCode).toBe(400);

    const getRes = await app.inject({ method: "GET", url: `/articles/${articleId}` });
    const current = JSON.parse(getRes.payload) as { title: string; aliases: { name: string }[] };
    expect(current.title).toBe(titleBefore);
    expect(current.aliases.map((a) => a.name).sort()).toEqual(aliasesBefore.sort());
  });
});
