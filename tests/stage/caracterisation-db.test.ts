import "./env-guard";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dbPath } from "@/lib/paths";
import { getProfile, saveProfile } from "@/lib/db/queries";
import { upsertOffreFromSource } from "@/lib/db/offres";
import {
  STATUS,
  candidaturesCounts,
  createCandidature,
  listCandidatures,
  updateCandidature,
} from "@/lib/db/candidatures";
import type { ProfileFull } from "@/lib/cv/types";
import { offres, studentProfile } from "./fixtures-student";

/**
 * Caractérisation (lot 0) de la persistance du profil et des candidatures.
 * Les cas « [Cx] » / « [Wxx] » figent un comportement que les lots 1 et 8 modifieront.
 */

const { id: _id, ...studentInput } = studentProfile;

describe("profil", () => {
  it("la base de test est bien temporaire", () => {
    expect(path.resolve(dbPath()).startsWith(path.resolve(os.tmpdir()))).toBe(true);
  });

  it("aller-retour enregistrer / relire sans perte", () => {
    saveProfile(studentInput);
    const p = getProfile()!;
    expect(p.full_name).toBe("Inès Garnier");
    expect(p.preferred_contracts).toEqual(["stage"]);
    expect(p.experiences.map((e) => e.company)).toEqual(["Logistique Garonne", "Crêperie La Bolée"]);
    expect(p.experiences[0].bullet_points).toEqual(studentProfile.experiences[0].bullet_points);
    expect(p.experiences[0].skills_used).toEqual(studentProfile.experiences[0].skills_used);
    expect(p.educations.map((e) => e.school)).toEqual(["Institut universitaire Exemple", "Lycée Exemple"]);
    expect(p.skills.map((s) => s.name)).toEqual(studentProfile.skills.map((s) => s.name));
    expect(p.skills.find((s) => s.name === "PHP")!.evidence_experience_ids).toEqual([0]);
    expect(p.languages.map((l) => l.name)).toEqual(["Français", "Anglais"]);
  });

  it("[C9] enregistrer REMPLACE tout le profil : ce qui n'est pas renvoyé disparaît", () => {
    saveProfile(studentInput);
    saveProfile({ ...studentInput, experiences: [studentProfile.experiences[0]], languages: [] } as Omit<ProfileFull, "id">);
    const p = getProfile()!;
    expect(p.experiences).toHaveLength(1);
    expect(p.languages).toEqual([]);
  });

  it("[W05] contrats recherchés par défaut : CDI et CDD", () => {
    saveProfile({ ...studentInput, preferred_contracts: undefined } as unknown as Omit<ProfileFull, "id">);
    expect(getProfile()!.preferred_contracts).toEqual(["cdi", "cdd"]);
  });

  it("[W02][W03] la formation n'a pas de puces et le profil n'a ni projets ni certifications", () => {
    saveProfile(studentInput);
    const p = getProfile()! as unknown as Record<string, unknown>;
    expect(p.projects).toBeUndefined();
    expect(p.certifications).toBeUndefined();
    expect((p.educations as Record<string, unknown>[])[0].bullet_points).toBeUndefined();
  });
});

describe("candidatures", () => {
  it("[W40] statuts actuels", () => {
    expect([...STATUS]).toEqual(["envoyee", "en_cours", "entretien", "refusee", "acceptee"]);
  });

  it("une seule candidature par offre : la seconde création met à jour les documents", () => {
    const o = offres.web;
    const offreId = upsertOffreFromSource("francetravail", {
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
    const first = createCandidature({ offre_id: offreId });
    const second = createCandidature({ offre_id: offreId, status: "entretien" });
    expect(second).toBe(first);
    const row = listCandidatures().find((c) => c.id === first)!;
    // La seconde création ne change pas le statut.
    expect(row.status).toBe("envoyee");
    expect(row.offre_title).toBe(o.title);
  });

  it("seules les colonnes autorisées sont modifiables", () => {
    const id = createCandidature({ offre_id: null, ext_company: "Studio Exemple", ext_title: "Stage Unity", applied_at: "2026-12-01 10:00:00" });
    updateCandidature(id, { status: "entretien", applied_at: "2000-01-01", ext_company: "Pirate" } as never);
    const row = listCandidatures().find((c) => c.id === id)!;
    expect(row.status).toBe("entretien");
    expect(row.applied_at).toBe("2026-12-01 10:00:00");
    expect(row.ext_company).toBe("Studio Exemple");
  });

  it("[W41] pas de date de relance : seules les échéances à venir sont comptées", () => {
    const before = candidaturesCounts().upcoming;
    createCandidature({ offre_id: null, ext_title: "Ancienne", applied_at: "2026-11-01 10:00:00", deadline: "2026-01-01" });
    createCandidature({ offre_id: null, ext_title: "Future", deadline: "2099-01-01" });
    expect(candidaturesCounts().upcoming).toBe(before + 1);
  });
});
