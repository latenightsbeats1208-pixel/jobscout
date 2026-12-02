import "server-only";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { LlmConfig } from "./client";
import type { StructuredRequest, StructuredResult, SystemBlock } from "./llm";
import { coerceToSchema, extractJsonObject } from "./json-extract";
import { AiContentError } from "./errors";
import { PROVIDERS, type ProviderId } from "./providers";

/**
 * Fournisseurs « abonnement » : JobScout lance l'outil officiel en ligne de
 * commande déjà installé ET connecté par l'utilisateur (Claude Code pour un
 * abonnement Claude, Codex pour un abonnement ChatGPT). Aucune clé API :
 * JobScout ne lit ni ne stocke aucun identifiant, c'est l'outil qui s'authentifie.
 *
 * Chaque appel tourne dans un dossier temporaire vide, sans outil (lecture de
 * fichiers, shell…), sans serveur MCP ni réglages du poste, et sans session
 * enregistrée. Le prompt passe par l'entrée standard (pas de limite de taille
 * de ligne de commande, rien dans la liste des processus).
 */

export type CliRun = (
  bin: string,
  args: string[],
  input: string,
  opts: { cwd: string; timeoutMs: number }
) => Promise<{ code: number | null; stdout: string; stderr: string; error?: NodeJS.ErrnoException }>;

/** Commande de l'outil : surchargeable (chemin complet) par JOBSCOUT_CLAUDE_BIN / JOBSCOUT_CODEX_BIN. */
export function cliBin(provider: ProviderId): string {
  const env = provider === "codex" ? process.env.JOBSCOUT_CODEX_BIN : process.env.JOBSCOUT_CLAUDE_BIN;
  return env?.trim() || PROVIDERS[provider].baseURL;
}

export const runCli: CliRun = (bin, args, input, { cwd, timeoutMs }) =>
  new Promise((resolve) => {
    // shortcut: sous Windows, un outil installé par npm est un .cmd que spawn ne lance pas sans shell ;
    // l'installeur natif de Claude Code (claude.exe) fonctionne. Passer par un shell si des utilisateurs Windows le demandent.
    const child = spawn(bin, args, { cwd, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), timeoutMs);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr, error });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    child.stdin.on("error", () => {}); // outil terminé avant d'avoir tout lu : l'erreur vient par « close »
    child.stdin.end(input);
  });

const systemText = (system: string | SystemBlock[]): string =>
  typeof system === "string" ? system : system.map((b) => b.text).join("\n\n");

function jsonInstruction(req: StructuredRequest): string {
  return (
    `\n\n## Format de réponse obligatoire\n` +
    `Réponds UNIQUEMENT par un objet JSON valide, sans aucun texte autour et sans balises Markdown. ` +
    `Il correspond aux arguments de l'outil « ${req.tool.name} » (${req.tool.description}) et respecte ce schéma JSON :\n` +
    JSON.stringify(req.tool.input_schema)
  );
}

function failure(provider: ProviderId, r: Awaited<ReturnType<CliRun>>, detail = ""): AiContentError {
  const label = PROVIDERS[provider].label;
  const cmd = provider === "codex" ? "codex login" : "claude, puis /login";
  if (r.error?.code === "ENOENT") {
    return new AiContentError(
      `${label} est introuvable sur cet ordinateur — installez-le, connectez-vous avec votre abonnement (dans un terminal : ${cmd}), puis réessayez.`,
      400
    );
  }
  const text = `${detail} ${r.stderr}`.trim();
  if (/usage credits/i.test(text)) {
    return new AiContentError(`Ce modèle demande des crédits d'utilisation en plus de votre abonnement (${label}) — choisissez-en un autre dans Profil › Génération IA.`, 402);
  }
  if (/log ?in|logged|auth|unauthori[sz]ed|401/i.test(text)) {
    return new AiContentError(`${label} n'est pas connecté — dans un terminal, tapez ${cmd}, puis réessayez.`, 401);
  }
  if (/usage limit|rate limit|limit reached|quota|429/i.test(text)) {
    return new AiContentError(`Limite d'utilisation de votre abonnement atteinte (${label}) — réessayez plus tard.`, 429);
  }
  console.warn(`[llm] ${provider} : échec (code ${r.code}) ${text.slice(0, 300)}`);
  return new AiContentError(`${label} a échoué${r.code === null ? " (délai dépassé ?)" : ""} — ${text.slice(0, 200) || "aucun détail"}.`);
}

export async function callCli(
  req: StructuredRequest,
  cfg: LlmConfig,
  model: string,
  run: CliRun = runCli
): Promise<StructuredResult> {
  const preset = PROVIDERS[cfg.provider];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jobscout-ia-"));
  try {
    const system = systemText(req.system);
    let args: string[];
    let input: string;
    const lastMessage = path.join(dir, "reponse.txt");
    if (cfg.provider === "codex") {
      // Codex n'a pas de prompt système séparé ; schéma dans le prompt (--output-schema exige un schéma « strict »).
      input = `${system}${jsonInstruction(req)}\n\n---\n\n${req.user}`;
      args = ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "--color", "never", "--output-last-message", lastMessage];
      if (model && model !== "default") args.push("--model", model);
      args.push("-");
    } else {
      const systemFile = path.join(dir, "system.md");
      fs.writeFileSync(systemFile, system);
      input = req.user;
      args = [
        "-p",
        "--output-format", "json",
        "--system-prompt-file", systemFile,
        "--json-schema", JSON.stringify(req.tool.input_schema),
        "--tools", "",
        "--setting-sources", "",
        "--strict-mcp-config",
        "--no-session-persistence",
      ];
      if (model && model !== "default") args.push("--model", model);
    }

    const r = await run(cliBin(cfg.provider), args, input, { cwd: dir, timeoutMs: preset.timeoutMs });
    if (r.error || r.code !== 0) {
      // Claude Code écrit son erreur dans le JSON de sortie, même en échec.
      let detail = "";
      try {
        detail = String((JSON.parse(r.stdout) as { result?: unknown }).result ?? "");
      } catch {
        detail = r.stdout.slice(0, 300);
      }
      throw failure(cfg.provider, r, detail);
    }

    let raw: unknown = null;
    let truncated = false;
    if (cfg.provider === "codex") {
      const text = fs.existsSync(lastMessage) ? fs.readFileSync(lastMessage, "utf8") : r.stdout;
      raw = extractJsonObject(text);
    } else {
      let out: { is_error?: boolean; result?: unknown; structured_output?: unknown; stop_reason?: unknown };
      try {
        out = JSON.parse(r.stdout);
      } catch {
        throw failure(cfg.provider, r, r.stdout.slice(0, 300));
      }
      if (out.is_error) throw failure(cfg.provider, r, String(out.result ?? ""));
      raw = out.structured_output ?? (typeof out.result === "string" ? extractJsonObject(out.result) : null);
      truncated = out.stop_reason === "max_tokens";
    }
    const input_ = raw && typeof raw === "object" ? (coerceToSchema(raw, req.tool.input_schema) as Record<string, unknown>) : null;
    console.log(`[llm] ${cfg.provider}/${model || "défaut"} (abonnement)${input_ ? "" : " — réponse inexploitable"}`);
    return { input: input_, truncated, provider: cfg.provider, model };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** « Vérifier » : l'outil est-il installé et connecté ? (aucun appel au modèle, donc rien de décompté). */
export async function checkCli(cfg: LlmConfig, run: CliRun = runCli): Promise<string[]> {
  const args = cfg.provider === "codex" ? ["login", "status"] : ["auth", "status"];
  const r = await run(cliBin(cfg.provider), args, "", { cwd: os.tmpdir(), timeoutMs: 20_000 });
  if (r.error || r.code !== 0) throw failure(cfg.provider, r, `${r.stdout} not logged in`);
  if (cfg.provider !== "codex" && /"loggedIn"\s*:\s*false/.test(r.stdout)) throw failure(cfg.provider, r, "not logged in");
  return [...(PROVIDERS[cfg.provider].cliModels ?? [])];
}
