# TalentHub

Plateforme SaaS de recrutement multi-entreprises (ATS / SIRH) conforme au Cahier des Charges (Phases 1 à 6), combinant cloisonnement strict par entreprise (`tenant`), moteur de matching pondéré, pipeline Kanban, gestion des entretiens, portail candidat, site carrière SSR et conformité RGPD.

---

## Fonctionnalités principales

- **Architecture multi-locataires (Multi-tenant)** : isolation stricte des données par entreprise (`ENTERPRISE`) et gestion des accès cabinet/client (`AGENCY` ↔ `ENTERPRISE`) avec consentement explicite.
- **Authentification & RBAC** : JWT (`firebase/php-jwt`) + refresh tokens, verrouillage temporaire après échecs répétés, contrôle d'accès par rôle (`RECRUITER`, `MANAGER`, `TENANT_ADMIN`, etc.).
- **Gestion des offres & Site carrière SSR** : publication d'offres, critères pondérés et éliminatoires, pages publiques `/careers/[tenantSlug]` avec données structurées **Schema.org `JobPosting`**.
- **Parsing CV & Moteur de matching** : extraction PDF (`smalot/pdfparser`), dédoublonnage des candidatures et calcul de score global explicable (`criteria_breakdown`).
- **Pipeline Recruteur & Viviers** : suivi des candidatures étape par étape, notes internes, viviers de talents, recherche cloisonnée via **Meilisearch**.
- **Entretiens & Évaluations** : créneaux de disponibilité, planification, participants, scorecards et offres d'embauche.
- **Stockage S3 & E-mails** : dépôt sécurisé des CV sur **SeaweedFS S3** (URLs présignées temporaires) et envoi SMTP via **Mailpit** en local.
- **RGPD & Audit** : journalisation des actions sensibles (`audit_logs`), gestion des consentements et purge automatisée (`gdpr:purge`) via le scheduler Laravel.
- **Multilingue & RTL** : interface disponible en **FR / EN / AR** (avec support RTL via *IBM Plex Sans* & *IBM Plex Sans Arabic*).

---

## Stack Technique

| Couche | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Radix UI, TanStack Query, Zustand, Lucide Icons, Vitest, Playwright |
| **Backend** | Laravel 13, PHP 8.4 (`/api/v1`), JWT (`firebase/php-jwt`), Eloquent ORM, PHPUnit |
| **Base de données** | PostgreSQL 15 |
| **Cache & Queue** | Redis 7 + Scheduler Laravel (`php artisan schedule:work`) |
| **Recherche** | Meilisearch v1.12 (index cloisonnés `candidates_<tenantId>`) |
| **Stockage S3** | SeaweedFS S3 (`league/flysystem-aws-s3-v3`) |
| **E-mails (Dev)** | Mailpit (SMTP `:1025` / Web UI `:8025`) |

---

## Structure du projet

```text
talent hub/
├── backend/                 # API REST Laravel 13 (PHP 8.4)
│   ├── app/                 # Contrôleurs, Modèles Eloquent, Services (Matching, S3, JWT, RGPD...)
│   ├── database/            # Migrations et DatabaseSeeder (comptes & données de démo)
│   ├── routes/api.php       # Endpoints /api/v1
│   ├── tests/               # Tests PHPUnit
│   └── Dockerfile           # Image Docker PHP 8.4 + extensions pgsql/redis
├── frontend/                # Application Next.js 14 (port 5173)
│   ├── src/app/             # Pages App Router (offres, pipeline, entretiens, admin, careers...)
│   ├── src/components/      # Composants UI et métier
│   └── e2e/                 # Tests End-to-End Playwright
├── docs/                    # Documentation détaillée (Architecture, Scoring, RGPD, Opérations)
├── docker-compose.yml       # Orchestration Docker (Postgres, Redis, S3, Meilisearch, Mailpit, API, Scheduler)
└── package.json             # Scripts npm du workspace
```

---

## Prérequis

Avant de lancer le projet, assurez-vous d'avoir installé :
- **Docker** et **Docker Compose** (Docker Desktop sous Windows/macOS)
- **Node.js** (v20+ recommandé) et **npm**

> PHP et PostgreSQL n'ont pas besoin d'être installés localement : tout le backend et l'infrastructure tournent dans Docker.

---

## Comment lancer le projet (Guide étape par étape)

### 1. Cloner le dépôt
```powershell
git clone https://github.com/Mouad65-cmd/talent-hub.git
cd talent-hub
```

### 2. Vérifier les variables d'environnement
Les fichiers `.env` et `backend/.env` sont déjà fournis pour le développement local. Si besoin, vous pouvez repartir des modèles :
```powershell
Copy-Item .env.example .env -ErrorAction SilentlyContinue
Copy-Item backend/.env.example backend/.env -ErrorAction SilentlyContinue
```

### 3. Installer les dépendances Frontend
```powershell
npm install
```

### 4. Démarrer l'infrastructure et le Backend (Docker)
Cette commande construit et démarre PostgreSQL, Redis, SeaweedFS S3, Meilisearch, Mailpit, l'API Laravel et le scheduler :
```powershell
docker compose up -d --build
```
Vérifiez que les conteneurs sont actifs :
```powershell
docker compose ps
```

### 5. Initialiser la base de données et les données de démonstration
Exécutez les migrations et le seeder dans le conteneur backend :
```powershell
docker compose exec backend php artisan migrate --seed
```
*(Si `APP_KEY` est vide dans `backend/.env`, générez-la au préalable avec `docker compose exec backend php artisan key:generate`.)*

### 6. Lancer le Frontend Next.js
```powershell
npm.cmd --workspace=frontend run dev
```
*(Ou sous macOS/Linux / Git Bash : `npm run dev:frontend`)*

Le proxy configuré dans `frontend/next.config.mjs` redirige automatiquement `/api/v1/*` vers `http://localhost:3001/api/v1/*`.

---

## URLs des services locaux

| Service | URL | Description |
| :--- | :--- | :--- |
| **Frontend Next.js** | http://localhost:5173 | Interface principale TalentHub |
| **Backend API (Laravel)** | http://localhost:3001/api/v1 | API REST (`/api/v1`) |
| **Mailpit Web UI** | http://localhost:8025 | Visualisation des e-mails envoyés en dev |
| **Meilisearch** | http://localhost:7700 | Moteur de recherche candidats |
| **SeaweedFS S3** | http://localhost:9000 | Stockage S3 local (CV & pièces jointes) |

### Pages principales de l'application
- `/` — Page d'accueil
- `/login` — Connexion (avec boutons de connexion rapide en mode développement)
- `/offres` — Gestion et consultation des offres d'emploi
- `/recruteur/pipeline` — Pipeline Kanban des candidatures
- `/recruteur/viviers` — Viviers de talents & recherche
- `/entretiens` — Planification des entretiens et évaluations
- `/candidat` — Espace de suivi candidat
- `/pilotage` — Tableaux de bord et indicateurs
- `/admin` — Administration du locataire (utilisateurs, paramètres, RGPD)
- `/careers/acme-tech` — Site carrière public SSR (tenant **Acme Tech**)

---

## Comptes de connexion (Démonstration)

Mot de passe commun pour tous les comptes ci-dessous : `TalentHub2026!`

| Rôle | Entreprise (Tenant) | Nom | Email | Mot de passe |
| :--- | :--- | :--- | :--- | :--- |
| `RECRUITER` | Acme Tech | Camille Laurent | `recruiter@acmetech.fr` | `TalentHub2026!` |
| `MANAGER` | Acme Tech | Karim Benali | `manager@acmetech.fr` | `TalentHub2026!` |
| `TENANT_ADMIN` | Acme Tech | Sophie Martin | `admin@acmetech.fr` | `TalentHub2026!` |
| `RECRUITER` | Beta Corp (isolé) | Luc Moreau | `recruiter@betacorp.fr` | `TalentHub2026!` |

---

## Scripts et Tests

### Scripts npm disponibles à la racine
```powershell
npm run dev:backend   # Démarre uniquement le service Docker backend (et ses dépendances)
npm run dev:frontend  # Lance Next.js en mode dev sur le port 5173
npm run build         # Build de production du frontend
npm run db:push       # Lance php artisan migrate dans Docker
npm run db:seed       # Lance php artisan db:seed dans Docker
npm test              # Exécute les tests PHPUnit + Vitest
```

### Lancer les vérifications individuellement
```powershell
# Tests Backend (PHPUnit)
docker compose exec backend php artisan test

# Tests unitaires Frontend (Vitest)
npm.cmd --workspace=frontend run test

# Lint & Build Frontend
npm.cmd --workspace=frontend run lint
npm.cmd --workspace=frontend run build

# Tests E2E (Playwright)
npm.cmd --workspace=frontend run test:e2e
```

---

## Documentation complémentaire
- [Architecture](docs/ARCHITECTURE.md)
- [Modèle de scoring](docs/SCORING_MODEL.md)
- [Politique de conservation RGPD](docs/RETENTION_POLICY.md)
- [Guide d'exploitation](docs/OPERATIONS.md)
