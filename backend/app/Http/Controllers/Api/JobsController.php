<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JobOffer;
use App\Models\Tenant;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class JobsController extends Controller
{
    public function getCareerSite(string $tenantSlug): JsonResponse
    {
        $tenant = Tenant::where('slug', $tenantSlug)->first();
        if (!$tenant || !$tenant->active) {
            return response()->json(['message' => 'TENANT_NOT_FOUND'], 404);
        }

        $jobs = JobOffer::where('tenant_id', $tenant->id)
            ->where('status', 'PUBLISHED')
            ->where(fn ($q) => $q->whereNull('closes_at')->orWhere('closes_at', '>', now()))
            ->orderByDesc('published_at')
            ->get();

        return response()->json([
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'careerDomain' => $tenant->career_domain,
                'careerTheme' => $tenant->career_theme,
                'languages' => $tenant->languages,
                'active' => $tenant->active,
            ],
            'jobs' => $jobs,
        ]);
    }

    public function getCareerJob(string $tenantSlug, string $jobSlug): JsonResponse
    {
        $tenant = Tenant::where('slug', $tenantSlug)->first();
        if (!$tenant || !$tenant->active) {
            return response()->json(['message' => 'TENANT_NOT_FOUND'], 404);
        }

        $job = JobOffer::where('tenant_id', $tenant->id)
            ->where('slug', $jobSlug)
            ->where('status', 'PUBLISHED')
            ->first();
        if (!$job) {
            return response()->json(['message' => 'JOB_NOT_FOUND'], 404);
        }

        $jsonLd = [
            '@context' => 'https://schema.org/',
            '@type' => 'JobPosting',
            'title' => $job->title,
            'description' => $job->description,
            'datePosted' => ($job->published_at ?? $job->created_at)->toIso8601String(),
            'validThrough' => $job->closes_at?->toIso8601String(),
            'employmentType' => $job->contract_type,
            'hiringOrganization' => ['@type' => 'Organization', 'name' => $tenant->name],
            'jobLocation' => ['@type' => 'Place', 'address' => ['@type' => 'PostalAddress', 'addressLocality' => $job->location]],
        ];

        return response()->json([
            'tenant' => ['id' => $tenant->id, 'name' => $tenant->name, 'slug' => $tenant->slug],
            'job' => $job,
            'jsonLd' => $jsonLd,
        ]);
    }

    public function feedJson(string $tenantSlug): JsonResponse
    {
        $tenant = Tenant::where('slug', $tenantSlug)->first();
        if (!$tenant) {
            return response()->json(['message' => 'TENANT_NOT_FOUND'], 404);
        }
        $jobs = JobOffer::where('tenant_id', $tenant->id)->where('status', 'PUBLISHED')->get();
        return response()->json([
            'company' => $tenant->name,
            'generatedAt' => now()->toIso8601String(),
            'jobs' => $jobs,
        ]);
    }

    public function feedXml(string $tenantSlug): Response
    {
        $tenant = Tenant::where('slug', $tenantSlug)->first();
        if (!$tenant) {
            abort(404, 'TENANT_NOT_FOUND');
        }
        $jobs = JobOffer::where('tenant_id', $tenant->id)->where('status', 'PUBLISHED')->get();
        $escapeCdata = fn (string $v) => str_replace(']]>', ']]]]><![CDATA[>', $v);
        $escapeAttr = fn (string $v) => htmlspecialchars($v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $xmlItems = $jobs->map(fn ($j) =>
            '  <job><id>' . $escapeAttr((string) $j->id) . '</id><title><![CDATA[' . $escapeCdata((string) $j->title) . ']]></title><location><![CDATA[' . $escapeCdata((string) $j->location) . ']]></location><contractType>' . $escapeAttr((string) $j->contract_type) . '</contractType></job>'
        )->implode("\n");

        return response("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<jobs company=\"" . $escapeAttr((string) $tenant->name) . "\">\n{$xmlItems}\n</jobs>", 200)
            ->header('Content-Type', 'application/xml');
    }

    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $status = $request->query('status');
        $search = $request->query('search');

        $likeOp = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';

        $items = JobOffer::where('tenant_id', $tenantId)
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, fn ($q) => $q->where(fn ($sub) =>
                $sub->where('title', $likeOp, "%{$search}%")
                    ->orWhere('location', $likeOp, "%{$search}%")
            ))
            ->withCount('applications')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['items' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        $validated = $request->validate([
            'title' => 'required|string|min:3',
            'description' => 'required|string|min:10',
            'location' => 'required|string|min:2',
            'remotePolicy' => 'nullable|in:ONSITE,HYBRID,FULL_REMOTE',
            'contractType' => 'nullable|string',
            'salaryMin' => 'nullable|integer|min:1',
            'salaryMax' => 'nullable|integer|min:1',
            'currency' => 'nullable|string',
            'requiredSkills' => 'nullable|array',
            'eliminatoryCriteria' => 'nullable|array',
            'weightedCriteria' => 'nullable|array',
            'screeningQuestions' => 'nullable|array',
            'pipelineStages' => 'nullable|array',
            'channels' => 'nullable|array',
            'closesAt' => 'nullable|date',
        ]);

        $tenant = Tenant::find($tenantId);
        $activeCount = JobOffer::where('tenant_id', $tenantId)
            ->whereIn('status', ['PUBLISHED', 'PENDING_APPROVAL', 'DRAFT'])
            ->count();

        if ($tenant && $activeCount >= $tenant->quota_offers) {
            return response()->json(['message' => 'Offer quota reached'], 402);
        }

        $job = JobOffer::create([
            'tenant_id' => $tenantId,
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']) . '-' . Str::random(4),
            'description' => $validated['description'],
            'location' => $validated['location'],
            'remote_policy' => $validated['remotePolicy'] ?? 'HYBRID',
            'contract_type' => $validated['contractType'] ?? 'CDI',
            'salary_min' => $validated['salaryMin'] ?? null,
            'salary_max' => $validated['salaryMax'] ?? null,
            'currency' => $validated['currency'] ?? 'EUR',
            'required_skills' => $validated['requiredSkills'] ?? [],
            'eliminatory_criteria' => $validated['eliminatoryCriteria'] ?? [],
            'weighted_criteria' => $validated['weightedCriteria'] ?? [],
            'screening_questions' => $validated['screeningQuestions'] ?? [],
            'pipeline_stages' => $validated['pipelineStages'] ?? ['SOURCING', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED'],
            'channels' => $validated['channels'] ?? ['CAREER_SITE'],
            'closes_at' => $validated['closesAt'] ?? null,
            'created_by_id' => $authUser->userId,
        ]);

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'JOB_CREATED',
            'resourceType' => 'JobOffer',
            'resourceId' => $job->id,
        ]);

        return response()->json($job, 201);
    }

    public function publish(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $job->update(['status' => 'PUBLISHED', 'published_at' => now()]);
        return response()->json($job);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $map = [
            'title' => 'title',
            'description' => 'description',
            'location' => 'location',
            'remotePolicy' => 'remote_policy',
            'contractType' => 'contract_type',
            'salaryMin' => 'salary_min',
            'salaryMax' => 'salary_max',
            'requiredSkills' => 'required_skills',
            'eliminatoryCriteria' => 'eliminatory_criteria',
            'weightedCriteria' => 'weighted_criteria',
            'pipelineStages' => 'pipeline_stages',
            'channels' => 'channels',
            'closesAt' => 'closes_at',
        ];
        $patch = [];
        foreach ($map as $inKey => $col) {
            if ($request->has($inKey)) {
                $patch[$col] = $request->input($inKey);
            }
        }
        $job->update($patch);
        return response()->json($job);
    }

    public function submitApproval(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $job->update(['status' => 'PENDING_APPROVAL']);
        return response()->json($job);
    }

    public function approve(Request $request, string $id): JsonResponse
    {
        $authUser = $request->attributes->get('authUser');
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $approved = $request->input('approved', true) !== false;
        $history = $job->approval_history ?? [];
        $history[] = [
            'step' => $request->input('step', 'BUDGET_AND_PUBLICATION'),
            'approved' => $approved,
            'comment' => $request->input('comment', ''),
            'actorId' => $authUser->userId,
            'at' => now()->toIso8601String(),
        ];
        $job->update([
            'approval_history' => $history,
            'status' => $approved ? 'PUBLISHED' : 'DRAFT',
            'published_at' => $approved ? now() : $job->published_at,
        ]);
        return response()->json($job);
    }

    public function duplicate(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $job = JobOffer::where('id', $id)->where('tenant_id', $tenantId)->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $copy = JobOffer::create([
            'tenant_id' => $tenantId,
            'title' => "{$job->title} (Copie)",
            'slug' => Str::slug("{$job->title}-copie") . '-' . Str::random(4),
            'description' => $job->description,
            'location' => $job->location,
            'remote_policy' => $job->remote_policy,
            'contract_type' => $job->contract_type,
            'salary_min' => $job->salary_min,
            'salary_max' => $job->salary_max,
            'currency' => $job->currency,
            'required_skills' => $job->required_skills,
            'eliminatory_criteria' => $job->eliminatory_criteria,
            'weighted_criteria' => $job->weighted_criteria,
            'screening_questions' => $job->screening_questions,
            'pipeline_stages' => $job->pipeline_stages,
            'channels' => $job->channels,
            'status' => 'DRAFT',
            'created_by_id' => $authUser->userId,
        ]);
        return response()->json($copy, 201);
    }

    public function close(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $job->update(['status' => 'CLOSED']);
        return response()->json($job);
    }

    public function archive(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $job->update(['status' => 'ARCHIVED']);
        return response()->json($job);
    }

    public function republish(Request $request, string $id): JsonResponse
    {
        $job = JobOffer::where('id', $id)->where('tenant_id', $request->attributes->get('effectiveTenantId'))->first();
        if (!$job) {
            return response()->json(['message' => 'Not found'], 404);
        }
        $job->update(['status' => 'PUBLISHED', 'published_at' => now()]);
        return response()->json($job);
    }
}
