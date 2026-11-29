import { getGameDatabasePath } from "./src/config/database";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: getGameDatabasePath(),
  },
});
