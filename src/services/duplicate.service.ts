import { prisma } from "../db/prisma";
import type { DuplicateRecordWithArticlesDTO } from "../types/dtos";

export interface ListDuplicatesFilters {
  tenantId?: string;
}

export async function listDuplicates(filters: ListDuplicatesFilters = {}): Promise<DuplicateRecordWithArticlesDTO[]> {
  const records = await prisma.duplicateRecord.findMany({
    where: filters.tenantId ? { tenantId: filters.tenantId } : undefined,
    orderBy: { createdAt: "desc" },
  });

  const newIds = [...new Set(records.map((r) => r.newArticleId))];
  const existingIds = [...new Set(records.map((r) => r.existingArticleId))];
  const articleIds = [...new Set([...newIds, ...existingIds])];

  const articles =
    articleIds.length > 0
      ? await prisma.article.findMany({
          where: { id: { in: articleIds } },
          select: { id: true, title: true },
        })
      : [];
  const articleMap = new Map(articles.map((a) => [a.id, a]));

  return records.map((r) => ({
    id: r.id,
    tenantId: r.tenantId,
    newArticleId: r.newArticleId,
    existingArticleId: r.existingArticleId,
    matchedOn: r.matchedOn as "title" | "alias",
    matchedValue: r.matchedValue,
    createdAt: r.createdAt.toISOString(),
    newArticle: articleMap.get(r.newArticleId),
    existingArticle: articleMap.get(r.existingArticleId),
  }));
}
