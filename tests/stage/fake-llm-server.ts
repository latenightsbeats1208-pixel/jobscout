import http from "node:http";
import type { AddressInfo } from "node:net";
import { setSetting } from "@/lib/db";
import { providerBaseUrlSetting, providerModelsSetting } from "@/lib/ai/client";

/**
 * Faux serveur « compatible OpenAI » pour les tests de génération du fork :
 * aucune clé, aucun appel externe. Le fournisseur « Autre » de l'appli est
 * branché dessus (base temporaire du fichier de test).
 *
 * Les outils de relecture (`return_corrections`) et de traduction
 * (`return_translations`) répondent en écho ; les autres outils passent par
 * `answer(tool, user)`.
 */

export type SeenCall = { tool: string; model: unknown; system: string; user: string };

export type FakeLlmServer = {
  /** Appels reçus, dans l'ordre. */
  seen: SeenCall[];
  close: () => Promise<void>;
};

type Message = { role: string; content: string | Array<{ text?: string }> };

const echoItems = (userText: string, separator: RegExp) =>
  userText.split(separator).slice(1).map((p) => p.trim());

export async function startFakeLlmServer(answer: (tool: string, user: string) => unknown): Promise<FakeLlmServer> {
  const seen: SeenCall[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw) as { model?: unknown; tools?: Array<{ function: { name: string } }>; messages: Message[] };
      const tool = body.tools?.[0]?.function.name ?? "?";
      const text = (role: string) =>
        body.messages
          .filter((m) => m.role === role)
          .map((m) => (typeof m.content === "string" ? m.content : m.content.map((c) => c.text ?? "").join("\n")))
          .join("\n");
      const user = text("user");
      seen.push({ tool, model: body.model, system: text("system"), user });

      const args =
        tool === "return_corrections"
          ? { items: echoItems(user, /\n\n?\[\d+\] /), changes: [] }
          : tool === "return_translations"
            ? { items: echoItems(user, /\n\[\d+\] /) }
            : answer(tool, user);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: "tool_calls",
              message: { content: null, tool_calls: [{ type: "function", function: { name: tool, arguments: JSON.stringify(args) } }] },
            },
          ],
          usage: { prompt_tokens: 1, completion_tokens: 1 },
        })
      );
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;

  setSetting("llm:mode", "byok");
  setSetting("llm:provider", "custom");
  setSetting(providerBaseUrlSetting("custom"), `http://127.0.0.1:${port}/v1`);
  setSetting(providerModelsSetting("custom"), JSON.stringify({ writer: "modele-redaction", reviewer: "modele-relecture" }));

  return { seen, close: () => new Promise<void>((r) => server.close(() => r())) };
}
