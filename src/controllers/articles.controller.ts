import type { FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import * as articleService from "../services/article.service";

const createArticleSchema = z.object({
  title: z.string().min(1),
  body: z.string(),
  publishedYear: z.number().int().min(1900).max(2100),
  tenantId: z.string().min(1),
  aliases: z.array(z.string()).optional().default([]),
  topicIds: z.array(z.string().min(1)).optional().default([]),
});

const updateArticleSchema = z.object({
  title: z.string().min(1).optional(),
  body: z.string().optional(),
  publishedYear: z.number().int().min(1900).max(2100).optional(),
  aliases: z.array(z.string()).optional(),
  topicIds: z.array(z.string().min(1)).optional(),
});

const listArticlesQuerySchema = z.object({
  title: z.string().optional(),
  tenantId: z.string().min(1).optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
});

export async function listArticles(req: FastifyRequest, reply: FastifyReply) {
  const parsed = listArticlesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return reply.status(400).send({ error: "Invalid query", details: parsed.error.flatten() });
  }
  const { items } = await articleService.listArticles(parsed.data);
  return reply.send({ items });
}

export async function getArticle(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const article = await articleService.getArticleById(req.params.id);
  if (!article) {
    return reply.status(404).send({ error: "Article not found", code: "NOT_FOUND" });
  }
  return reply.send(article);
}

export async function createArticle(req: FastifyRequest, reply: FastifyReply) {
  const parsed = createArticleSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.status(400).send({ error: "Validation failed", details: parsed.error.flatten() });
  }
  try {
    const article = await articleService.createArticle(parsed.data);
    return reply.status(201).send(article);
  } catch (err: unknown) {
    const prismaErr = err as { code?: string };
    if (prismaErr.code === "P2003") {
      return reply.status(400).send({ error: "Invalid tenantId or topicId", code: "FOREIGN_KEY" });
    }
    throw err;
  }
}

export async function updateArticle(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const parsed = updateArticleSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.status(400).send({ error: "Validation failed", details: parsed.error.flatten() });
  }
  try {
    const article = await articleService.updateArticle(req.params.id, parsed.data);
    if (!article) {
      return reply.status(404).send({ error: "Article not found", code: "NOT_FOUND" });
    }
    return reply.send(article);
  } catch (err: unknown) {
    const prismaErr = err as { code?: string };
    if (prismaErr.code === "P2003") {
      return reply.status(400).send({ error: "Invalid topicId", code: "FOREIGN_KEY" });
    }
    throw err;
  }
}
