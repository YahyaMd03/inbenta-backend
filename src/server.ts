import "dotenv/config";
import Fastify from "fastify";
import { prisma } from "./db/prisma";
import { registerDuplicateConsumer } from "./events/duplicate.consumer";
import { registerRoutes } from "./routes";

export async function buildApp() {
  const app = Fastify({ logger: false });

  registerDuplicateConsumer(prisma);

  await registerRoutes(app);

  app.setErrorHandler((err, _req, reply) => {
    reply.status(500).send({ error: err.message ?? "Internal server error" });
  });

  return app;
}

async function main() {
  const app = await buildApp();
  const port = Number(process.env.PORT) || 3000;
  await app.listen({ port, host: "0.0.0.0" });
  console.log(`Server listening on http://localhost:${port}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
