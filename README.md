# TalentHub

Plateforme SaaS de recrutement multi-entreprises conforme au Cahier des Charges (Phases 1 à 6).

## Stack Technique
- **Frontend** : Next.js 14 (App Router, React 18, TypeScript), Tailwind CSS, Radix UI, TanStack Query, Zustand, Lucide, IBM Plex Sans & IBM Plex Sans Arabic (RTL), site carrière SSR + JSON-LD Schema.org, Vitest & Playwright.
- **Backend** : Laravel 13 / PHP 8.4 (`/api/v1`), JWT (`firebase/php-jwt`) + RBAC multi-locataires, PostgreSQL 15 (Eloquent), Redis 7, stockage S3 (SeaweedFS via Flysystem S3), recherche cloisonnée Meilisearch, envoi d'emails SMTP (Mailpit), scheduler RGPD (`gdpr:purge`), Docker & PHPUnit.

## Démarrage rapide
```powershell
docker compose up -d --build
docker compose exec backend php artisan migrate --seed
npm.cmd --workspace=frontend run dev
```
- Frontend : http://localhost:5173
- Backend API : http://localhost:3001/api/v1
- Mailpit Web UI : http://localhost:8025
- Meilisearch : http://localhost:7700
- SeaweedFS S3 : http://localhost:9000

## Comptes de connexion (Démonstration)
Mot de passe commun pour tous les comptes ci-dessous : `TalentHub2026!`

| Rôle | Entreprise (Tenant) | Nom | Email | Mot de passe |
| :--- | :--- | :--- | :--- | :--- |
| `RECRUITER` | Acme Tech | Camille Laurent | `recruiter@acmetech.fr` | `TalentHub2026!` |
| `MANAGER` | Acme Tech | Karim Benali | `manager@acmetech.fr` | `TalentHub2026!` |
| `TENANT_ADMIN` | Acme Tech | Sophie Martin | `admin@acmetech.fr` | `TalentHub2026!` |
| `RECRUITER` | Beta Corp (isolé) | Luc Moreau | `recruiter@betacorp.fr` | `TalentHub2026!` |

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Modèle de scoring](docs/SCORING_MODEL.md)
- [Politique de conservation RGPD](docs/RETENTION_POLICY.md)
- [Guide d'exploitation](docs/OPERATIONS.md)
