import { defineConfig } from "vitest/config";
import base from "./vitest.config.mts";

// Rendu de référence du fork (tests/stage/render-reference.render.ts) : écrit des
// PDF et DOCX dans data/stage-renders/. Jamais lancé par `npm test`.
// Même configuration que les tests (alias, JSX, setup sans clé) ; seuls les
// fichiers lancés et le délai changent.
export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["tests/stage/**/*.render.ts"],
    testTimeout: 60_000,
  },
});
