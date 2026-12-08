/**
 * À importer EN PREMIER dans un test du fork qui touche la base ou les documents :
 * `import "./env-guard";`. Les modules ES s'évaluent dans l'ordre des imports,
 * donc ces variables sont retirées avant que `lib/db` ne calcule son chemin.
 *
 * `tests/setup.ts` (amont) neutralise les clés d'API mais pas ces deux chemins :
 * s'ils étaient définis dans l'environnement du poste, un test écrirait dans la
 * vraie base (docs/PLAN-DE-TRAVAIL.md, C18).
 */
delete process.env.JOBSCOUT_DB_PATH;
delete process.env.JOBSCOUT_DOCS_PATH;

export {};
