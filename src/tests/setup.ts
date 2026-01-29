import { execSync } from "child_process";
import path from "path";

process.env.DATABASE_URL = process.env.DATABASE_URL ?? "file:" + path.join(process.cwd(), "prisma", "test.db");

execSync("npx prisma db push --accept-data-loss", {
  env: process.env,
  stdio: "inherit",
});
