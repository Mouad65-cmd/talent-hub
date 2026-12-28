# Guide d'Exploitation — TalentHub

## Démarrage rapide (Développement & Recette)
1. **Infrastructure Docker (PostgreSQL 15, Redis 7, S3 SeaweedFS, Meilisearch)** :
   ```powershell
   docker compose up -d postgres redis s3 meilisearch
   ```
2. **Base de données & Jeu de démonstration** :
   ```powershell
   cd backend
   npx.cmd prisma db push
   npm.cmd run db:seed
   ```
3. **Lancer Back-end NestJS & Front-end Next.js 14** :
   ```powershell
   npm.cmd --workspace=backend run dev   # http://localhost:3001 (OpenAPI: /api/v1/docs)
   npm.cmd --workspace=frontend run dev  # http://localhost:5173
   ```

## Comptes de démonstration
Mot de passe commun : `TalentHub2026!`
- Recruteur Acme Tech : `recruiter@acmetech.fr`
- Manager Acme Tech : `manager@acmetech.fr`
- Admin Acme Tech : `admin@acmetech.fr`
- Recruteur Beta Corp (tenant isolé) : `recruiter@betacorp.fr`

## Tests et Benchmark
```powershell
npm.cmd --workspace=backend run test
npm.cmd --workspace=backend run benchmark
npm.cmd --workspace=frontend run lint
npm.cmd --workspace=frontend run test
npm.cmd --workspace=frontend run build
```
