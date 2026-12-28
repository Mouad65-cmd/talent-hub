<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Evaluation;
use App\Models\Interview;
use App\Models\InterviewParticipant;
use App\Models\InterviewSlot;
use App\Models\OfferLetter;
use App\Models\OnlineTest;
use App\Models\TestSubmission;
use App\Services\AuditService;
use App\Services\CalendarSyncService;
use App\Services\JwtService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class InterviewsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $items = Interview::where('tenant_id', $tenantId)
            ->with([
                'participants',
                'slots',
                'application.candidate:id,first_name,last_name,email',
                'application.jobOffer:id,title',
            ])
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($iv) {
                $app = $iv->application;
                $arr = $iv->toArray();
                unset($arr['application']);
                $arr['candidateName'] = $app && $app->candidate ? "{$app->candidate->first_name} {$app->candidate->last_name}" : 'Candidat';
                $arr['jobTitle'] = $app?->jobOffer?->title ?? 'Poste';
                return $arr;
            });

        return response()->json(['items' => $items]);
    }

    public function listTests(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $tests = OnlineTest::where('tenant_id', $tenantId)->orderByDesc('created_at')->get();
        $submissions = TestSubmission::where('tenant_id', $tenantId)
            ->with(['application.candidate:id,first_name,last_name'])
            ->orderByDesc('submitted_at')
            ->get()
            ->map(function ($sub) {
                $app = $sub->application;
                $arr = $sub->toArray();
                unset($arr['application']);
                $arr['candidateName'] = $app && $app->candidate ? "{$app->candidate->first_name} {$app->candidate->last_name}" : 'Candidat';
                return $arr;
            });

        return response()->json(['tests' => $tests, 'submissions' => $submissions]);
    }

    public function listOffers(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $items = OfferLetter::where('tenant_id', $tenantId)
            ->with([
                'application.candidate:id,first_name,last_name',
                'application.jobOffer:id,title',
            ])
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($ol) {
                $app = $ol->application;
                $arr = $ol->toArray();
                unset($arr['application']);
                $arr['candidateName'] = $app && $app->candidate ? "{$app->candidate->first_name} {$app->candidate->last_name}" : 'Candidat';
                $arr['jobTitle'] = $app?->jobOffer?->title ?? 'Poste';
                return $arr;
            });

        return response()->json(['items' => $items]);
    }
    public function availableSlots(Request $request): JsonResponse
    {
        $slots = CalendarSyncService::findAvailableSlots(
            $request->attributes->get('effectiveTenantId'),
            $request->input('participants', []),
            Carbon::parse($request->input('windowStart')),
            Carbon::parse($request->input('windowEnd')),
            (int) $request->input('durationMinutes', 45)
        );
        return response()->json(['slots' => $slots]);
    }

    public function createInterview(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        $validated = $request->validate([
            'applicationId' => 'required|string',
            'title' => 'nullable|string|max:160',
            'durationMinutes' => 'nullable|integer|min:10|max:240',
            'timezone' => 'nullable|string|max:64',
            'participants' => 'required|array|min:1',
            'participants.*.email' => 'required|email',
            'participants.*.name' => 'required|string|max:120',
            'proposedSlots' => 'required|array|min:1',
            'proposedSlots.*.startAt' => 'required|date',
            'proposedSlots.*.endAt' => 'required|date',
        ]);

        $app = Application::where('id', $validated['applicationId'])
            ->where('tenant_id', $tenantId)
            ->first();
        if (!$app) {
            return response()->json(['message' => 'APPLICATION_NOT_FOUND'], 404);
        }

        $roomSlug = 'talenthub-' . substr((string) Str::uuid(), 0, 8);
        $interview = Interview::create([
            'tenant_id' => $tenantId,
            'application_id' => $app->id,
            'stage' => $request->input('stage') ?: $app->current_stage,
            'title' => $request->input('title') ?: 'Entretien',
            'duration_minutes' => (int) ($request->input('durationMinutes') ?: 45),
            'timezone' => $request->input('timezone') ?: 'Europe/Paris',
            'video_provider' => $request->input('videoProvider') ?: 'TALENTHUB_JITSI',
            'video_link' => "https://meet.jit.si/{$roomSlug}",
            'created_by_id' => $authUser->userId,
        ]);

        foreach ($request->input('participants', []) as $p) {
            InterviewParticipant::create([
                'interview_id' => $interview->id,
                'user_id' => $p['userId'] ?? null,
                'email' => $p['email'],
                'name' => $p['name'],
                'is_mandatory' => $p['isMandatory'] ?? true,
                'external_calendar_type' => $p['externalCalendarType'] ?? 'INTERNAL',
                'external_busy_slots' => $p['externalBusySlots'] ?? [],
            ]);
        }

        foreach ($request->input('proposedSlots', []) as $s) {
            InterviewSlot::create([
                'interview_id' => $interview->id,
                'start_at' => Carbon::parse($s['startAt']),
                'end_at' => Carbon::parse($s['endAt']),
            ]);
        }

        return response()->json($interview->load(['participants', 'slots']), 201);
    }

    public function confirmSlot(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $interview = Interview::where('id', $id)->where('tenant_id', $tenantId)
            ->with(['participants', 'slots'])
            ->first();
        if (!$interview) {
            return response()->json(['message' => 'INTERVIEW_NOT_FOUND'], 404);
        }

        $slot = $interview->slots->firstWhere('id', $request->input('slotId'));
        if (!$slot) {
            return response()->json(['message' => 'SLOT_NOT_FOUND'], 404);
        }

        $avail = CalendarSyncService::checkMandatoryAvailability(
            $tenantId,
            $interview->participants,
            $slot->start_at,
            $slot->end_at,
            $interview->id
        );

        if (!$avail['available']) {
            $slot->update(['conflict_detected' => true]);
            return response()->json([
                'error' => 'PARTICIPANT_CONFLICT',
                'message' => 'One or more mandatory participants are no longer free for this slot',
                'conflicts' => $avail['conflicts'],
            ], 409);
        }

        $slot->update(['is_selected' => true]);
        $interview->update([
            'status' => 'CONFIRMED',
            'confirmed_start_at' => $slot->start_at,
            'confirmed_end_at' => $slot->end_at,
        ]);

        return response()->json($interview->load(['participants', 'slots']));
    }

    public function calendarSync(Request $request): JsonResponse
    {
        $res = CalendarSyncService::syncExternalCalendarBusySlots(
            $request->attributes->get('effectiveTenantId'),
            (string) $request->input('participantEmail'),
            $request->input('busySlots', [])
        );
        return response()->json($res);
    }

    public function submitEvaluation(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $validated = $request->validate([
            'applicationId' => 'required|string',
            'stage' => 'required|string|max:80',
            'criteriaScores' => 'required|array|min:1',
            'recommendation' => 'nullable|in:STRONG_YES,YES,NEUTRAL,NO',
            'comment' => 'nullable|string|max:2000',
        ]);
        if (!Application::where('id', $validated['applicationId'])->where('tenant_id', $tenantId)->exists()) {
            return response()->json(['message' => 'APPLICATION_NOT_FOUND'], 404);
        }
        $criteriaScores = $validated['criteriaScores'];
        $totalW = array_sum(array_column($criteriaScores, 'weight')) ?: 1;
        $weightedSum = 0;
        foreach ($criteriaScores as $c) {
            $weightedSum += ($c['score'] ?? 0) * ($c['weight'] ?? 0);
        }
        $weightedTotal = round($weightedSum / $totalW, 2);

        $eval = Evaluation::updateOrCreate(
            [
                'application_id' => $request->input('applicationId'),
                'stage' => $request->input('stage'),
                'evaluator_id' => $authUser->userId,
            ],
            [
                'tenant_id' => $tenantId,
                'interview_id' => $request->input('interviewId'),
                'criteria_scores' => $criteriaScores,
                'weighted_total' => $weightedTotal,
                'comment' => $request->input('comment') ?? '',
                'recommendation' => $request->input('recommendation') ?: 'NEUTRAL',
                'submitted_at' => now(),
                'created_at' => now(),
            ]
        );

        return response()->json($eval, 201);
    }

    public function getEvaluations(Request $request, string $applicationId): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $stage = $request->query('stage');

        $all = Evaluation::where('tenant_id', $tenantId)
            ->where('application_id', $applicationId)
            ->when($stage, fn ($q) => $q->where('stage', $stage))
            ->with('evaluator:id,first_name,last_name,role')
            ->get();

        $submittedStages = $all->filter(fn ($e) => $e->evaluator_id === $authUser->userId && $e->submitted_at !== null)
            ->pluck('stage')
            ->flip()
            ->all();

        $visible = $all->filter(fn ($e) =>
            $e->evaluator_id === $authUser->userId ||
            isset($submittedStages[$e->stage]) ||
            $authUser->role === 'TENANT_ADMIN'
        )->values();

        return response()->json([
            'items' => $visible,
            'hiddenUntilSubmittedCount' => $all->count() - $visible->count(),
        ]);
    }

    private function isAuthorizedForApplicationOrTenant(Request $request, string $tenantId, ?string $applicationId): bool
    {
        $authHeader = $request->header('Authorization', '');
        if (str_starts_with($authHeader, 'Bearer ')) {
            try {
                $user = JwtService::verifyAccessToken(substr($authHeader, 7));
                if (($user->tenantId ?? null) === $tenantId || ($user->role ?? null) === 'SERVICE_ADMIN') {
                    return true;
                }
            } catch (\Throwable) {
                // fall through to trackingToken check
            }
        }

        $trackingToken = (string) ($request->input('trackingToken') ?: $request->header('x-tracking-token', ''));
        if ($trackingToken !== '' && $applicationId) {
            return Application::where('id', $applicationId)
                ->where('tenant_id', $tenantId)
                ->where('tracking_token', $trackingToken)
                ->exists();
        }

        return false;
    }

    public function createTest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'jobOfferId' => 'required|string',
            'title' => 'required|string|min:2|max:160',
            'durationMinutes' => 'nullable|integer|min:5|max:240',
            'passingScore' => 'nullable|numeric|min:0|max:100',
            'questions' => 'required|array|min:1',
        ]);

        $test = OnlineTest::create([
            'tenant_id' => $request->attributes->get('effectiveTenantId'),
            'job_offer_id' => $validated['jobOfferId'],
            'title' => $validated['title'],
            'duration_minutes' => (int) ($validated['durationMinutes'] ?? 30),
            'passing_score' => (float) ($validated['passingScore'] ?? 60),
            'questions' => $validated['questions'],
            'created_at' => now(),
        ]);

        return response()->json($test, 201);
    }

    public function submitTest(Request $request, string $testId): JsonResponse
    {
        $test = OnlineTest::find($testId);
        if (!$test) {
            return response()->json(['message' => 'TEST_NOT_FOUND'], 404);
        }

        $validated = $request->validate([
            'applicationId' => 'required|string',
            'answers' => 'required|array',
            'trackingToken' => 'nullable|string',
        ]);

        if (!$this->isAuthorizedForApplicationOrTenant($request, $test->tenant_id, $validated['applicationId'])) {
            return response()->json(['message' => 'Authorization or valid trackingToken required'], 401);
        }

        $answers = $validated['answers'];
        $earned = 0;
        $maxAuto = 0;
        foreach (($test->questions ?? []) as $q) {
            if (($q['type'] ?? '') === 'MCQ' && isset($q['correctAnswer'])) {
                $pts = (float) ($q['points'] ?? 0);
                $maxAuto += $pts;
                if (($answers[$q['id']] ?? null) === $q['correctAnswer']) {
                    $earned += $pts;
                }
            }
        }
        $autoScore = $maxAuto > 0 ? round(($earned / $maxAuto) * 100, 2) : 0;

        $sub = TestSubmission::updateOrCreate(
            ['test_id' => $testId, 'application_id' => $validated['applicationId']],
            [
                'tenant_id' => $test->tenant_id,
                'answers' => $answers,
                'auto_score' => $autoScore,
                'final_score' => $autoScore,
                'submitted_at' => now(),
            ]
        );

        return response()->json($sub);
    }

    public function gradeTestManual(Request $request, string $submissionId): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $validated = $request->validate([
            'manualScore' => 'required|numeric|min:0|max:100',
        ]);
        $sub = TestSubmission::where('id', $submissionId)->where('tenant_id', $tenantId)->first();
        if (!$sub) {
            return response()->json(['message' => 'SUBMISSION_NOT_FOUND'], 404);
        }

        $manual = min(100, max(0, (float) $validated['manualScore']));
        $final = $sub->auto_score !== null ? round(($sub->auto_score + $manual) / 2, 2) : $manual;

        $sub->update([
            'manual_score' => $manual,
            'final_score' => $final,
            'graded_by_id' => $authUser->userId,
        ]);

        return response()->json($sub);
    }

    public function createOffer(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $validated = $request->validate([
            'applicationId' => 'required|string',
            'templateName' => 'required|string|max:120',
            'content' => 'required|string',
            'salary' => 'required|integer|min:1',
            'startDate' => 'required|date',
        ]);
        if (!Application::where('id', $validated['applicationId'])->where('tenant_id', $tenantId)->exists()) {
            return response()->json(['message' => 'APPLICATION_NOT_FOUND'], 404);
        }

        $offer = OfferLetter::create([
            'tenant_id' => $tenantId,
            'application_id' => $validated['applicationId'],
            'template_name' => $validated['templateName'],
            'content' => $validated['content'],
            'salary' => (int) $validated['salary'],
            'start_date' => Carbon::parse($validated['startDate']),
            'signature_status' => 'SENT',
            'created_at' => now(),
        ]);

        return response()->json($offer, 201);
    }

    public function signOffer(Request $request, string $id): JsonResponse
    {
        $offer = OfferLetter::find($id);
        if (!$offer) {
            return response()->json(['message' => 'OFFER_NOT_FOUND'], 404);
        }

        if (!$this->isAuthorizedForApplicationOrTenant($request, $offer->tenant_id, $offer->application_id)) {
            return response()->json(['message' => 'Authorization or valid trackingToken required'], 401);
        }

        $offer->update([
            'signature_status' => 'SIGNED',
            'signed_at' => now(),
            'signature_hash' => (string) Str::uuid(),
        ]);

        AuditService::record([
            'tenantId' => $offer->tenant_id,
            'action' => 'OFFER_LETTER_SIGNED',
            'resourceType' => 'OfferLetter',
            'resourceId' => $id,
        ]);

        return response()->json($offer);
    }
}
