/**
 * SHEvolution / Biruh-Enat API entry (local / Render).
 * Feature routers mount under /api. Demo static UI lives in apps/api/public.
 */
import {
  config,
  googleOAuthConfigured,
  supabaseConfigured,
} from "./config.js";
import { createApp } from "./app.js";
import { moderationProviderStatus } from "./services/moderation/index.js";

const app = createApp();

app.listen(config.port, "0.0.0.0", () => {
  console.log(`SHEvolution API on http://0.0.0.0:${config.port}`);
  console.log(
    `Gemini model=${config.gemini.model} key=${config.gemini.apiKey ? "set" : "missing"} demo=${config.demoMode}`,
  );
  const mod = moderationProviderStatus();
  console.log(
    `Moderation active=${mod.active} openai=${mod.openai.ready} gemini=${mod.gemini.ready}`,
  );
  console.log(
    `Gmail OAuth configured=${googleOAuthConfigured()} (demo connect always available)`,
  );
  console.log(
    `Supabase configured=${supabaseConfigured()} (Exposure storage=memory until Melekte wires DB)`,
  );
});
