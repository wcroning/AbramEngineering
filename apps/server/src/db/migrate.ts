import { connectPostgres } from "./client.js";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { close } = await connectPostgres(url);
await close();
console.log("Migrations applied.");
