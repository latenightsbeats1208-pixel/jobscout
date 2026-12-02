import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { callStructured, listModels, type StructuredRequest } from "@/lib/ai/llm";
import { cliBin, type CliRun } from "@/lib/ai/cli";
import { AiContentError } from "@/lib/ai/errors";
import { cfgFor } from "./fixtures";

const REQ: StructuredRequest = {
  role: "writer",
  system: [{ text: "Tu es un assistant.", cache: true }, { text: "Profil : …" }],
  user: "Fais la chose.",
  tool: {
    name: "build_thing",
    description: "Construit la chose.",
    input_schema: { type: "object", properties: { title: { type: "string" } }, required: ["title"] },
  },
  maxTokens: 1000,
};

type Seen = { bin: string; args: string[]; input: string; system?: string };

/** Faux outil : mémorise l'appel et répond ce qu'on lui dit (callback : écrit des fichiers comme Codex). */
function fakeRun(reply: (args: string[]) => Partial<Awaited<ReturnType<CliRun>>>) {
  const seen: Seen[] = [];
  const run: CliRun = async (bin, args, input) => {
    const i = args.indexOf("--system-prompt-file");
    seen.push({ bin, args, input, system: i >= 0 ? fs.readFileSync(args[i + 1], "utf8") : undefined });
    return { code: 0, stdout: "", stderr: "", ...reply(args) };
  };
  return { run, seen };
}

describe("abonnement Claude (Claude Code)", () => {
  it("lance claude -p sans outil ni réglages du poste et lit structured_output", async () => {
    const { run, seen } = fakeRun(() => ({
      stdout: JSON.stringify({ is_error: false, result: "", structured_output: { title: "OK" }, stop_reason: "end_turn" }),
    }));
    const r = await callStructured(REQ, cfgFor("claude-code"), { run });
    expect(r.input).toEqual({ title: "OK" });
    expect(r.truncated).toBe(false);
    const s = seen[0];
    expect(path.basename(s.bin)).toBe("claude");
    expect(s.input).toBe("Fais la chose.");
    expect(s.system).toContain("Profil : …");
    expect(s.args).toEqual(expect.arrayContaining(["-p", "--tools", "", "--setting-sources", "--strict-mcp-config", "--no-session-persistence"]));
    expect(s.args[s.args.indexOf("--model") + 1]).toBe("opus");
    expect(JSON.parse(s.args[s.args.indexOf("--json-schema") + 1])).toEqual(REQ.tool.input_schema);
  });

  it("repli : JSON dans le texte quand structured_output manque", async () => {
    const { run } = fakeRun(() => ({ stdout: JSON.stringify({ is_error: false, result: 'Voici : {"title":"T"}' }) }));
    expect((await callStructured(REQ, cfgFor("claude-code"), { run })).input).toEqual({ title: "T" });
  });

  it("outil absent → message d'installation ; non connecté → message de connexion", async () => {
    const absent: CliRun = async () => ({ code: null, stdout: "", stderr: "", error: Object.assign(new Error("x"), { code: "ENOENT" }) });
    await expect(callStructured(REQ, cfgFor("claude-code"), { run: absent })).rejects.toThrow(/introuvable/);
    const { run } = fakeRun(() => ({ code: 1, stdout: JSON.stringify({ is_error: true, result: "Not logged in · Please run /login" }) }));
    await expect(callStructured(REQ, cfgFor("claude-code"), { run })).rejects.toThrow(/n'est pas connecté/);
    await expect(callStructured(REQ, cfgFor("claude-code"), { run })).rejects.toBeInstanceOf(AiContentError);
    const fable = fakeRun(() => ({ code: 1, stdout: JSON.stringify({ is_error: true, result: "Fable 5.2 requires usage credits. Switch to another model" }) }));
    await expect(callStructured(REQ, cfgFor("claude-code"), { run: fable.run })).rejects.toThrow(/crédits d'utilisation/);
  });

  it("Vérifier : auth status, sans appel au modèle", async () => {
    const { run, seen } = fakeRun(() => ({ stdout: '{"loggedIn": true}' }));
    expect(await listModels(cfgFor("claude-code"), { run })).toContain("sonnet");
    expect(seen[0].args).toEqual(["auth", "status"]);
    const off = fakeRun(() => ({ stdout: '{"loggedIn": false}' }));
    await expect(listModels(cfgFor("claude-code"), { run: off.run })).rejects.toThrow(/n'est pas connecté/);
  });
});

describe("abonnement ChatGPT (Codex)", () => {
  it("codex exec en lecture seule, schéma dans le prompt, réponse lue dans --output-last-message", async () => {
    const { run, seen } = fakeRun((args) => {
      fs.writeFileSync(args[args.indexOf("--output-last-message") + 1], '```json\n{"title":"C"}\n```');
      return {};
    });
    const r = await callStructured(REQ, cfgFor("codex"), { run });
    expect(r.input).toEqual({ title: "C" });
    const s = seen[0];
    expect(path.basename(s.bin)).toBe("codex");
    expect(s.args.slice(0, 4)).toEqual(["exec", "--skip-git-repo-check", "--sandbox", "read-only"]);
    expect(s.args).not.toContain("--model"); // « default » : modèle par défaut de Codex
    expect(s.args.at(-1)).toBe("-");
    expect(s.input).toContain("Profil : …");
    expect(s.input).toContain('"required":["title"]');
    expect(s.input.endsWith("Fais la chose.")).toBe(true);
  });
});

describe("emplacement de l'outil", () => {
  it("trouve Claude Code hors du PATH (application lancée avec un PATH minimal), sinon le nom seul", () => {
    const local = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
    expect(cliBin("claude-code", (p) => p === local)).toBe(local);
    expect(cliBin("claude-code", () => false)).toBe("claude");
    if (process.platform !== "win32") expect(cliBin("codex", (p) => p === "/opt/homebrew/bin/codex")).toBe("/opt/homebrew/bin/codex");
  });

  it("JOBSCOUT_CLAUDE_BIN l'emporte", () => {
    process.env.JOBSCOUT_CLAUDE_BIN = "/chemin/perso/claude";
    try {
      expect(cliBin("claude-code", () => true)).toBe("/chemin/perso/claude");
    } finally {
      delete process.env.JOBSCOUT_CLAUDE_BIN;
    }
  });
});
