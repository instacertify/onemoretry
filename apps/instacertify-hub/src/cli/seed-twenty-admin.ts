import {
  createFetchMetadataClient,
  readSeedConfig,
  seedTwentyAdmin,
  waitForHttpOk,
} from "../twenty/seed-admin";

async function main() {
  const config = readSeedConfig();
  await waitForHttpOk(`${config.twentyServerUrl}/healthz`);
  const result = await seedTwentyAdmin({
    email: config.email,
    password: config.password,
    workspaceDisplayName: config.workspaceDisplayName,
    client: createFetchMetadataClient(config.twentyServerUrl),
    log: (message) => {
      console.log(message);
    },
  });
  console.log(
    JSON.stringify({
      status: result.status,
      workspaceId: "workspaceId" in result ? result.workspaceId : undefined,
      workspaceCount:
        "workspaceCount" in result ? result.workspaceCount : undefined,
    }),
  );
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Admin seed failed";
    console.error(message);
    process.exit(1);
  });
}
