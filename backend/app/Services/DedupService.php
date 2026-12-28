<?php

namespace App\Services;

use App\Models\Application;
use App\Models\ApplicationTransition;
use App\Models\Candidate;

class DedupService
{
    public static function normalizePhone(?string $phone): ?string
    {
        if (!$phone) {
            return null;
        }
        $digits = preg_replace('/\D/', '', $phone);
        if (strlen($digits) < 7) {
            return null;
        }
        return substr($digits, -9);
    }

    public static function computeFingerprint(array $params): string
    {
        $normName = strtolower(trim($params['firstName'] ?? '')) . '|' . strtolower(trim($params['lastName'] ?? ''));
        $normLoc = strtolower(trim($params['location'] ?? ''));
        $normPhone = self::normalizePhone($params['phone'] ?? null) ?? '';
        return hash('sha256', "{$normName}|{$normLoc}|{$normPhone}");
    }

    public static function findDuplicate(string $tenantId, array $params): ?array
    {
        if (!empty($params['email'])) {
            $byEmail = Candidate::where('tenant_id', $tenantId)
                ->where('email', strtolower(trim($params['email'])))
                ->whereNull('merged_into_id')
                ->whereNull('anonymized_at')
                ->first(['id']);
            if ($byEmail) {
                return ['candidateId' => $byEmail->id, 'matchReason' => 'EMAIL', 'confidence' => 1.0];
            }
        }

        $normPhone = self::normalizePhone($params['phone'] ?? null);
        if ($normPhone) {
            $candidates = Candidate::where('tenant_id', $tenantId)
                ->whereNotNull('phone')
                ->whereNull('merged_into_id')
                ->whereNull('anonymized_at')
                ->limit(200)
                ->get(['id', 'phone']);
            foreach ($candidates as $c) {
                if (self::normalizePhone($c->phone) === $normPhone) {
                    return ['candidateId' => $c->id, 'matchReason' => 'PHONE', 'confidence' => 0.95];
                }
            }
        }

        $fp = self::computeFingerprint($params);
        $byFp = Candidate::where('tenant_id', $tenantId)
            ->where('dedup_fingerprint', $fp)
            ->whereNull('merged_into_id')
            ->whereNull('anonymized_at')
            ->first(['id']);
        if ($byFp) {
            return ['candidateId' => $byFp->id, 'matchReason' => 'FINGERPRINT', 'confidence' => 0.85];
        }

        return null;
    }

    public static function mergeCandidates(string $tenantId, string $primaryId, string $duplicateId, ?string $actorId = null): array
    {
        if ($primaryId === $duplicateId) {
            throw new \InvalidArgumentException('Cannot merge a candidate with itself');
        }

        $primary = Candidate::where('id', $primaryId)->where('tenant_id', $tenantId)->first();
        $duplicate = Candidate::where('id', $duplicateId)->where('tenant_id', $tenantId)->first();

        if (!$primary || !$duplicate) {
            throw new \RuntimeException('Candidate not found in tenant');
        }

        $mergedSkills = array_values(array_unique(array_merge(
            $primary->normalized_skills ?? [],
            $duplicate->normalized_skills ?? []
        )));
        $mergedTags = array_values(array_unique(array_merge(
            $primary->talent_pool_tags ?? [],
            $duplicate->talent_pool_tags ?? []
        )));

        $dupApps = Application::where('candidate_id', $duplicateId)->where('tenant_id', $tenantId)->get();
        $movedCount = 0;

        foreach ($dupApps as $app) {
            $existingOnSameJob = Application::where('candidate_id', $primaryId)
                ->where('job_offer_id', $app->job_offer_id)
                ->where('tenant_id', $tenantId)
                ->first();
            if (!$existingOnSameJob) {
                $app->update(['candidate_id' => $primaryId]);
                ApplicationTransition::create([
                    'tenant_id' => $tenantId,
                    'application_id' => $app->id,
                    'from_stage' => $app->current_stage,
                    'to_stage' => $app->current_stage,
                    'actor_id' => $actorId,
                    'note' => "Merged duplicate candidate {$duplicateId} into {$primaryId}",
                    'created_at' => now(),
                ]);
                $movedCount++;
            } else {
                ApplicationTransition::create([
                    'tenant_id' => $tenantId,
                    'application_id' => $existingOnSameJob->id,
                    'from_stage' => $existingOnSameJob->current_stage,
                    'to_stage' => $existingOnSameJob->current_stage,
                    'actor_id' => $actorId,
                    'note' => "Duplicate application ({$app->id}, source={$app->source}) consolidated during merge",
                    'created_at' => now(),
                ]);
            }
        }

        $primary->update([
            'normalized_skills' => $mergedSkills,
            'talent_pool_tags' => $mergedTags,
        ]);
        $duplicate->update(['merged_into_id' => $primaryId]);

        return ['mergedApplications' => $movedCount];
    }
}
