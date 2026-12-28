<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AgencyClientAccess;
use App\Models\Candidate;
use App\Models\CandidateConsent;
use App\Services\AuditService;
use App\Services\DedupService;
use App\Services\SearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CandidatesController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $start = microtime(true);
        $tenantId = $request->attributes->get('effectiveTenantId');
        $q = $request->query('q', '');
        $skill = $request->query('skill');
        $location = $request->query('location');
        $availability = $request->query('availability');
        $seniority = $request->query('seniority');
        $tag = $request->query('tag');
        $page = max(1, (int) $request->query('page', 1));
        $limit = min(100, max(1, (int) $request->query('limit', 25)));

        if (!$availability && !$tag && !$request->query('page')) {
            $meiliHits = SearchService::searchTenantCandidates($tenantId, $q, [
                'skill' => $skill,
                'location' => $location,
                'seniority' => $seniority,
            ]);
            if ($meiliHits && count($meiliHits) > 0) {
                return response()->json([
                    'engine' => 'meilisearch-isolated',
                    'index' => SearchService::getTenantIndexName($tenantId),
                    'total' => count($meiliHits),
                    'page' => $page,
                    'limit' => $limit,
                    'tookMs' => round((microtime(true) - $start) * 1000, 2),
                    'items' => $meiliHits,
                ]);
            }
        }

        $likeOp = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';

        $query = Candidate::where('tenant_id', $tenantId)
            ->whereNull('merged_into_id')
            ->whereNull('anonymized_at')
            ->when($location, fn ($qb) => $qb->where('location', $likeOp, "%{$location}%"))
            ->when($availability, fn ($qb) => $qb->where('availability', $likeOp, $availability))
            ->when($seniority, fn ($qb) => $qb->where('seniority_level', $likeOp, $seniority))
            ->when($skill, fn ($qb) => $qb->whereJsonContains('normalized_skills', strtolower($skill)))
            ->when($tag, fn ($qb) => $qb->whereJsonContains('talent_pool_tags', $tag))
            ->when($q, fn ($qb) => $qb->where(fn ($sub) =>
                $sub->where('first_name', $likeOp, "%{$q}%")
                    ->orWhere('last_name', $likeOp, "%{$q}%")
                    ->orWhere('email', $likeOp, "%{$q}%")
                    ->orWhere('cv_text', $likeOp, "%{$q}%")
                    ->orWhereJsonContains('normalized_skills', strtolower($q))
            ));

        $total = (clone $query)->count();
        $items = $query->select([
            'id', 'first_name', 'last_name', 'email', 'phone', 'location',
            'experience_years', 'seniority_level', 'normalized_skills',
            'languages', 'talent_pool_tags', 'created_at',
        ])
            ->orderByDesc('created_at')
            ->skip(($page - 1) * $limit)
            ->take($limit)
            ->get();

        return response()->json([
            'engine' => 'postgresql',
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
            'tookMs' => round((microtime(true) - $start) * 1000, 2),
            'items' => $items,
        ]);
    }

    public function listDuplicates(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $candidates = Candidate::where('tenant_id', $tenantId)
            ->whereNull('merged_into_id')
            ->whereNull('anonymized_at')
            ->limit(500)
            ->get(['id', 'first_name', 'last_name', 'email', 'phone', 'dedup_fingerprint']);

        $byFp = [];
        foreach ($candidates as $c) {
            if (!$c->dedup_fingerprint) {
                continue;
            }
            $byFp[$c->dedup_fingerprint][] = $c;
        }

        $groups = array_values(array_filter($byFp, fn ($g) => count($g) > 1));
        return response()->json(['duplicateGroups' => $groups]);
    }

    public function merge(Request $request): JsonResponse
    {
        $primaryId = $request->input('primaryId');
        $duplicateId = $request->input('duplicateId');
        if (!$primaryId || !$duplicateId) {
            return response()->json(['message' => 'primaryId and duplicateId required'], 400);
        }

        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        try {
            $result = DedupService::mergeCandidates($tenantId, $primaryId, $duplicateId, $authUser->userId);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 404);
        }

        if ($primaryCand = Candidate::find($primaryId)) {
            SearchService::indexCandidateFromModel($primaryCand);
        }
        SearchService::deleteCandidate($tenantId, $duplicateId);

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'CANDIDATE_MERGED',
            'resourceType' => 'Candidate',
            'resourceId' => $primaryId,
            'metadata' => array_merge(['duplicateId' => $duplicateId], $result),
        ]);

        return response()->json($result);
    }

    public function unmerge(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $cand = Candidate::where('id', $id)->where('tenant_id', $tenantId)->first();
        if (!$cand || !$cand->merged_into_id) {
            return response()->json(['message' => 'MERGED_CANDIDATE_NOT_FOUND'], 404);
        }

        $previousPrimaryId = $cand->merged_into_id;
        $cand->update(['merged_into_id' => null]);
        SearchService::indexCandidateFromModel($cand->fresh());

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'CANDIDATE_UNMERGED',
            'resourceType' => 'Candidate',
            'resourceId' => $id,
            'metadata' => ['previousPrimaryId' => $previousPrimaryId],
        ]);

        return response()->json(['unmerged' => true, 'candidate' => $cand]);
    }

    public function updateTalentPool(Request $request, string $id): JsonResponse
    {
        $cand = Candidate::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$cand) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $validated = $request->validate([
            'tags' => 'required|array',
            'tags.*' => 'string|max:60',
        ]);
        $cand->update(['talent_pool_tags' => array_values(array_unique($validated['tags']))]);
        SearchService::indexCandidateFromModel($cand->fresh());
        return response()->json($cand);
    }

    public function exportData(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $cand = Candidate::where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with(['consents', 'applications.jobOffer:id,title', 'applications.transitions'])
            ->first();

        if (!$cand) {
            return response()->json(['message' => 'Not found'], 404);
        }

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'GDPR_DATA_EXPORT',
            'resourceType' => 'Candidate',
            'resourceId' => $id,
        ]);

        return response()->json($cand);
    }

    public function shareWithClient(Request $request, string $id): JsonResponse
    {
        $authUser = $request->attributes->get('authUser');
        $agencyTenantId = $authUser->tenantId;
        $clientTenantId = $request->input('clientTenantId');
        $explicitConsent = $request->input('explicitConsent');

        if (!$clientTenantId || $explicitConsent !== true) {
            return response()->json(['message' => 'Explicit candidate consent is required'], 403);
        }

        $link = AgencyClientAccess::where('agency_tenant_id', $agencyTenantId)
            ->where('client_tenant_id', $clientTenantId)
            ->where('active', true)
            ->first();

        if (!$link) {
            return response()->json(['message' => 'FORBIDDEN_CLIENT_LINK'], 403);
        }

        $consent = CandidateConsent::create([
            'tenant_id' => $agencyTenantId,
            'candidate_id' => $id,
            'purpose' => 'AGENCY_SHARE',
            'target_tenant_id' => $clientTenantId,
            'granted' => true,
            'granted_at' => now(),
        ]);

        AuditService::record([
            'tenantId' => $agencyTenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'CANDIDATE_SHARED_WITH_CLIENT',
            'resourceType' => 'Candidate',
            'resourceId' => $id,
            'metadata' => ['clientTenantId' => $clientTenantId, 'consentId' => $consent->id],
        ]);

        return response()->json(['shared' => true, 'consent' => $consent], 201);
    }
}
