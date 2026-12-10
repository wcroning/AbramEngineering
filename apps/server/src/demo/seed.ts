import { connectPostgres } from "../db/client.js";
import { seedDemo } from "./sample.js";

if (process.env.NODE_ENV === "production") throw new Error("Demo data is never loaded in production");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { db, close } = await connectPostgres(url);
console.log(await seedDemo(db));
await close();
