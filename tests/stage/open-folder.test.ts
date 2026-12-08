import "./env-guard";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Faux `spawn` : aucun explorateur ne s'ouvre pendant les tests. Il simule un
 * lancement réussi (« spawn ») ou une commande absente (« error »), toujours de
 * façon asynchrone comme Node.
 */
const sim = vi.hoisted(() => ({ outcome: "spawn" as "spawn" | "error", last: null as null | { emit: (e: string, ...a: unknown[]) => boolean } }));
const spawn = vi.hoisted(() =>
  // Le corps ne s'exécute qu'à l'appel de `spawn`, une fois les imports chargés.
  vi.fn((_cmd: string, _args: string[]) => {
    const child = Object.assign(new EventEmitter(), { unref: () => undefined });
    sim.last = child;
    setImmediate(() =>
      sim.outcome === "spawn" ? child.emit("spawn") : child.emit("error", Object.assign(new Error("spawn xdg-open ENOENT"), { code: "ENOENT" }))
    );
    return child;
  })
);
vi.mock("node:child_process", () => ({ spawn }));

import { POST } from "@/app/api/settings/open-folder/route";
import { setSetting } from "@/lib/db";
import { documentsRoot, offreFolderPath } from "@/lib/db/documents";
import { getOffre, upsertOffreFromSource } from "@/lib/db/offres";
import { documentsDir } from "@/lib/paths";
import { offres } from "./fixtures-student";

/**
 * Route « Ouvrir le dossier » : le client ne donne au plus que l'identifiant
 * d'une offre ; le dossier ouvert est toujours calculé par le serveur (C21), et
 * une commande d'explorateur absente ne doit jamais arrêter le serveur (C22).
 */

const request = (body?: unknown) =>
  new Request("http://127.0.0.1:3000/api/settings/open-folder", {
    method: "POST",
    ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  }) as unknown as NextRequest;

const opened = () => (spawn.mock.calls.at(-1) as [string, string[]])[1][0];

function createOffer(): number {
  const o = offres.mobile;
  return upsertOffreFromSource("francetravail", {
    source_id: o.source_id,
    url: o.url,
    title: o.title,
    company: o.company,
    country: o.country,
    location: o.location,
    contract_type: o.contract_type,
    salary: null,
    description_html: "",
    description_text: o.description_text,
    description_status: "ok",
    posted_at: o.posted_at,
    is_vie: false,
    raw_payload: {},
  });
}

function offerFolder(id: number): string {
  const o = getOffre(id)!;
  return offreFolderPath(o.id, o.company, o.title);
}

beforeEach(() => {
  spawn.mockClear();
  sim.outcome = "spawn";
  setSetting("documents_folder", "");
});

describe("POST /api/settings/open-folder — dossier ouvert", () => {
  it("sans corps : la racine des documents, créée si elle n'existe pas", async () => {
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, opened: documentsDir() });
    expect(opened()).toBe(documentsDir());
    expect(fs.existsSync(documentsDir())).toBe(true);
  });

  it("la racine choisie dans les réglages", async () => {
    const custom = fs.mkdtempSync(path.join(os.tmpdir(), "jobscout-docs-"));
    setSetting("documents_folder", custom);
    await POST(request());
    expect(opened()).toBe(custom);
  });

  it("[C21] le dossier de l'offre quand il existe", async () => {
    const id = createOffer();
    fs.mkdirSync(offerFolder(id), { recursive: true });
    await POST(request({ offreId: id }));
    expect(opened()).toBe(offerFolder(id));
    expect(path.dirname(opened())).toBe(documentsRoot());
  });

  it("la racine si le dossier de l'offre n'existe pas encore, sans le créer", async () => {
    const id = createOffer();
    fs.rmSync(offerFolder(id), { recursive: true, force: true });
    await POST(request({ offreId: id }));
    expect(opened()).toBe(documentsRoot());
    expect(fs.existsSync(offerFolder(id))).toBe(false);
  });

  it.each([
    ["une offre inconnue", { offreId: 999_999 }],
    ["un identifiant texte", { offreId: "../../Windows" }],
    ["un identifiant négatif", { offreId: -1 }],
    ["un identifiant décimal", { offreId: 1.5 }],
    ["un booléen", { offreId: true }],
    ["un corps illisible", "pas du json"],
  ])("la racine pour %s", async (_label, body) => {
    await POST(request(body));
    expect(opened()).toBe(documentsRoot());
  });

  it("un chemin envoyé par le client est ignoré", async () => {
    const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), "jobscout-ailleurs-"));
    await POST(request({ path: elsewhere, folder: elsewhere }));
    expect(opened()).toBe(documentsRoot());
  });
});

describe("POST /api/settings/open-folder — explorateur absent (C22)", () => {
  it("répond 500 avec un message en français et le chemin du dossier, sans arrêter le serveur", async () => {
    sim.outcome = "error";
    const res = await POST(request());
    expect(res.status).toBe(500);
    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/Impossible d'ouvrir l'explorateur de fichiers/);
    expect(data.error).toContain(documentsRoot());
  });

  it("une erreur émise après le lancement est absorbée", async () => {
    await POST(request());
    expect(() => sim.last!.emit("error", new Error("erreur tardive"))).not.toThrow();
  });

  it("le module EventEmitter de Node lève bien sans écouteur (ce que la route évite)", () => {
    expect(() => new EventEmitter().emit("error", new Error("x"))).toThrow("x");
  });
});
