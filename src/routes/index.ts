import type { FastifyInstance } from "fastify";
import * as tenantsController from "../controllers/tenants.controller";
import * as articlesController from "../controllers/articles.controller";
import * as duplicatesController from "../controllers/duplicates.controller";

export async function registerRoutes(app: FastifyInstance) {
  app.get("/tenants", tenantsController.listTenants);
  app.post("/tenants", tenantsController.createTenant);

  app.get("/articles", articlesController.listArticles);
  app.post("/articles", articlesController.createArticle);
  app.get("/articles/:id", articlesController.getArticle);
  app.put("/articles/:id", articlesController.updateArticle);

  app.get("/duplicates", duplicatesController.listDuplicates);
}
