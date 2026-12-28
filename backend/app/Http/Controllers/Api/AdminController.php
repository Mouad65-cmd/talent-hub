<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AggregatedStat;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\Candidate;
use App\Models\JobOffer;
use App\Models\MatchScore;
use App\Models\MessageLog;
use App\Models\MessageTemplate;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AuditService;
use App\Services\GdprPurgeService;
use App\Services\MessagingService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminController extends Controller
{
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'talenthub-laravel-api',
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    public function analytics(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        GdprPurgeService::refreshAggregatedStats($tenantId);

        $stats = AggregatedStat::where('tenant_id', $tenantId)->get();
        $activeApps = Application::where('tenant_id', $tenantId)->where('status', 'ACTIVE')->count();
        $totalOffers = JobOffer::where('tenant_id', $tenantId)->count();
        $anonymizedCount = Candidate::where('tenant_id', $tenantId)->whereNotNull('anonymized_at')->count();
        $totalUsers = User::where('tenant_id', $tenantId)->count();
        $tenant = Tenant::find($tenantId);

        $totalApplications = $stats->sum('total_applications');
        $totalHired = $stats->sum('hired_count');
        $totalRejected = $stats->sum('rejected_count');
        $hiredRows = $stats->filter(fn ($s) => $s->hired_count > 0);
        $avgTimeToHireDays = $hiredRows->count() > 0
            ? round($hiredRows->avg('avg_time_to_hire_days'), 1)
            : 0;

        $quotas = $tenant ? [
            'plan' => $tenant->plan,
            'offers' => ['used' => $totalOffers, 'max' => $tenant->quota_offers, 'alert80' => $totalOffers >= $tenant->quota_offers * 0.8],
            'users' => ['used' => $totalUsers, 'max' => $tenant->quota_users, 'alert80' => $totalUsers >= $tenant->quota_users * 0.8],
            'applications' => ['used' => $totalApplications, 'max' => $tenant->quota_applications, 'alert80' => $totalApplications >= $tenant->quota_applications * 0.8],
        ] : null;

        return response()->json([
            'totalOffers' => $totalOffers,
            'totalApplications' => $totalApplications,
            'activeApplications' => $activeApps,
            'totalHired' => $totalHired,
            'totalRejected' => $totalRejected,
            'avgTimeToHireDays' => $avgTimeToHireDays,
            'anonymizedCandidatesCount' => $anonymizedCount,
            'quotas' => $quotas,
        ]);
    }

    public function fairnessReport(Request $request): JsonResponse
    {
        $scores = MatchScore::where('tenant_id', $request->attributes->get('effectiveTenantId'))
            ->limit(1000)
            ->pluck('global_score');

        $buckets = ['0-25' => 0, '26-50' => 0, '51-75' => 0, '76-100' => 0];
        foreach ($scores as $s) {
            if ($s <= 25) {
                $buckets['0-25']++;
            } elseif ($s <= 50) {
                $buckets['26-50']++;
            } elseif ($s <= 75) {
                $buckets['51-75']++;
            } else {
                $buckets['76-100']++;
            }
        }

        return response()->json([
            'sampleSize' => $scores->count(),
            'excludedSensitiveAttributes' => [
                'gender', 'age', 'birthDate', 'nationality',
                'ethnicity', 'religion', 'maritalStatus', 'disability',
            ],
            'scoreDistribution' => $buckets,
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $items = AuditLog::where('tenant_id', $request->attributes->get('effectiveTenantId'))
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();
        return response()->json(['items' => $items]);
    }

    public function gdprPurge(Request $request): JsonResponse
    {
        $asOf = $request->input('asOfDate') ? Carbon::parse($request->input('asOfDate')) : now();
        $authUser = $request->attributes->get('authUser');
        $res = GdprPurgeService::purgeExpiredCandidates(
            $request->attributes->get('effectiveTenantId'),
            $asOf,
            $authUser->userId
        );
        return response()->json($res);
    }

    public function getTenant(Request $request): JsonResponse
    {
        return response()->json(Tenant::find($request->attributes->get('effectiveTenantId')));
    }

    public function updateTenant(Request $request): JsonResponse
    {
        $tenant = Tenant::find($request->attributes->get('effectiveTenantId'));
        if (!$tenant) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $validated = $request->validate([
            'retentionDays' => 'nullable|integer|min:1|max:3650',
            'careerDomain' => 'nullable|string|max:160',
            'careerTheme' => 'nullable|array',
            'languages' => 'nullable|array',
            'plan' => 'nullable|in:STARTER,PRO,ENTERPRISE',
            'defaultPipelineStages' => 'nullable|array|min:2',
            'defaultPipelineStages.*' => 'string|max:60',
        ]);

        $data = [];
        if (array_key_exists('retentionDays', $validated)) {
            $data['retention_days'] = $validated['retentionDays'];
        }
        if (array_key_exists('careerDomain', $validated)) {
            $data['career_domain'] = $validated['careerDomain'];
        }
        $theme = $tenant->career_theme ?? [];
        if (array_key_exists('careerTheme', $validated)) {
            $theme = array_merge($theme, $validated['careerTheme']);
        }
        if (array_key_exists('defaultPipelineStages', $validated)) {
            $theme['defaultPipelineStages'] = array_values($validated['defaultPipelineStages']);
        }
        if (array_key_exists('careerTheme', $validated) || array_key_exists('defaultPipelineStages', $validated)) {
            $data['career_theme'] = $theme;
        }
        if (array_key_exists('languages', $validated)) {
            $data['languages'] = $validated['languages'];
        }
        if (array_key_exists('plan', $validated)) {
            $data['plan'] = $validated['plan'];
        }

        $tenant->update($data);
        return response()->json($tenant);
    }

    public function listTemplates(Request $request): JsonResponse
    {
        $items = MessageTemplate::where('tenant_id', $request->attributes->get('effectiveTenantId'))->get();
        return response()->json(['items' => $items]);
    }

    public function createTemplate(Request $request): JsonResponse
    {
        $tpl = MessageTemplate::create([
            'tenant_id' => $request->attributes->get('effectiveTenantId'),
            'name' => $request->input('name'),
            'subject' => $request->input('subject'),
            'body' => $request->input('body'),
            'variables' => $request->input('variables', []),
            'created_at' => now(),
        ]);
        return response()->json($tpl, 201);
    }

    public function sendMessage(Request $request): JsonResponse
    {
        $res = MessagingService::sendCandidateMessage([
            'tenantId' => $request->attributes->get('effectiveTenantId'),
            'applicationId' => $request->input('applicationId'),
            'candidateId' => $request->input('candidateId'),
            'recipient' => $request->input('recipient'),
            'subject' => $request->input('subject'),
            'body' => $request->input('body'),
            'variables' => $request->input('variables', []),
        ]);
        return response()->json($res, 201);
    }

    public function listMessages(Request $request): JsonResponse
    {
        $items = MessageLog::where('tenant_id', $request->attributes->get('effectiveTenantId'))
            ->orderByDesc('sent_at')
            ->limit(50)
            ->get();
        return response()->json(['items' => $items]);
    }

    public function listUsers(Request $request): JsonResponse
    {
        $items = User::where('tenant_id', $request->attributes->get('effectiveTenantId'))
            ->orderBy('first_name')
            ->get(['id', 'email', 'first_name', 'last_name', 'role', 'locale', 'timezone', 'active', 'created_at']);
        return response()->json(['items' => $items]);
    }

    public function createUser(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string|min:8',
            'firstName' => 'required|string|min:1',
            'lastName' => 'required|string|min:1',
            'role' => 'required|in:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN',
        ]);

        $tenant = Tenant::find($tenantId);
        if ($tenant && User::where('tenant_id', $tenantId)->count() >= $tenant->quota_users) {
            return response()->json(['message' => 'User quota reached'], 402);
        }

        $email = strtolower(trim($validated['email']));
        if (User::where('tenant_id', $tenantId)->where('email', $email)->exists()) {
            return response()->json(['message' => 'Email already exists in tenant'], 409);
        }

        $user = User::create([
            'tenant_id' => $tenantId,
            'email' => $email,
            'password_hash' => Hash::make($validated['password']),
            'first_name' => $validated['firstName'],
            'last_name' => $validated['lastName'],
            'role' => $validated['role'],
            'active' => true,
        ]);

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'USER_CREATED',
            'resourceType' => 'User',
            'resourceId' => $user->id,
            'metadata' => ['role' => $user->role],
        ]);

        return response()->json($user, 201);
    }

    public function updateUser(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $user = User::where('id', $id)->where('tenant_id', $tenantId)->first();
        if (!$user) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $patch = [];
        if ($request->has('role')) {
            $patch['role'] = $request->input('role');
        }
        if ($request->has('active')) {
            $patch['active'] = (bool) $request->input('active');
        }
        $user->update($patch);
        return response()->json($user);
    }
}
