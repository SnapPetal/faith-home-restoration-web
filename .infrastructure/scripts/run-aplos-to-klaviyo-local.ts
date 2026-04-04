import fs from "fs";
import path from "path";
import { handler } from "../lambda/aplos-to-klaviyo";

function loadEnvFile(filePath: string) {
  const contents = fs.readFileSync(filePath, "utf8");
  const lines = contents.split(/\r?\n/);
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    index += 1;

    if (!line || line.trim().startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1);

    if (value === "-----BEGIN PRIVATE KEY-----") {
      const keyLines = [value];
      while (index < lines.length) {
        keyLines.push(lines[index]);
        if (lines[index] === "-----END PRIVATE KEY-----") {
          index += 1;
          break;
        }
        index += 1;
      }
      value = keyLines.join("\n");
    }

    process.env[key] = value;
  }
}

async function main() {
  const envPath =
    process.argv[2] || path.resolve(__dirname, "..", ".env");

  process.env.LOCAL_RUN = "true";

  if (fs.existsSync(envPath)) {
    loadEnvFile(envPath);
  }

  const result = await handler();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
