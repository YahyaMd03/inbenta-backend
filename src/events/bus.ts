import { EventEmitter } from "events";

export const bus = new EventEmitter();

export type DuplicatePayload = {
  tenantId: string;
  newArticleId: string;
  existingArticleId: string;
  matchedOn: "title" | "alias";
  matchedValue: string;
};

export const DUPLICATE_ARTICLE_WARNING = "duplicate_article_warning";
