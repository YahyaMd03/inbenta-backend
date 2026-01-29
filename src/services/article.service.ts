import type { PrismaClient } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";
import { bus, DUPLICATE_ARTICLE_WARNING } from "../events/bus";
import type { ArticleCreateInput, ArticleDTO, ArticleUpdateInput } from "../types/dtos";

type ArticleWithRelations = Awaited<
  ReturnType<PrismaClient["article"]["findUnique"]>
> & { aliases: { id: string; name: string }[]; articleTopics: { topic: { id: string; name: string } }[] };

function toArticleDTO(a: ArticleWithRelations): ArticleDTO {
  if (!a) throw new Error("Article is null");
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    publishedYear: a.publishedYear,
    tenantId: a.tenantId,
    needsReview: a.needsReview,
    aliases: a.aliases.map((al) => ({ id: al.id, name: al.name })),
    topics: a.articleTopics.map((at) => ({ id: at.topic.id, name: at.topic.name })),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

const articleInclude = {
  aliases: true,
  articleTopics: { include: { topic: true } },
} as const;

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

export async function checkAndEmitDuplicate(
  prismaClient: PrismaClient,
  newArticle: ArticleWithRelations
): Promise<void> {
  const existingArticles = await prismaClient.article.findMany({
    where: { tenantId: newArticle.tenantId, id: { not: newArticle.id } },
    include: { aliases: true },
  });

  const newTitleNorm = normalize(newArticle.title);
  const newAliasNorms = new Set(newArticle.aliases.map((a) => normalize(a.name)));

  for (const existing of existingArticles) {
    const existingTitleNorm = normalize(existing.title);
    const existingAliasNorms = new Set(existing.aliases.map((a) => normalize(a.name)));

    if (newTitleNorm === existingTitleNorm) {
      bus.emit(DUPLICATE_ARTICLE_WARNING, {
        tenantId: newArticle.tenantId,
        newArticleId: newArticle.id,
        existingArticleId: existing.id,
        matchedOn: "title" as const,
        matchedValue: newArticle.title,
      });
      return;
    }
    if (existingAliasNorms.has(newTitleNorm)) {
      bus.emit(DUPLICATE_ARTICLE_WARNING, {
        tenantId: newArticle.tenantId,
        newArticleId: newArticle.id,
        existingArticleId: existing.id,
        matchedOn: "alias" as const,
        matchedValue: newArticle.title,
      });
      return;
    }
    for (const newAliasNorm of newAliasNorms) {
      if (existingTitleNorm === newAliasNorm) {
        bus.emit(DUPLICATE_ARTICLE_WARNING, {
          tenantId: newArticle.tenantId,
          newArticleId: newArticle.id,
          existingArticleId: existing.id,
          matchedOn: "title" as const,
          matchedValue: newArticle.aliases.find((a) => normalize(a.name) === newAliasNorm)?.name ?? newAliasNorm,
        });
        return;
      }
      if (existingAliasNorms.has(newAliasNorm)) {
        bus.emit(DUPLICATE_ARTICLE_WARNING, {
          tenantId: newArticle.tenantId,
          newArticleId: newArticle.id,
          existingArticleId: existing.id,
          matchedOn: "alias" as const,
          matchedValue: newArticle.aliases.find((a) => normalize(a.name) === newAliasNorm)?.name ?? newAliasNorm,
        });
        return;
      }
    }
  }
}

export async function createArticle(data: ArticleCreateInput): Promise<ArticleDTO> {
  const article = await prisma.$transaction(async (tx) => {
    const created = await tx.article.create({
      data: {
        title: data.title,
        body: data.body,
        publishedYear: data.publishedYear,
        tenantId: data.tenantId,
        aliases: data.aliases?.length
          ? { create: data.aliases.map((name) => ({ name })) }
          : undefined,
        articleTopics: data.topicIds?.length
          ? { create: data.topicIds.map((topicId) => ({ topicId })) }
          : undefined,
      },
      include: articleInclude,
    });
    return created;
  });

  await checkAndEmitDuplicate(prisma, article as ArticleWithRelations);
  return toArticleDTO(article as ArticleWithRelations);
}

export interface ListArticlesFilters {
  title?: string;
  tenantId?: string;
  year?: number;
}

export async function listArticles(filters: ListArticlesFilters = {}): Promise<{ items: ArticleDTO[] }> {
  const where: Prisma.ArticleWhereInput = {};

  if (filters.tenantId) where.tenantId = filters.tenantId;
  if (filters.year != null) where.publishedYear = filters.year;

  if (filters.title && filters.title.trim() !== "") {
    const titleNorm = normalize(filters.title);
    const all = await prisma.article.findMany({
      where,
      include: articleInclude,
    });
    const filtered = all.filter((a) => {
      if (normalize(a.title) === titleNorm) return true;
      if (a.aliases.some((al) => normalize(al.name) === titleNorm)) return true;
      return false;
    });
    return { items: filtered.map((a) => toArticleDTO(a as ArticleWithRelations)) };
  }

  const articles = await prisma.article.findMany({
    where,
    include: articleInclude,
    orderBy: { createdAt: "desc" },
  });
  return { items: articles.map((a) => toArticleDTO(a as ArticleWithRelations)) };
}

export async function getArticleById(id: string): Promise<ArticleDTO | null> {
  const article = await prisma.article.findUnique({
    where: { id },
    include: articleInclude,
  });
  if (!article) return null;
  return toArticleDTO(article as ArticleWithRelations);
}

export async function updateArticle(id: string, data: ArticleUpdateInput): Promise<ArticleDTO | null> {
  const existing = await prisma.article.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id },
      data: {
        ...(data.title != null && { title: data.title }),
        ...(data.body != null && { body: data.body }),
        ...(data.publishedYear != null && { publishedYear: data.publishedYear }),
      },
    });
    await tx.alias.deleteMany({ where: { articleId: id } });
    if (data.aliases?.length) {
      await tx.alias.createMany({
        data: data.aliases.map((name) => ({ articleId: id, name })),
      });
    }
    await tx.articleTopic.deleteMany({ where: { articleId: id } });
    if (data.topicIds?.length) {
      await tx.articleTopic.createMany({
        data: data.topicIds.map((topicId) => ({ articleId: id, topicId })),
      });
    }
    return tx.article.findUnique({
      where: { id },
      include: articleInclude,
    });
  });

  if (!updated) return null;
  return toArticleDTO(updated as ArticleWithRelations);
}
