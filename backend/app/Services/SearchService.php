<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class SearchService
{
    private static array $configuredIndexes = [];

    public static function getTenantIndexName(string $tenantId): string
    {
        return 'candidates_' . preg_replace('/[^a-zA-Z0-9_]/', '_', $tenantId);
    }

    private static function isEnabled(): bool
    {
        return !empty(env('MEILISEARCH_URL')) && app()->environment() !== 'testing';
    }

    private static function ensureIndexSettings(string $url, ?string $key, string $index): void
    {
        if (isset(self::$configuredIndexes[$index])) {
            return;
        }

        Http::timeout(2)
            ->withHeaders(['Authorization' => "Bearer {$key}"])
            ->patch(rtrim($url, '/') . "/indexes/{$index}/settings", [
                'filterableAttributes' => ['normalizedSkills', 'location', 'seniorityLevel', 'availability'],
                'searchableAttributes' => ['firstName', 'lastName', 'email', 'normalizedSkills', 'location', 'cvText'],
            ]);

        self::$configuredIndexes[$index] = true;
    }

    public static function searchTenantCandidates(string $tenantId, string $query = '', array $filters = []): ?array
    {
        if (!self::isEnabled()) {
            return null;
        }

        $url = env('MEILISEARCH_URL');
        $key = env('MEILI_MASTER_KEY');

        try {
            $index = self::getTenantIndexName($tenantId);
            self::ensureIndexSettings($url, $key, $index);

            $filterParts = [];
            if (!empty($filters['skill'])) {
                $filterParts[] = 'normalizedSkills = "' . addslashes(strtolower($filters['skill'])) . '"';
            }
            if (!empty($filters['location'])) {
                $filterParts[] = 'location = "' . addslashes($filters['location']) . '"';
            }
            if (!empty($filters['seniority'])) {
                $filterParts[] = 'seniorityLevel = "' . addslashes($filters['seniority']) . '"';
            }

            $res = Http::timeout(2)
                ->withHeaders(['Authorization' => "Bearer {$key}"])
                ->post(rtrim($url, '/') . "/indexes/{$index}/search", [
                    'q' => $query,
                    'filter' => $filterParts ?: null,
                    'limit' => 25,
                ]);

            if ($res->successful()) {
                return $res->json('hits') ?? [];
            }
        } catch (\Throwable) {
            return null;
        }

        return null;
    }

    public static function indexCandidateFromModel(\App\Models\Candidate $cand): void
    {
        if ($cand->anonymized_at || $cand->merged_into_id) {
            self::deleteCandidate($cand->tenant_id, $cand->id);
            return;
        }

        self::indexCandidate([
            'id' => $cand->id,
            'tenantId' => $cand->tenant_id,
            'firstName' => $cand->first_name,
            'lastName' => $cand->last_name,
            'email' => $cand->email,
            'location' => $cand->location,
            'seniorityLevel' => $cand->seniority_level,
            'availability' => $cand->availability,
            'experienceYears' => $cand->experience_years,
            'normalizedSkills' => $cand->normalized_skills ?? [],
            'talentPoolTags' => $cand->talent_pool_tags ?? [],
            'cvText' => $cand->cv_text,
        ]);
    }

    public static function deleteCandidate(string $tenantId, string $candidateId): void
    {
        if (!self::isEnabled()) {
            return;
        }

        $url = env('MEILISEARCH_URL');
        $key = env('MEILI_MASTER_KEY');

        try {
            $index = self::getTenantIndexName($tenantId);
            Http::timeout(2)
                ->withHeaders(['Authorization' => "Bearer {$key}"])
                ->delete(rtrim($url, '/') . "/indexes/{$index}/documents/" . urlencode($candidateId));
        } catch (\Throwable) {
            // Best-effort deletion
        }
    }

    public static function indexCandidate(array $doc): void
    {
        if (!self::isEnabled() || empty($doc['tenantId'])) {
            return;
        }

        $url = env('MEILISEARCH_URL');
        $key = env('MEILI_MASTER_KEY');

        try {
            $index = self::getTenantIndexName($doc['tenantId']);
            self::ensureIndexSettings($url, $key, $index);
            Http::timeout(2)
                ->withHeaders(['Authorization' => "Bearer {$key}"])
                ->post(rtrim($url, '/') . "/indexes/{$index}/documents", [$doc]);
        } catch (\Throwable) {
            // Best-effort indexing
        }
    }
}
