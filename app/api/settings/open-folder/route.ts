import { NextRequest, NextResponse } from "next/server";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { documentsRoot, offreFolderPath } from "@/lib/db/documents";
import { getOffre } from "@/lib/db/offres";

export const runtime = "nodejs";

/** Explorateur de fichiers du système. */
function explorerCommand(): string {
  if (process.platform === "win32") return "explorer.exe";
  if (process.platform === "darwin") return "open";
  return "xdg-open";
}

/**
 * Lance l'explorateur sans attendre sa fermeture. Une commande absente
 * (`xdg-open` sur un Linux sans bureau) n'est signalée que par un évènement
 * « error » ASYNCHRONE, qu'un try/catch ne voit pas : sans écouteur, Node
 * arrêtait tout le serveur. On attend donc « spawn » (lancé) ou « error ».
 */
function openInExplorer(target: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(explorerCommand(), [target], { detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      // Une erreur tardive ne doit pas non plus arrêter le serveur.
      child.removeListener("error", reject);
      child.on("error", () => undefined);
      child.unref();
      resolve();
    });
  });
}

/**
 * Dossier à ouvrir. Sécurité : le client ne fournit jamais un chemin, au plus
 * l'identifiant d'une offre ; son dossier est recalculé ici, avec la même règle
 * que l'enregistrement des documents. Sans offre, ou si son dossier n'existe
 * pas (encore), on ouvre la racine des documents.
 */
async function folderToOpen(req: NextRequest): Promise<string> {
  const body = (await req.json().catch(() => null)) as { offreId?: unknown } | null;
  const id = body?.offreId;
  if (typeof id === "number" && Number.isInteger(id) && id > 0) {
    const offre = getOffre(id);
    if (offre) {
      const dir = offreFolderPath(offre.id, offre.company, offre.title);
      if (fs.existsSync(dir)) return dir;
    }
  }
  return documentsRoot();
}

/**
 * Ouvre dans l'explorateur de fichiers le dossier d'une offre (`{ offreId }`)
 * ou, sans corps, le dossier des documents. Utile seulement en local.
 */
export async function POST(req: NextRequest) {
  const target = await folderToOpen(req);

  if (!fs.existsSync(target)) {
    try {
      fs.mkdirSync(target, { recursive: true });
    } catch {
      return NextResponse.json({ error: "Dossier introuvable" }, { status: 404 });
    }
  }

  try {
    await openInExplorer(target);
    return NextResponse.json({ ok: true, opened: target });
  } catch {
    return NextResponse.json(
      { error: `Impossible d'ouvrir l'explorateur de fichiers sur ce système. Le dossier est : ${target}` },
      { status: 500 }
    );
  }
}
