import { config } from "dotenv";

// Side-effect module imported FIRST in CLI scripts (before ESM-hoisted db/auth imports)
config({ path: ".env.local" });
config();
