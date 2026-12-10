import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { connectMemory, connectPostgres } from "./db/client.js";
import { googleOAuth } from "./google/oauth.js";

const config = loadConfig();
const { db } = config.DATABASE_URL ? await connectPostgres(config.DATABASE_URL) : await connectMemory();
if (!config.DATABASE_URL) console.warn("DATABASE_URL not set: using an in-memory database (data is lost on restart).");
const app = await buildApp({ db, config, oauth: googleOAuth(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET) });
await app.listen({ port: config.PORT, host: "0.0.0.0" });
