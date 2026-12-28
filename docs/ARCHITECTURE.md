# Architecture Technique — TalentHub

## Vue d'ensemble
TalentHub est une plateforme SaaS multi-locataires (entreprises et cabinets de recrutement) découpée en :
- **Frontend Next.js 14 (App Router, React 18, TypeScript)** : Tailwind CSS, Radix UI, TanStack Query, Zustand, icônes Lucide, polices **IBM Plex Sans** & **IBM Plex Sans Arabic** (RTL), site carrière rendu côté serveur (SSR) avec données structurées Schema.org `JobPosting`.
- **Back-end Laravel 13 / PHP 8.4 (`/api/v1`)** : API REST avec middleware JWT + RBAC (`JwtAuthMiddleware`, `RoleMiddleware`), contrôleurs Eloquent et validation stricte.
- **Base relationnelle** : PostgreSQL 15 via Eloquent ORM et migrations Laravel.
- **Cache & planification** : Redis 7 + service `talenthub-scheduler` (`php artisan schedule:work`) exécutant la purge RGPD quotidienne (`gdpr:purge`).
- **E-mails transactionnels** : Envoi SMTP via Laravel Mail (`MessagingService`) vers Mailpit en développement (port `1025`, UI `8025`).
- **Stockage objets compatible S3** : SeaweedFS S3 (port `9000`) via `league/flysystem-aws-s3-v3` (`S3StorageService`) avec URLs présignées temporaires (`300s`) et repli local sécurisé.
- **Moteur de recherche dédié** : Meilisearch (`candidates_<tenantId>`), index strictement cloisonnés par entreprise avec attributs filtrables configurés.

## Cloisonnement multi-entreprises (Isolation)
- Chaque entité métier porte un `tenant_id` obligatoire.
- Le `tenantId` effectif est extrait du jeton JWT signé côté serveur (`JwtAuthMiddleware`), jamais d'un paramètre non vérifié.
- Le partage entre un cabinet (`AGENCY`) et un client (`ENTERPRISE`) exige un lien actif dans `agency_client_access` **et** un consentement explicite `candidate_consents (purpose = AGENCY_SHARE)`.

## Sécurité
- Contrôle de taille (10 Mo max), d'extension et d'en-têtes binaires/EICAR à l'envoi de CV.
- Liens de téléchargement signés (S3 presigned URL ou HMAC/JWT temporaire à `300s`), cloisonnés par `tenantId`.
- Verrouillage temporaire après 5 échecs d'authentification et révocation des refresh tokens.
- Journalisation d'audit (`audit_logs`) pour les consultations de profils, exports RGPD, fusions, validations éliminatoires, créations de comptes et corrections de score.
