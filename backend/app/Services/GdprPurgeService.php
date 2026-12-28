<?php

namespace App\Services;

use App\Models\AggregatedStat;
use App\Models\Application;
use App\Models\Candidate;
use App\Models\CandidateConsent;
use Carbon\Carbon;

class GdprPurgeService
{
    public static function refreshAggregatedStats(string $tenantId): void
    {
        $applications = Application::where('tenant_id', $tenantId)
            ->get(['id', 'job_offer_id', 'source', 'current_stage', 'status', 'created_at', 'updated_at']);

        $groups = [];
        foreach ($applications as $app) {
            $period = $app->created_at->format('Y-m');
            $key = "{$period}:{$app->job_offer_id}";
            if (!isset($groups[$key])) {
                $groups[$key] = [
                    'period' => $period,
                    'jobOfferId' => $app->job_offer_id,
                    'total' => 0,
                    'hired' => 0,
                    'rejected' => 0,
                    'hireDaysSum' => 0,
                    'sources' => [],
                    'stages' => [],
                ];
            }
            $groups[$key]['total']++;
            if ($app->status === 'HIRED') {
                $groups[$key]['hired']++;
                $days = max(1, $app->created_at->diffInDays($app->updated_at));
                $groups[$key]['hireDaysSum'] += $days;
            } elseif ($app->status === 'REJECTED') {
                $groups[$key]['rejected']++;
            }
            $groups[$key]['sources'][$app->source] = ($groups[$key]['sources'][$app->source] ?? 0) + 1;
            $groups[$key]['stages'][$app->current_stage] = ($groups[$key]['stages'][$app->current_stage] ?? 0) + 1;
        }

        foreach ($groups as $g) {
            $avgDays = $g['hired'] > 0 ? round($g['hireDaysSum'] / $g['hired'], 2) : 0;
            AggregatedStat::updateOrCreate(
                [
                    'tenant_id' => $tenantId,
                    'period' => $g['period'],
                    'job_offer_id' => $g['jobOfferId'],
                ],
                [
                    'total_applications' => $g['total'],
                    'hired_count' => $g['hired'],
                    'rejected_count' => $g['rejected'],
                    'avg_time_to_hire_days' => $avgDays,
                    'source_counts' => $g['sources'],
                    'stage_counts' => $g['stages'],
                    'updated_at' => now(),
                ]
            );
        }
    }

    public static function purgeExpiredCandidates(string $tenantId, ?Carbon $asOfDate = null, ?string $actorId = null): array
    {
        $asOf = $asOfDate ?? now();
        self::refreshAggregatedStats($tenantId);

        $expired = Candidate::where('tenant_id', $tenantId)
            ->whereNull('anonymized_at')
            ->where('retention_expires_at', '<=', $asOf)
            ->get(['id']);

        $purgedIds = [];
        foreach ($expired as $c) {
            $anonToken = substr(hash('sha256', $c->id), 0, 10);
            $c->update([
                'first_name' => 'Anonyme',
                'last_name' => $anonToken,
                'email' => null,
                'phone' => null,
                'location' => null,
                'summary' => null,
                'cv_file_key' => null,
                'cv_text' => null,
                'parsed_data' => [],
                'dedup_fingerprint' => null,
                'encrypted_sensitive_data' => null,
                'anonymized_at' => now(),
            ]);

            CandidateConsent::where('candidate_id', $c->id)
                ->where('tenant_id', $tenantId)
                ->whereNull('revoked_at')
                ->update(['granted' => false, 'revoked_at' => now()]);

            SearchService::deleteCandidate($tenantId, $c->id);
            $purgedIds[] = $c->id;
        }

        if (count($purgedIds) > 0) {
            AuditService::record([
                'tenantId' => $tenantId,
                'actorId' => $actorId,
                'action' => 'GDPR_RETENTION_PURGE',
                'resourceType' => 'Candidate',
                'metadata' => ['purgedCount' => count($purgedIds)],
            ]);
        }

        return [
            'purgedCount' => count($purgedIds),
            'purgedCandidateIds' => $purgedIds,
        ];
    }
}
