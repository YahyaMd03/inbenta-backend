import { prisma } from "../src/db/prisma";

async function main() {
  const acme = await prisma.tenant.upsert({
    where: { id: "seed-tenant-acme" },
    update: {},
    create: {
      id: "seed-tenant-acme",
      name: "Acme",
      primaryLocale: "en-US",
    },
  });

  const beta = await prisma.tenant.upsert({
    where: { id: "seed-tenant-beta" },
    update: {},
    create: {
      id: "seed-tenant-beta",
      name: "Beta",
      primaryLocale: "en-GB",
    },
  });

  const topicHelp = await prisma.topic.upsert({
    where: { name: "Help" },
    update: {},
    create: { name: "Help" },
  });

  const topicAuth = await prisma.topic.upsert({
    where: { name: "Authentication" },
    update: {},
    create: { name: "Authentication" },
  });

  const topicBilling = await prisma.topic.upsert({
    where: { name: "Billing" },
    update: {},
    create: { name: "Billing" },
  });

  await prisma.article.upsert({
    where: { id: "seed-article-1" },
    update: {},
    create: {
      id: "seed-article-1",
      title: "How to reset your password",
      body: "Go to Settings > Security and click Reset password.",
      publishedYear: 2022,
      tenantId: acme.id,
      aliases: {
        create: [
          { name: "Password reset" },
          { name: "Forgot password" },
        ],
      },
      articleTopics: {
        create: [
          { topicId: topicHelp.id },
          { topicId: topicAuth.id },
        ],
      },
    },
  });

  await prisma.article.upsert({
    where: { id: "seed-article-2" },
    update: {},
    create: {
      id: "seed-article-2",
      title: "Managing your subscription",
      body: "You can upgrade or cancel from the Billing page.",
      publishedYear: 2023,
      tenantId: acme.id,
      aliases: {
        create: [{ name: "Subscription management" }],
      },
      articleTopics: {
        create: [{ topicId: topicBilling.id }],
      },
    },
  });

  await prisma.article.upsert({
    where: { id: "seed-article-3" },
    update: {},
    create: {
      id: "seed-article-3",
      title: "Getting started",
      body: "Welcome! This guide will help you get started.",
      publishedYear: 2023,
      tenantId: beta.id,
      aliases: {
        create: [{ name: "Quick start" }],
      },
      articleTopics: {
        create: [{ topicId: topicHelp.id }],
      },
    },
  });

  console.log("Seed completed: 2 tenants, 3 topics, 3 articles.");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
