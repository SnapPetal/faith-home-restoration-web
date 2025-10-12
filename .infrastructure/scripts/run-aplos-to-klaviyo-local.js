// Simple local runner for the scheduled Lambda (pure Node.js)
// Usage:
//   cd .infrastructure
//   // Option A: provide envs via .env file (preferred):
//   //   Create .infrastructure/.env (or pass a path as first arg)
//   //   Then run:
//   //     node scripts/run-aplos-to-klaviyo-local.js [path/to/.env]
//   //
//   // Option B: provide envs inline:
//   //   KLAVIYO_API_KEY=... \
//   //   APLOS_CLIENT_ID=... \
//   //   APLOS_PRIVATE_KEY_PEM="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----" \
//   //   APLOS_ACCOUNT_ID=... \
//   //   node scripts/run-aplos-to-klaviyo-local.js
//
// Notes:
// - When KLAVIYO_API_KEY and APLOS_PRIVATE_KEY_PEM are provided, the Lambda
//   will NOT read from Secrets Manager. This is intended for local testing.
// - The script will try to load env vars from an env file if provided.
// - The script will invoke the handler once and print the result.

const { handler } = require("../lambda/aplos-to-klaviyo.js");
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

function tryLoadEnvFromFile() {
  const argPath = process.argv[2];
  const candidates = [
    argPath && path.resolve(process.cwd(), argPath),
    path.resolve(__dirname, "../.env.local"),
    path.resolve(__dirname, "../.env"),
    path.resolve(__dirname, "../../.env"),
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const res = dotenv.config({ path: p });
      console.log(`Loaded env vars from: ${p}`);
      if (res.error) {
        console.warn("Warning: dotenv reported an error:", res.error.message);
      }
      return;
    }
  }
  console.log("No .env file found; relying on process environment.");
}

(async () => {
  try {
    tryLoadEnvFromFile();
    const res = await handler({ source: "local-runner" });
    console.log("Handler result:", res);
    process.exit(0);
  } catch (err) {
    console.error("Local run failed:", err?.message || err, err?.stack);
    process.exit(1);
  }
})();
