export class SeedAdminError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "SeedAdminError";
  }
}

export type SeedResult =
  | { status: "created"; workspaceId: string }
  | { status: "already-present"; workspaceCount: number }
  | { status: "workspace-created-for-existing-user"; workspaceId: string };

export type GraphqlError = {
  message?: string;
  extensions?: { code?: string; subCode?: string };
};

export type GraphqlResponse = {
  data?: Record<string, unknown> | null;
  errors?: GraphqlError[];
};

export type MetadataRequest = {
  query: string;
  variables?: Record<string, unknown>;
  token?: string;
};

export type MetadataClient = {
  request(input: MetadataRequest): Promise<GraphqlResponse>;
};

const PLACEHOLDER_PASSWORDS = new Set([
  "change-me",
  "replace_with_a_long_random_password",
]);

const CHECK_USER = `
  query CheckUserExists($email: String!) {
    checkUserExists(email: $email) {
      exists
      availableWorkspacesCount
      isEmailVerified
    }
  }
`;

const SIGN_UP = `
  mutation SignUp($email: String!, $password: String!) {
    signUp(email: $email, password: $password) {
      tokens {
        accessOrWorkspaceAgnosticToken {
          token
          expiresAt
        }
      }
    }
  }
`;

const SIGN_IN = `
  mutation SignIn($email: String!, $password: String!) {
    signIn(email: $email, password: $password) {
      tokens {
        accessOrWorkspaceAgnosticToken {
          token
          expiresAt
        }
      }
    }
  }
`;

const CREATE_WORKSPACE = `
  mutation SignUpInNewWorkspace($input: SignUpInNewWorkspaceInput) {
    signUpInNewWorkspace(input: $input) {
      loginToken {
        token
        expiresAt
      }
      workspace {
        id
      }
    }
  }
`;

export type SeedConfig = {
  email: string;
  password: string;
  twentyServerUrl: string;
  workspaceDisplayName: string;
};

function blankToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function readSeedConfig(
  source: NodeJS.ProcessEnv = process.env,
): SeedConfig {
  const email = blankToUndefined(source.SEED_ADMIN_EMAIL);
  const password = source.SEED_ADMIN_PASSWORD;
  const twentyServerUrl = blankToUndefined(source.TWENTY_SERVER_URL);
  if (!email || !password || !twentyServerUrl) {
    throw new SeedAdminError(
      "SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and TWENTY_SERVER_URL are required.",
      "MISSING_ENV",
    );
  }
  assertSeedCredentials(email, password);
  return {
    email,
    password,
    twentyServerUrl: twentyServerUrl.replace(/\/$/, ""),
    workspaceDisplayName:
      blankToUndefined(source.SEED_WORKSPACE_NAME) ?? "Instacertify",
  };
}

export function assertSeedCredentials(email: string, password: string): void {
  if (!email.includes("@")) {
    throw new SeedAdminError(
      "SEED_ADMIN_EMAIL must be an email address.",
      "MISSING_EMAIL",
    );
  }
  if (!password) {
    throw new SeedAdminError(
      "SEED_ADMIN_PASSWORD is missing. Set it in .env. The script will not invent one.",
      "MISSING_PASSWORD",
    );
  }
  if (PLACEHOLDER_PASSWORDS.has(password)) {
    throw new SeedAdminError(
      "SEED_ADMIN_PASSWORD is still the example placeholder. Set a real password in .env.",
      "PLACEHOLDER_PASSWORD",
    );
  }
}

function errorCodes(errors: GraphqlError[] | undefined): string[] {
  if (!errors) {
    return [];
  }
  const codes: string[] = [];
  for (const error of errors) {
    if (error.extensions?.code) {
      codes.push(error.extensions.code);
    }
    if (error.extensions?.subCode) {
      codes.push(error.extensions.subCode);
    }
    if (error.message) {
      codes.push(error.message);
    }
  }
  return codes;
}

function matches(errors: GraphqlError[] | undefined, needle: string): boolean {
  return errorCodes(errors).some((code) => code.includes(needle));
}

export function redactSecrets(text: string, secrets: string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret) {
      output = output.split(secret).join("[redacted]");
    }
  }
  return output;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

function readToken(payload: unknown): string | undefined {
  const tokens = asRecord(asRecord(payload)?.tokens);
  const access = asRecord(tokens?.accessOrWorkspaceAgnosticToken);
  return typeof access?.token === "string" ? access.token : undefined;
}

function readWorkspaceId(payload: unknown): string | undefined {
  const workspace = asRecord(asRecord(payload)?.workspace);
  return typeof workspace?.id === "string" ? workspace.id : undefined;
}

function failureMessage(
  errors: GraphqlError[] | undefined,
  fallback: string,
): string {
  if (!errors || errors.length === 0) {
    return fallback;
  }
  return errors.map((error) => error.message ?? fallback).join("; ");
}

async function createWorkspace(
  client: MetadataClient,
  token: string,
  displayName: string,
  password: string,
): Promise<string> {
  const response = await client.request({
    query: CREATE_WORKSPACE,
    token,
    variables: { input: { displayName } },
  });

  if (
    matches(response.errors, "SIGNUP_DISABLED") ||
    matches(response.errors, "FORBIDDEN")
  ) {
    throw new SeedAdminError(
      "The admin user is already set up. Password was not changed.",
      "ALREADY_PRESENT",
    );
  }

  if (response.errors?.length) {
    throw new SeedAdminError(
      redactSecrets(
        failureMessage(response.errors, "Workspace creation failed"),
        [password],
      ),
      "WORKSPACE_FAILED",
    );
  }

  const id = readWorkspaceId(response.data?.signUpInNewWorkspace);
  if (!id) {
    throw new SeedAdminError(
      "Twenty did not return a workspace id.",
      "WORKSPACE_FAILED",
    );
  }
  return id;
}

async function signInForWorkspace(
  client: MetadataClient,
  email: string,
  password: string,
  workspaceDisplayName: string,
  log: (message: string) => void,
): Promise<SeedResult> {
  log(
    `Admin ${email} exists but has no workspace. Signing in to finish setup. Password will not be changed.`,
  );
  const signedIn = await client.request({
    query: SIGN_IN,
    variables: { email, password },
  });
  const token = readToken(signedIn.data?.signIn);
  if (!token) {
    throw new SeedAdminError(
      "The admin email already exists, and the password in .env did not sign in. The password was not changed. If you changed it in Twenty, keep using that password.",
      "PASSWORD_UNCHANGED",
    );
  }

  try {
    const workspaceId = await createWorkspace(
      client,
      token,
      workspaceDisplayName,
      password,
    );
    log("Workspace created for the existing admin. Password was not changed.");
    return { status: "workspace-created-for-existing-user", workspaceId };
  } catch (error) {
    if (error instanceof SeedAdminError && error.code === "ALREADY_PRESENT") {
      log(`Admin ${email} already has a workspace. Password was not changed.`);
      return { status: "already-present", workspaceCount: 1 };
    }
    throw error;
  }
}

export async function seedTwentyAdmin(options: {
  email: string;
  password: string;
  workspaceDisplayName: string;
  client: MetadataClient;
  log?: (message: string) => void;
}): Promise<SeedResult> {
  const log = options.log ?? (() => undefined);
  assertSeedCredentials(options.email, options.password);

  const existing = await options.client.request({
    query: CHECK_USER,
    variables: { email: options.email },
  });
  if (existing.errors?.length && !existing.data?.checkUserExists) {
    throw new SeedAdminError(
      redactSecrets(failureMessage(existing.errors, "checkUserExists failed"), [
        options.password,
      ]),
      "CHECK_FAILED",
    );
  }

  const check = asRecord(existing.data?.checkUserExists);
  const exists = check?.exists === true;
  const workspaceCount =
    typeof check?.availableWorkspacesCount === "number"
      ? check.availableWorkspacesCount
      : 0;

  if (exists && workspaceCount > 0) {
    log(
      `Admin ${options.email} already exists with ${workspaceCount} workspace(s). Password was not changed.`,
    );
    return { status: "already-present", workspaceCount };
  }

  if (exists) {
    return signInForWorkspace(
      options.client,
      options.email,
      options.password,
      options.workspaceDisplayName,
      log,
    );
  }

  const signedUp = await options.client.request({
    query: SIGN_UP,
    variables: { email: options.email, password: options.password },
  });

  if (matches(signedUp.errors, "USER_ALREADY_EXISTS")) {
    return signInForWorkspace(
      options.client,
      options.email,
      options.password,
      options.workspaceDisplayName,
      log,
    );
  }

  const token = readToken(signedUp.data?.signUp);
  if (!token) {
    throw new SeedAdminError(
      redactSecrets(failureMessage(signedUp.errors, "signUp failed"), [
        options.password,
      ]),
      "SIGN_UP_FAILED",
    );
  }

  const workspaceId = await createWorkspace(
    options.client,
    token,
    options.workspaceDisplayName,
    options.password,
  );
  log(
    `Created admin ${options.email} and workspace ${workspaceId}. Twenty's worker still has to finish activating the workspace before login works.`,
  );
  return { status: "created", workspaceId };
}

export function createFetchMetadataClient(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
): MetadataClient {
  const endpoint = `${baseUrl.replace(/\/$/, "")}/metadata`;
  return {
    async request({ query, variables, token }) {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (token) {
        headers.authorization = `Bearer ${token}`;
      }
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
      });
      const text = await response.text();
      try {
        return JSON.parse(text) as GraphqlResponse;
      } catch {
        throw new SeedAdminError(
          `Twenty metadata API returned a non-JSON response (${response.status}).`,
          "BAD_RESPONSE",
        );
      }
    },
  };
}

export async function waitForHttpOk(
  url: string,
  options: {
    fetchImpl?: typeof fetch;
    attempts?: number;
    delayMs?: number;
    sleep?: (ms: number) => Promise<void>;
  } = {},
): Promise<void> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const attempts = options.attempts ?? 60;
  const delayMs = options.delayMs ?? 5000;
  const sleep =
    options.sleep ??
    ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError = "no response";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchImpl(url);
      if (response.ok) {
        return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "request failed";
    }
    if (attempt < attempts) {
      await sleep(delayMs);
    }
  }

  throw new SeedAdminError(
    `Twenty was not ready at ${url} after ${attempts} attempts (${lastError}).`,
    "TWENTY_NOT_READY",
  );
}
