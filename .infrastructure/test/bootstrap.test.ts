import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import policy from "../lib/faith-entry-policy.json";

test("production app uses the existing standard bootstrap and matching entry permissions", () => {
  const outdir = mkdtempSync(path.join(tmpdir(), "faith-bootstrap-test-"));
  try {
    execFileSync(
      process.execPath,
      ["-r", "ts-node/register", "bin/faith-home.ts"],
      {
        cwd: path.resolve(__dirname, ".."),
        env: {
          ...process.env,
          CDK_OUTDIR: outdir,
          TS_NODE_PREFER_TS_EXTS: "true",
        },
        stdio: "pipe",
      },
    );
    const manifest = JSON.parse(
      readFileSync(path.join(outdir, "manifest.json"), "utf8").replace(
        /\$\{AWS::Partition\}/g,
        "aws",
      ),
    );
    const stack = manifest.artifacts["faith-home-app-stack"];
    expect(stack.properties.bootstrapStackVersionSsmParameter).toBe(
      "/cdk-bootstrap/hnb659fds/version",
    );
    expect(stack.properties.assumeRoleArn).toBe(
      "arn:aws:iam::664759038511:role/cdk-hnb659fds-deploy-role-664759038511-us-east-1",
    );
    expect(stack.properties.cloudFormationExecutionRoleArn).toBe(
      "arn:aws:iam::664759038511:role/cdk-hnb659fds-cfn-exec-role-664759038511-us-east-1",
    );
    const assets = JSON.parse(
      readFileSync(
        path.join(outdir, "faith-home-app-stack.assets.json"),
        "utf8",
      ).replace(/\$\{AWS::Partition\}/g, "aws"),
    );
    for (const asset of Object.values(assets.files) as {
      destinations: Record<
        string,
        { bucketName: string; assumeRoleArn: string }
      >;
    }[]) {
      for (const destination of Object.values(asset.destinations)) {
        expect(destination.bucketName).toBe(
          "cdk-hnb659fds-assets-664759038511-us-east-1",
        );
        expect(destination.assumeRoleArn).toBe(
          "arn:aws:iam::664759038511:role/cdk-hnb659fds-file-publishing-role-664759038511-us-east-1",
        );
      }
    }
    expect(
      policy.Statement.find((s) => s.Sid === "AssumeCdkBootstrapRoles"),
    ).toEqual(
      expect.objectContaining({
        Effect: "Allow",
        Action: "sts:AssumeRole",
        Resource: [
          stack.properties.assumeRoleArn,
          "arn:aws:iam::664759038511:role/cdk-hnb659fds-file-publishing-role-664759038511-us-east-1",
        ],
      }),
    );
    expect(
      policy.Statement.find((s) => s.Sid === "ReadBootstrapVersion"),
    ).toEqual(
      expect.objectContaining({
        Effect: "Allow",
        Action: "ssm:GetParameter",
        Resource:
          "arn:aws:ssm:us-east-1:664759038511:parameter/cdk-bootstrap/hnb659fds/version",
      }),
    );
  } finally {
    rmSync(outdir, { recursive: true, force: true });
  }
}, 60_000);
