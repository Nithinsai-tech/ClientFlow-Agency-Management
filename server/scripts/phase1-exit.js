process.env.NODE_ENV = "test";

const { createHash, randomBytes } = await import("node:crypto");
const mongoose = (await import("mongoose")).default;
const { createApp } = await import("../src/app.js");
const { connectDb } = await import("../src/config/db.js");
const { User } = await import("../src/models/User.js");
const { redact } = await import("../src/utils/redact.js");

const results = [];

function check(name, condition) {
  results.push({ name, passed: Boolean(condition) });
  console.log(`${condition ? "PASS" : "FAIL"} ${name}`);
}

async function request(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: "[unparsed]" };
    }
  }
  return { status: response.status, payload };
}

async function main() {
  await connectDb();
  const app = createApp();
  const server = app.listen(0);
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const email = `phase1-${randomBytes(6).toString("hex")}@clientflow.test`;
  const password = `Phase1-${randomBytes(4).toString("hex")}!`;
  let userId;

  try {
    const health = await request(baseUrl, "/api/health");
    check("health reports MongoDB connected", health.status === 200 && health.payload?.ok === true && health.payload?.mongo === "connected");

    const registered = await request(baseUrl, "/api/auth/register", {
      method: "POST",
      body: { name: "Phase One", email, password, agencyName: "Northwind" },
    });
    userId = registered.payload?.user?.id;
    const mcpToken = registered.payload?.mcpToken;
    check("registration returns 201", registered.status === 201 && Boolean(userId));
    check("registration returns an MCP token once", typeof mcpToken === "string" && mcpToken.startsWith("cf_live_"));
    check("registration response omits password hash", !JSON.stringify(registered.payload).includes("passwordHash"));

    const stored = await User.findById(userId).select("+passwordHash +mcpTokenHash");
    const passwordIsHash = typeof stored?.passwordHash === "string" && stored.passwordHash.startsWith("$2") && stored.passwordHash !== password;
    const expectedHash = createHash("sha256").update(mcpToken).digest("hex");
    const documentText = JSON.stringify(stored.toObject());
    check("password is stored as a bcrypt hash", passwordIsHash);
    check("database stores the SHA-256 MCP token hash", stored.mcpTokenHash === expectedHash);
    check("database does not store the plaintext MCP token", !documentText.includes(mcpToken));
    check("database stores the MCP token prefix", stored.mcpTokenPrefix === mcpToken.slice(0, 16));

    const loggedIn = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    const accessToken = loggedIn.payload?.token;
    check("login returns a JWT", loggedIn.status === 200 && typeof accessToken === "string" && accessToken.split(".").length === 3);
    check("login does not return the MCP token", loggedIn.payload?.mcpToken === undefined);

    const me = await request(baseUrl, "/api/auth/me", { token: accessToken });
    check("JWT authentication allows /api/auth/me", me.status === 200 && me.payload?.user?.email === email);

    const invalid = await request(baseUrl, "/api/auth/me", { token: "not-a-valid-jwt" });
    check("invalid JWT is rejected", invalid.status === 401);

    const missing = await request(baseUrl, "/api/auth/me");
    check("missing JWT is rejected", missing.status === 401);

    const rotated = await request(baseUrl, "/api/auth/mcp-token", {
      method: "POST",
      token: accessToken,
    });
    const nextToken = rotated.payload?.mcpToken;
    const afterRotation = await User.findById(userId).select("+mcpTokenHash");
    const nextHash = createHash("sha256").update(nextToken || "").digest("hex");
    check("MCP token rotation returns a new token", rotated.status === 200 && nextToken && nextToken !== mcpToken);
    check("rotated token replaces the stored hash", afterRotation.mcpTokenHash === nextHash && afterRotation.mcpTokenHash !== expectedHash);
    check("rotated plaintext is not stored", !JSON.stringify(afterRotation.toObject()).includes(nextToken));

    const duplicate = await request(baseUrl, "/api/auth/register", {
      method: "POST",
      body: { name: "Phase One", email, password },
    });
    check("duplicate email registration is rejected", duplicate.status === 409);
  } finally {
    if (userId) {
      await User.deleteOne({ _id: userId });
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await mongoose.disconnect();
  }

  const failed = results.filter((result) => !result.passed);
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(redact(error.stack || error.message));
  mongoose.disconnect().finally(() => {
    process.exit(1);
  });
});
