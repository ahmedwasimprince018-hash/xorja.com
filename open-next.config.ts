import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // Dynamic e-commerce storefront & admin powered by PostgreSQL.
  // To enable R2 incremental caching later, create an R2 bucket in wrangler.jsonc
  // and configure r2IncrementalCache here.
});
