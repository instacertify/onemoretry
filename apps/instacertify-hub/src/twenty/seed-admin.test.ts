import { describe, expect, it, vi } from "vitest";

import {
  createFetchMetadataClient,
  type GraphqlResponse,
  type MetadataClient,
  type MetadataRequest,
  readSeedConfig,
  redactSecrets,
  SeedAdminError,
  seedTwentyAdmin,
  waitForHttpOk,
} from "./seed-admin";

const EMAIL = "nikhil@instacertify.com";
const PASSWORD = "test-password-not-a-secret";

function clientFrom(
  handler: (
    input: MetadataRequest,
  ) => GraphqlResponse | Promise<GraphqlResponse>,
): { requests: MetadataRequest[]; client: MetadataClient } {
  const requests: MetadataRequest[] = [];
  return {
    requests,
    client: {
      request: async (input: MetadataRequest) => {
        requests.push(input);
        return handler(input);
      },
    },
  };
}

function operation(query: string): string {
  const match = query.match(/(query|mutation)\s+(\w+)/);
  return match?.[2] ?? "";
}

describe("seedTwentyAdmin", () => {
  it("refuses a missing or placeholder password before calling Twenty", async () => {
    expect(() => readSeedConfig({})).toThrow(SeedAdminError);
    expect(() =>
      readSeedConfig({
        SEED_ADMIN_EMAIL: EMAIL,
        SEED_ADMIN_PASSWORD: "replace_with_a_long_random_password",
        TWENTY_SERVER_URL: "http://localhost:3000",
      }),
    ).toThrow(expect.objectContaining({ code: "PLACEHOLDER_PASSWORD" }));
  });

  it("creates the admin and workspace when the email is new", async () => {
    const { client, requests } = clientFrom((input) => {
      const name = operation(input.query);
      if (name === "CheckUserExists") {
        return {
          data: {
            checkUserExists: { exists: false, availableWorkspacesCount: 0 },
          },
        };
      }
      if (name === "SignUp") {
        return {
          data: {
            signUp: {
              tokens: {
                accessOrWorkspaceAgnosticToken: { token: "access-token" },
              },
            },
          },
        };
      }
      if (name === "SignUpInNewWorkspace") {
        expect(input.token).toBe("access-token");
        expect(input.variables).toEqual({
          input: { displayName: "Instacertify" },
        });
        return {
          data: { signUpInNewWorkspace: { workspace: { id: "workspace-1" } } },
        };
      }
      throw new Error(`unexpected ${name}`);
    });
    const logs: string[] = [];

    const result = await seedTwentyAdmin({
      email: EMAIL,
      password: PASSWORD,
      workspaceDisplayName: "Instacertify",
      client,
      log: (message) => logs.push(message),
    });

    expect(result).toEqual({ status: "created", workspaceId: "workspace-1" });
    expect(requests.map((request) => operation(request.query))).toEqual([
      "CheckUserExists",
      "SignUp",
      "SignUpInNewWorkspace",
    ]);
    expect(logs.join("\n")).not.toContain(PASSWORD);
    expect(JSON.stringify(requests)).not.toContain("updatePassword");
  });

  it("does nothing when the admin already has a workspace", async () => {
    const { client, requests } = clientFrom(() => ({
      data: { checkUserExists: { exists: true, availableWorkspacesCount: 1 } },
    }));

    const result = await seedTwentyAdmin({
      email: EMAIL,
      password: PASSWORD,
      workspaceDisplayName: "Instacertify",
      client,
    });

    expect(result).toEqual({ status: "already-present", workspaceCount: 1 });
    expect(requests).toHaveLength(1);
    expect(JSON.stringify(requests[0]?.variables)).not.toContain(PASSWORD);
  });

  it("finishes workspace setup for an existing user without changing the password", async () => {
    const { client, requests } = clientFrom((input) => {
      const name = operation(input.query);
      if (name === "CheckUserExists") {
        return {
          data: {
            checkUserExists: { exists: true, availableWorkspacesCount: 0 },
          },
        };
      }
      if (name === "SignIn") {
        return {
          data: {
            signIn: {
              tokens: {
                accessOrWorkspaceAgnosticToken: { token: "access-token" },
              },
            },
          },
        };
      }
      return {
        data: { signUpInNewWorkspace: { workspace: { id: "workspace-2" } } },
      };
    });

    const result = await seedTwentyAdmin({
      email: EMAIL,
      password: PASSWORD,
      workspaceDisplayName: "Instacertify",
      client,
    });

    expect(result.status).toBe("workspace-created-for-existing-user");
    expect(requests.map((request) => operation(request.query))).toEqual([
      "CheckUserExists",
      "SignIn",
      "SignUpInNewWorkspace",
    ]);
    expect(
      requests.some((request) => request.query.includes("updatePassword")),
    ).toBe(false);
  });

  it("stops when the existing password does not match and does not send a password update", async () => {
    const { client, requests } = clientFrom((input) => {
      const name = operation(input.query);
      if (name === "CheckUserExists") {
        return {
          data: {
            checkUserExists: { exists: true, availableWorkspacesCount: 0 },
          },
        };
      }
      return {
        errors: [
          {
            message: "Wrong credentials",
            extensions: { code: "USER_NOT_FOUND" },
          },
        ],
      };
    });

    await expect(
      seedTwentyAdmin({
        email: EMAIL,
        password: PASSWORD,
        workspaceDisplayName: "Instacertify",
        client,
      }),
    ).rejects.toMatchObject({ code: "PASSWORD_UNCHANGED" });

    expect(requests.map((request) => operation(request.query))).toEqual([
      "CheckUserExists",
      "SignIn",
    ]);
  });

  it("strips the password if Twenty echoes it in an error", () => {
    expect(redactSecrets(`bad password ${PASSWORD}`, [PASSWORD])).toBe(
      "bad password [redacted]",
    );
  });

  it("waits until Twenty health returns ok", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    await waitForHttpOk("http://server:3000/healthz", {
      fetchImpl,
      attempts: 3,
      delayMs: 1,
      sleep: async () => undefined,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe("createFetchMetadataClient", () => {
  it("posts to the metadata API and does not throw the raw body on invalid JSON", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("not-json", { status: 502 }));
    const client = createFetchMetadataClient("http://server:3000/", fetchImpl);

    await expect(
      client.request({
        query: "query Ping { __typename }",
        variables: { password: PASSWORD },
      }),
    ).rejects.toMatchObject({ code: "BAD_RESPONSE" });

    const init = fetchImpl.mock.calls[0]?.[1];
    expect(init?.body).toContain(PASSWORD);
    await expect(
      client
        .request({ query: "query Ping { __typename }" })
        .catch((error: Error) => error.message),
    ).resolves.not.toContain(PASSWORD);
  });
});
