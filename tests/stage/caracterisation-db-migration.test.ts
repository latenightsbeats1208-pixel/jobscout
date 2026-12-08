// La base de ce fichier doit être celle, temporaire, créée par tests/setup.ts.
import "./env-guard";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { dbPath } from "@/lib/paths";
import { getDb } from "@/lib/db";
import { getProfile } from "@/lib/db/queries";
import { listCandidatures } from "@/lib/db/candidatures";

/**
 * Une base créée par la 3.4.18 (schéma figé dans `schema-3.4.18.sql`) doit
 * s'ouvrir avec le code courant sans perdre une donnée. Au lot 1, ce test
 * devient le critère « une base existante se met à jour sans perte ».
 *
 * Un seul scénario par fichier : `getDb()` garde sa connexion pour tout le processus.
 */

const FROZEN_SCHEMA = fs.readFileSync(path.join(__dirname, "schema-3.4.18.sql"), "utf-8");

function createLegacyDb(file: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(FROZEN_SCHEMA);
  db.prepare(
    `INSERT INTO profile (full_name, email, location, sectors, target_countries, sources_enabled, preferred_contracts)
     VALUES ('Inès Garnier', 'ines.garnier@example.org', 'Toulouse', '["data"]', '["France"]', '["francetravail"]', '["stage"]')`
  ).run();
  db.prepare(
    `INSERT INTO experiences (profile_id, title, company, start_date, end_date, bullet_points, skills_used, position_index)
     VALUES (1, 'Stagiaire développeuse web', 'Logistique Garonne', '2026-04', '2026-06', '["Module de suivi des colis"]', '["PHP"]', 0)`
  ).run();
  db.prepare(
    `INSERT INTO educations (profile_id, school, degree, field, start_date, end_date, position_index)
     VALUES (1, 'Institut universitaire Exemple', 'BUT', 'Informatique', '2024', '2027', 0)`
  ).run();
  db.prepare(`INSERT INTO skills (profile_id, name, category, evidence_experience_ids) VALUES (1, 'PHP', 'technical', '[0]')`).run();
  db.prepare(`INSERT INTO languages (profile_id, name, level) VALUES (1, 'Anglais', 'B2')`).run();
  db.prepare(
    `INSERT INTO candidatures (offre_id, status, notes, contact, deadline, ext_company, ext_title)
     VALUES (NULL, 'entretien', 'Relancer après le forum', 'M. Exemple', '2027-01-15', 'Studio Exemple', 'Stage Unity')`
  ).run();
  db.prepare(`INSERT INTO settings (key, value) VALUES ('has_completed_onboarding', 'true')`).run();
  db.close();
}

describe("ouverture d'une base 3.4.18", () => {
  it("la base de test est bien temporaire", () => {
    expect(path.resolve(dbPath()).startsWith(path.resolve(os.tmpdir()))).toBe(true);
  });

  it("profil, candidatures et réglages sont relus sans perte", () => {
    createLegacyDb(dbPath());

    const profile = getProfile();
    expect(profile).not.toBeNull();
    expect(profile!.full_name).toBe("Inès Garnier");
    expect(profile!.preferred_contracts).toEqual(["stage"]);
    expect(profile!.experiences).toHaveLength(1);
    expect(profile!.experiences[0].bullet_points).toEqual(["Module de suivi des colis"]);
    expect(profile!.experiences[0].skills_used).toEqual(["PHP"]);
    expect(profile!.educations[0].school).toBe("Institut universitaire Exemple");
    expect(profile!.skills[0].evidence_experience_ids).toEqual([0]);
    expect(profile!.languages[0]).toMatchObject({ name: "Anglais", level: "B2" });

    const [c] = listCandidatures();
    expect(c).toMatchObject({ status: "entretien", notes: "Relancer après le forum", contact: "M. Exemple", ext_company: "Studio Exemple" });

    const setting = getDb().prepare("SELECT value FROM settings WHERE key = 'has_completed_onboarding'").get() as { value: string };
    expect(setting.value).toBe("true");
  });
});
