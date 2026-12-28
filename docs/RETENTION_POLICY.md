# Politique de Conservation et Purge RGPD — TalentHub

## Durée de conservation
- Chaque entreprise locataire configure sa durée de conservation (`Tenant.retentionDays`, par défaut 730 jours).
- À la création d'une candidature, `Candidate.retentionExpiresAt` et `CandidateConsent.expiresAt` sont calculés automatiquement.

## Purge et anonymisation sans perte statistique
La fonction `purgeExpiredCandidates` (`backend/src/services/gdprPurge.ts`, exposée via `POST /api/v1/admin/gdpr/purge`) :
1. Met à jour `AggregatedStat` (totaux par période, offre, source, étape, embauches, refus et délai moyen).
2. Anonymise les candidats expirés (`firstName = 'Anonyme'`, `lastName = hash(id)`, suppression de `email`, `phone`, `location`, `cvText`, `cvFileKey`, `dedupFingerprint`, `encryptedSensitiveData`, et horodatage `anonymizedAt`).
3. Révoque les consentements actifs et journalise l'opération dans `AuditLog`.
4. Préserve l'exactitude des tableaux de bord agrégés après purge.
