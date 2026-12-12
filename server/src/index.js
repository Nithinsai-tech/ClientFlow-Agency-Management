import { createApp } from "./app.js";
import { connectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { redact } from "./utils/redact.js";

const app = createApp();

try {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`ClientFlow API listening on port ${env.port}`);
  });
} catch (error) {
  console.error(redact(error.stack || error.message));
  process.exit(1);
}
