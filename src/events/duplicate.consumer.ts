import type { PrismaClient } from "@prisma/client";
import { bus, DUPLICATE_ARTICLE_WARNING, type DuplicatePayload } from "./bus";

export function registerDuplicateConsumer(prisma: PrismaClient): void {
  bus.on(DUPLICATE_ARTICLE_WARNING, async (payload: DuplicatePayload) => {
    try {
      await prisma.$transaction([
        prisma.duplicateRecord.create({
          data: {
            tenantId: payload.tenantId,
            newArticleId: payload.newArticleId,
            existingArticleId: payload.existingArticleId,
            matchedOn: payload.matchedOn,
            matchedValue: payload.matchedValue,
          },
        }),
        prisma.article.update({
          where: { id: payload.newArticleId },
          data: { needsReview: true },
        }),
      ]);
      // eslint-disable-next-line no-console
      console.log(
        `[duplicate.consumer] Marked article ${payload.newArticleId} as needs_review (matched ${payload.matchedOn}: ${payload.matchedValue})`
      );
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[duplicate.consumer] Error processing duplicate_article_warning:", err);
    }
  });
}
