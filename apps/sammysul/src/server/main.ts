// Serves the built site, and the projects in release order.

import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import { api } from "./api.ts";

serve({ name, routes: () => api((url) => fetch(url)) });
