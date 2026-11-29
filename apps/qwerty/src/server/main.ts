// Starts the server: the built page and the API over the kept posts.

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import { api } from "./api.ts";
import { PORT } from "./config.ts";
import { Posts } from "./posts.ts";

// The working directory is the service's state directory on twelve.
const posts = new Posts(new Database("qwerty.sqlite", { create: true, strict: true }));

serve({ name, port: PORT, routes: () => api(posts) });
