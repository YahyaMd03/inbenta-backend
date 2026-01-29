export interface TenantCreateInput {
  name: string;
  primaryLocale: string;
}

export interface TenantDTO {
  id: string;
  name: string;
  primaryLocale: string;
  createdAt: string;
}

export interface ArticleCreateInput {
  title: string;
  body: string;
  publishedYear: number;
  tenantId: string;
  aliases?: string[];
  topicIds?: string[];
}

export interface ArticleUpdateInput {
  title?: string;
  body?: string;
  publishedYear?: number;
  aliases?: string[];
  topicIds?: string[];
}

export interface AliasDTO {
  id: string;
  name: string;
}

export interface TopicDTO {
  id: string;
  name: string;
}

export interface ArticleDTO {
  id: string;
  title: string;
  body: string;
  publishedYear: number;
  tenantId: string;
  needsReview: boolean;
  aliases: AliasDTO[];
  topics: TopicDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateRecordDTO {
  id: string;
  tenantId: string;
  newArticleId: string;
  existingArticleId: string;
  matchedOn: "title" | "alias";
  matchedValue: string;
  createdAt: string;
}

export interface DuplicateRecordWithArticlesDTO extends DuplicateRecordDTO {
  newArticle?: { id: string; title: string };
  existingArticle?: { id: string; title: string };
}
