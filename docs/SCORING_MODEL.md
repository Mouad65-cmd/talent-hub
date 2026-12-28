# Modèle de Scoring — TalentHub (`v1.0-weighted-explainable`)

## Principes d'équité et de transparence (C6)
- **Aucune décision automatique d'exclusion** : les critères éliminatoires génèrent un indicateur (`eliminatoryFlagged = true`) accompagné de la raison, mais la candidature reste active jusqu'à validation explicite du recruteur (`/api/v1/applications/:id/validate-eliminatory`).
- **Exclusion stricte des attributs sensibles** : `gender`, `age`, `birthDate`, `nationality`, `ethnicity`, `religion`, `maritalStatus`, `disability` ne sont jamais utilisés dans le calcul.
- **Explicabilité et correction humaine (C4)** : chaque score fournit `criteriaBreakdown` (critère, poids, score 0–100, contribution pondérée, statut satisfait/manquant, raison lisible). Le recruteur peut surcharger le score avec justification tracée.

## Normalisation (C2)
Le moteur d'analyse de CV (`cvParser.ts`) normalise les compétences (`TS` → `typescript`, `React.js` → `react`, `k8s` → `kubernetes`, `Postgres` → `postgresql`, etc.) et les intitulés de poste via un référentiel de synonymes.

## Benchmark de pertinence (500 CV annotés)
Le script `backend/src/seed/benchmark500.ts` évalue 500 CV (dont 100 profils cibles annotés) :
- Temps d'exécution mesuré : **~23 ms** (objectif : < 10 minutes).
- Rappel dans le premier tiers du classement : **100 %** (objectif : >= 80 %).
