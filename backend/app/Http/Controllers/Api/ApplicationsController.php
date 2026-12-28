<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationNote;
use App\Models\ApplicationTransition;
use App\Models\Candidate;
use App\Models\CandidateConsent;
use App\Models\JobOffer;
use App\Models\MatchScore;
use App\Models\Tenant;
use App\Services\AuditService;
use App\Services\CvParserService;
use App\Services\DedupService;
use App\Services\JwtService;
use App\Services\MatchingEngineService;
use App\Services\MessagingService;
use App\Services\S3StorageService;
use App\Services\SearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class ApplicationsController extends Controller
{
    public function applyPublic(Request $request, string $tenantSlug, string $jobId): JsonResponse
    {
        $tenant = Tenant::where('slug', $tenantSlug)->first();
        if (!$tenant || !$tenant->active) {
            return response()->json(['message' => 'TENANT_NOT_FOUND'], 404);
        }

        $job = JobOffer::where('id', $jobId)
            ->where('tenant_id', $tenant->id)
            ->where('status', 'PUBLISHED')
            ->first();
        if (!$job) {
            return response()->json(['message' => 'JOB_NOT_FOUND'], 404);
        }

        $cvFileKey = null;
        $parsedCV = CvParserService::extractStructuredFieldsFromText('');

        if ($request->hasFile('cv')) {
            $file = $request->file('cv');
            $origName = $file->getClientOriginalName();
            $ext = strtolower($file->getClientOriginalExtension());
            if (!in_array($ext, ['pdf', 'doc', 'docx', 'txt'], true)) {
                return response()->json(['error' => 'VIRUS_OR_BLOCKED_FILE', 'message' => 'Unsupported file extension'], 400);
            }
            $content = file_get_contents($file->getRealPath());
            if ($content === false || strlen($content) > 10 * 1024 * 1024) {
                return response()->json(['error' => 'FILE_TOO_LARGE', 'message' => 'CV exceeds maximum size (10 MB)'], 400);
            }
            if (
                str_contains($content, 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE') ||
                str_starts_with($content, 'MZ') ||
                str_starts_with($content, "\x7fELF") ||
                str_starts_with($content, '#!')
            ) {
                return response()->json(['error' => 'VIRUS_OR_BLOCKED_FILE', 'message' => 'Malicious or executable file blocked'], 400);
            }
            $safeName = preg_replace('/[^a-zA-Z0-9._-]/', '_', $origName);
            $safeKey = "{$tenant->id}/" . Str::uuid() . "-{$safeName}";
            S3StorageService::uploadObject($safeKey, $content, $file->getMimeType() ?? 'application/octet-stream');
            $cvFileKey = $safeKey;
            $parsedCV = CvParserService::parseBuffer($content, $file->getMimeType() ?? '', $origName);
        }

        $cvTextInput = (string) $request->input('cvText', '');
        if ($cvTextInput !== '' && empty($parsedCV['rawText'])) {
            $parsedCV = CvParserService::extractStructuredFieldsFromText($cvTextInput);
        }

        $firstName = (string) ($request->input('firstName') ?: ($parsedCV['firstName'] ?? 'Candidat'));
        $lastName = (string) ($request->input('lastName') ?: ($parsedCV['lastName'] ?? 'Inconnu'));
        $email = strtolower(trim((string) ($request->input('email') ?: ($parsedCV['email'] ?? ''))));
        $phone = $request->input('phone') ?: ($parsedCV['phone'] ?? null);
        $location = $request->input('location') ?: ($parsedCV['location'] ?? null);
        $source = (string) $request->input('source', 'CAREER_SITE');
        $consentGranted = $request->input('consentGranted', true);
        if ($consentGranted === false || $consentGranted === 'false' || $consentGranted === '0') {
            return response()->json(['message' => 'GDPR consent is required'], 400);
        }
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['message' => 'Valid email is required'], 400);
        }
        if (Application::where('tenant_id', $tenant->id)->count() >= $tenant->quota_applications) {
            return response()->json(['message' => 'Application quota reached'], 402);
        }

        $rawSkills = $request->input('skills');
        $skillsInput = is_array($rawSkills) ? $rawSkills : (is_string($rawSkills) ? array_filter(array_map('trim', explode(',', $rawSkills))) : []);
        $rawLangs = $request->input('languages');
        $langsInput = is_array($rawLangs) ? $rawLangs : (is_string($rawLangs) ? array_filter(array_map('trim', explode(',', $rawLangs))) : []);

        $expInput = $request->input('experienceYears');
        $experienceYears = is_numeric($expInput) ? (float) $expInput : (float) ($parsedCV['experienceYears'] ?? 0);

        $normalizedSkills = array_values(array_unique(array_merge(
            $parsedCV['normalizedSkills'] ?? [],
            array_map([CvParserService::class, 'normalizeSkill'], $skillsInput)
        )));
        $languages = array_values(array_unique(array_merge(
            $parsedCV['languages'] ?? [],
            array_map(fn ($l) => strtolower(trim($l)), $langsInput)
        )));

        $dup = DedupService::findDuplicate($tenant->id, [
            'email' => $email,
            'phone' => $phone,
            'firstName' => $firstName,
            'lastName' => $lastName,
            'location' => $location,
        ]);

        $retentionExpiresAt = now()->addDays($tenant->retention_days);

        if ($dup) {
            $candidateId = $dup['candidateId'];
            $existingActive = Application::where('tenant_id', $tenant->id)
                ->where('job_offer_id', $job->id)
                ->where('candidate_id', $candidateId)
                ->where('status', 'ACTIVE')
                ->first();
            if ($existingActive) {
                return response()->json([
                    'error' => 'DUPLICATE_ACTIVE_APPLICATION',
                    'message' => 'An active application already exists for this job offer',
                    'trackingToken' => $existingActive->tracking_token,
                    'duplicateReason' => $dup['matchReason'],
                ], 409);
            }
        } else {
            $cand = Candidate::create([
                'tenant_id' => $tenant->id,
                'email' => $email,
                'phone' => $phone,
                'first_name' => $firstName,
                'last_name' => $lastName,
                'location' => $location,
                'experience_years' => $experienceYears,
                'normalized_skills' => $normalizedSkills,
                'languages' => $languages,
                'cv_file_key' => $cvFileKey,
                'cv_text' => ($parsedCV['rawText'] ?? '') ?: ($cvTextInput ?: null),
                'parsed_data' => $parsedCV,
                'dedup_fingerprint' => DedupService::computeFingerprint([
                    'firstName' => $firstName,
                    'lastName' => $lastName,
                    'email' => $email,
                    'phone' => $phone,
                    'location' => $location,
                ]),
                'retention_expires_at' => $retentionExpiresAt,
            ]);
            $candidateId = $cand->id;

            CandidateConsent::create([
                'tenant_id' => $tenant->id,
                'candidate_id' => $candidateId,
                'purpose' => 'RECRUITMENT',
                'granted' => true,
                'granted_at' => now(),
                'expires_at' => $retentionExpiresAt,
            ]);

            SearchService::indexCandidate([
                'id' => $cand->id,
                'tenantId' => $tenant->id,
                'firstName' => $cand->first_name,
                'lastName' => $cand->last_name,
                'email' => $cand->email,
                'location' => $cand->location,
                'experienceYears' => $cand->experience_years,
                'normalizedSkills' => $cand->normalized_skills,
                'talentPoolTags' => $cand->talent_pool_tags,
                'cvText' => $cand->cv_text,
            ]);
        }

        $stages = $job->pipeline_stages ?: ['SOURCING'];
        $initialStage = $stages[0] ?? 'SOURCING';
        $trackingToken = (string) Str::uuid();

        $match = MatchingEngineService::computeMatchScore(
            compact('normalizedSkills', 'experienceYears', 'location', 'languages'),
            [
                'requiredSkills' => $job->required_skills ?? [],
                'eliminatoryCriteria' => $job->eliminatory_criteria ?? [],
                'weightedCriteria' => $job->weighted_criteria ?? [],
                'location' => $job->location,
                'remotePolicy' => $job->remote_policy,
                'salaryMin' => $job->salary_min,
                'salaryMax' => $job->salary_max,
            ]
        );

        $answers = $request->input('answers', []);
        if (is_string($answers)) {
            $decoded = json_decode($answers, true);
            $answers = is_array($decoded) ? $decoded : [];
        }

        $application = Application::create([
            'tenant_id' => $tenant->id,
            'job_offer_id' => $job->id,
            'candidate_id' => $candidateId,
            'source' => $source,
            'tracking_token' => $trackingToken,
            'current_stage' => $initialStage,
            'status' => 'ACTIVE',
            'answers' => is_array($answers) ? $answers : [],
            'eliminatory_flagged' => $match['eliminatoryFlagged'],
            'eliminatory_reason' => implode('; ', $match['eliminatoryReasons']) ?: null,
            'stage_entered_at' => now(),
        ]);

        MatchScore::create([
            'tenant_id' => $tenant->id,
            'application_id' => $application->id,
            'global_score' => $match['globalScore'],
            'criteria_breakdown' => $match['criteriaBreakdown'],
            'satisfied_criteria' => $match['satisfiedCriteria'],
            'missing_criteria' => $match['missingCriteria'],
            'model_version' => $match['modelVersion'],
            'calculated_at' => now(),
        ]);

        ApplicationTransition::create([
            'tenant_id' => $tenant->id,
            'application_id' => $application->id,
            'from_stage' => 'NONE',
            'to_stage' => $initialStage,
            'note' => "Candidature soumise via {$source}",
            'created_at' => now(),
        ]);

        MessagingService::sendCandidateMessage([
            'tenantId' => $tenant->id,
            'applicationId' => $application->id,
            'candidateId' => $candidateId,
            'recipient' => $email,
            'subject' => "Candidature reçue - {$job->title}",
            'body' => "Bonjour {{firstName}}, votre candidature pour le poste {$job->title} a bien été enregistrée. Lien de suivi : {{trackingToken}}",
            'variables' => ['firstName' => $firstName, 'trackingToken' => $trackingToken],
        ]);

        return response()->json([
            'applicationId' => $application->id,
            'trackingToken' => $trackingToken,
            'currentStage' => $application->current_stage,
            'matchScore' => $match['globalScore'],
            'duplicateDetected' => (bool) $dup,
        ], 201);
    }

    public function trackPublic(string $trackingToken): JsonResponse
    {
        $application = Application::where('tracking_token', $trackingToken)
            ->with([
                'jobOffer:id,title,location,contract_type,pipeline_stages',
                'candidate:id,first_name,last_name,email,phone,location,availability,cv_text,normalized_skills,retention_expires_at,anonymized_at',
                'candidate.consents:id,candidate_id,purpose,granted,revoked_at',
                'transitions' => fn ($q) => $q->orderBy('created_at')->select(['id', 'application_id', 'from_stage', 'to_stage', 'note', 'created_at']),
                'interviews' => fn ($q) => $q->whereIn('status', ['PROPOSED', 'CONFIRMED'])->with('slots'),
            ])
            ->first();

        if (!$application) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $messages = \App\Models\MessageLog::where('application_id', $application->id)
            ->orderBy('sent_at')
            ->get();

        $payload = $application->toArray();
        $payload['messages'] = $messages->map(fn ($m) => $m->toArray())->all();

        return response()->json($payload);
    }

    public function updatePublicProfile(Request $request, string $trackingToken): JsonResponse
    {
        $application = Application::where('tracking_token', $trackingToken)->with('candidate')->first();
        if (!$application || !$application->candidate) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $cand = $application->candidate;
        $patch = [];
        foreach (['firstName' => 'first_name', 'lastName' => 'last_name', 'location' => 'location', 'availability' => 'availability', 'cvText' => 'cv_text'] as $in => $col) {
            if ($request->has($in)) {
                $patch[$col] = $request->input($in);
            }
        }
        if (!empty($patch)) {
            $cand->update($patch);
            SearchService::indexCandidateFromModel($cand->fresh());
        }

        if ($request->has('consents') && is_array($request->input('consents'))) {
            $consents = $request->input('consents');
            foreach (['talentPool' => 'TALENT_POOL', 'agencyShare' => 'AGENCY_SHARE'] as $key => $purpose) {
                if (array_key_exists($key, $consents)) {
                    $granted = (bool) $consents[$key];
                    CandidateConsent::updateOrCreate(
                        ['tenant_id' => $application->tenant_id, 'candidate_id' => $cand->id, 'purpose' => $purpose],
                        ['granted' => $granted, 'granted_at' => now(), 'revoked_at' => $granted ? null : now()]
                    );
                }
            }
        }

        return response()->json(['ok' => true, 'candidate' => $cand->fresh('consents')]);
    }

    public function sendPublicMessage(Request $request, string $trackingToken): JsonResponse
    {
        $application = Application::where('tracking_token', $trackingToken)->with(['candidate', 'jobOffer'])->first();
        if (!$application || !$application->candidate) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $body = trim((string) $request->input('body', ''));
        if ($body === '') {
            return response()->json(['message' => 'Message body required'], 400);
        }

        $msg = MessagingService::sendCandidateMessage([
            'tenantId' => $application->tenant_id,
            'applicationId' => $application->id,
            'candidateId' => $application->candidate_id,
            'channel' => 'PORTAL',
            'recipient' => 'recruiter@' . ($application->tenant->slug ?? 'talenthub') . '.fr',
            'subject' => 'Re: ' . ($application->jobOffer->title ?? 'Candidature'),
            'body' => $body,
        ]);

        return response()->json($msg, 201);
    }

    public function anonymizePublic(string $trackingToken): JsonResponse
    {
        $application = Application::where('tracking_token', $trackingToken)->with('candidate')->first();
        if (!$application || !$application->candidate) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $cand = $application->candidate;
        $anonToken = substr(hash('sha256', $cand->id), 0, 10);
        $cand->update([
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
            'anonymized_at' => now(),
        ]);

        CandidateConsent::where('candidate_id', $cand->id)
            ->where('tenant_id', $application->tenant_id)
            ->update(['granted' => false, 'revoked_at' => now()]);

        SearchService::deleteCandidate($application->tenant_id, $cand->id);

        AuditService::record([
            'tenantId' => $application->tenant_id,
            'action' => 'CANDIDATE_SELF_ANONYMIZED',
            'resourceType' => 'Candidate',
            'resourceId' => $cand->id,
        ]);

        return response()->json(['anonymized' => true, 'candidate' => $cand]);
    }

    public function confirmPublicSlot(Request $request, string $trackingToken, string $interviewId): JsonResponse
    {
        $application = Application::where('tracking_token', $trackingToken)->first();
        if (!$application) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $interview = \App\Models\Interview::where('id', $interviewId)
            ->where('application_id', $application->id)
            ->with(['participants', 'slots'])
            ->first();
        if (!$interview) {
            return response()->json(['message' => 'INTERVIEW_NOT_FOUND'], 404);
        }

        $slot = $interview->slots->firstWhere('id', $request->input('slotId'));
        if (!$slot) {
            return response()->json(['message' => 'SLOT_NOT_FOUND'], 404);
        }

        $avail = \App\Services\CalendarSyncService::checkMandatoryAvailability(
            $application->tenant_id,
            $interview->participants,
            $slot->start_at,
            $slot->end_at,
            $interview->id
        );
        if (!$avail['available']) {
            $slot->update(['conflict_detected' => true]);
            return response()->json(['error' => 'PARTICIPANT_CONFLICT', 'conflicts' => $avail['conflicts']], 409);
        }

        $slot->update(['is_selected' => true]);
        $interview->update([
            'status' => 'CONFIRMED',
            'confirmed_start_at' => $slot->start_at,
            'confirmed_end_at' => $slot->end_at,
        ]);

        return response()->json($interview->load(['participants', 'slots']));
    }

    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $jobOfferId = $request->query('jobOfferId');
        $stage = $request->query('stage');
        $status = $request->query('status');
        $minScore = $request->query('minScore');
        $search = $request->query('search');
        $sortBy = $request->query('sortBy');

        $likeOp = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';

        $apps = Application::where('tenant_id', $tenantId)
            ->when($jobOfferId, fn ($q) => $q->where('job_offer_id', $jobOfferId))
            ->when($stage, fn ($q) => $q->where('current_stage', $stage))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, fn ($q) => $q->whereHas('candidate', fn ($c) =>
                $c->where('first_name', $likeOp, "%{$search}%")
                    ->orWhere('last_name', $likeOp, "%{$search}%")
                    ->orWhere('email', $likeOp, "%{$search}%")
            ))
            ->with([
                'candidate:id,first_name,last_name,email,location,experience_years,normalized_skills,anonymized_at',
                'jobOffer:id,title,pipeline_stages',
                'matchScores' => fn ($q) => $q->orderByDesc('calculated_at')->limit(1),
            ])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($a) => $a->toArray())
            ->all();

        if ($minScore !== null && $minScore !== '') {
            $min = (float) $minScore;
            $apps = array_values(array_filter($apps, function ($a) use ($min) {
                $ms = $a['matchScores'][0] ?? null;
                $score = $ms['recruiterOverrideScore'] ?? $ms['globalScore'] ?? 0;
                return $score >= $min;
            }));
        }

        if ($sortBy === 'score') {
            usort($apps, function ($a, $b) {
                $sa = $a['matchScores'][0]['recruiterOverrideScore'] ?? $a['matchScores'][0]['globalScore'] ?? 0;
                $sb = $b['matchScores'][0]['recruiterOverrideScore'] ?? $b['matchScores'][0]['globalScore'] ?? 0;
                return $sb <=> $sa;
            });
        }

        return response()->json(['items' => $apps]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        $app = Application::where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with([
                'candidate',
                'jobOffer',
                'matchScores' => fn ($q) => $q->orderByDesc('calculated_at')->limit(1),
                'transitions' => fn ($q) => $q->orderBy('created_at'),
                'notes' => fn ($q) => $q->with('author:id,first_name,last_name')->orderByDesc('created_at'),
                'interviews.participants',
                'interviews.slots',
            ])
            ->first();

        if (!$app) {
            return response()->json(['message' => 'Not found'], 404);
        }

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => 'APPLICATION_PROFILE_VIEWED',
            'resourceType' => 'Application',
            'resourceId' => $id,
        ]);

        return response()->json($app);
    }

    public function transition(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');

        $app = Application::where('id', $id)->where('tenant_id', $tenantId)
            ->with(['candidate', 'jobOffer'])
            ->first();
        if (!$app) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $prevStage = $app->current_stage;
        $nextStatus = $request->input('status') ?: $app->status;
        $nextStage = $request->input('toStage') ?: $app->current_stage;
        $rejReason = $nextStatus === 'REJECTED' ? ($request->input('rejectionReason') ?: 'NON_RETENU') : null;

        $app->update([
            'current_stage' => $nextStage,
            'status' => $nextStatus,
            'rejection_reason' => $rejReason,
            'rejected_at' => $nextStatus === 'REJECTED' ? now() : null,
            'stage_entered_at' => now(),
        ]);

        ApplicationTransition::create([
            'tenant_id' => $tenantId,
            'application_id' => $id,
            'from_stage' => $prevStage,
            'to_stage' => $nextStage,
            'actor_id' => $authUser->userId,
            'note' => $request->input('note') ?? ($nextStatus === 'REJECTED' ? "Refus: {$rejReason}" : null),
            'created_at' => now(),
        ]);

        if ($request->boolean('sendEmail') && $app->candidate->email && $nextStatus === 'REJECTED') {
            MessagingService::sendCandidateMessage([
                'tenantId' => $tenantId,
                'applicationId' => $id,
                'candidateId' => $app->candidate_id,
                'recipient' => $app->candidate->email,
                'subject' => "Mise à jour de votre candidature - {$app->jobOffer->title}",
                'body' => "Bonjour {{firstName}}, nous ne pouvons malheureusement pas retenir votre candidature pour {$app->jobOffer->title}.",
                'variables' => ['firstName' => $app->candidate->first_name],
            ]);
        }

        return response()->json($app);
    }

    public function bulkTransition(Request $request): JsonResponse
    {
        $ids = $request->input('applicationIds', []);
        $toStage = $request->input('toStage');
        if (empty($ids) || !$toStage) {
            return response()->json(['message' => 'applicationIds and toStage required'], 400);
        }

        $count = Application::whereIn('id', $ids)
            ->where('tenant_id', $request->attributes->get('effectiveTenantId'))
            ->update(['current_stage' => $toStage, 'stage_entered_at' => now()]);

        return response()->json(['updatedCount' => $count]);
    }

    public function validateEliminatory(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $app = Application::where('id', $id)->where('tenant_id', $tenantId)->first();
        if (!$app) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $confirmReject = (bool) $request->input('confirmReject');
        $app->update([
            'eliminatory_validated_by_recruiter' => true,
            'status' => $confirmReject ? 'REJECTED' : 'ACTIVE',
            'rejection_reason' => $confirmReject ? ($request->input('reason') ?: $app->eliminatory_reason ?: 'ELIMINATORY_CRITERION') : null,
            'rejected_at' => $confirmReject ? now() : null,
        ]);

        AuditService::record([
            'tenantId' => $tenantId,
            'actorId' => $authUser->userId,
            'actorRole' => $authUser->role,
            'action' => $confirmReject ? 'ELIMINATORY_REJECT_VALIDATED' : 'ELIMINATORY_WAIVED',
            'resourceType' => 'Application',
            'resourceId' => $id,
        ]);

        return response()->json($app);
    }

    public function overrideScore(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $latest = MatchScore::where('application_id', $id)
            ->where('tenant_id', $tenantId)
            ->orderByDesc('calculated_at')
            ->first();

        if (!$latest) {
            return response()->json(['message' => 'SCORE_NOT_FOUND'], 404);
        }

        $latest->update([
            'recruiter_override_score' => min(100, max(0, (float) $request->input('score'))),
            'recruiter_override_reason' => $request->input('reason') ?: 'Ajustement recruteur',
        ]);

        return response()->json($latest);
    }

    public function addNote(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $authUser = $request->attributes->get('authUser');
        $app = Application::where('id', $id)->where('tenant_id', $tenantId)->first();
        if (!$app) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $note = ApplicationNote::create([
            'tenant_id' => $tenantId,
            'application_id' => $id,
            'author_id' => $authUser->userId,
            'content' => $request->input('content') ?: '',
            'mentions' => $request->input('mentions') ?: [],
            'created_at' => now(),
        ]);
        $note->load('author:id,first_name,last_name');

        return response()->json($note, 201);
    }

    public function getDownloadUrl(Request $request, string $id): JsonResponse
    {
        $tenantId = $request->attributes->get('effectiveTenantId');
        $app = Application::where('id', $id)->where('tenant_id', $tenantId)
            ->with('candidate:id,cv_file_key')
            ->first();

        if (!$app || !$app->candidate?->cv_file_key) {
            return response()->json(['message' => 'CV_FILE_NOT_FOUND'], 404);
        }

        $s3Url = S3StorageService::createPresignedDownloadUrl($app->candidate->cv_file_key, 300);
        if ($s3Url) {
            return response()->json([
                'downloadUrl' => $s3Url,
                'storage' => 's3',
                'expiresInSeconds' => 300,
            ]);
        }

        $signed = JwtService::createSignedDownloadToken($tenantId, $app->candidate->cv_file_key, 300);
        return response()->json([
            'downloadUrl' => '/api/v1/files/download?token=' . urlencode($signed['token']),
            'storage' => 'local',
            'expiresAt' => $signed['expiresAt'],
        ]);
    }

    public function downloadLocal(Request $request): Response
    {
        $token = (string) $request->query('token', '');
        $check = JwtService::verifySignedDownloadToken($token, $request->attributes->get('effectiveTenantId'));
        if (!$check['valid'] || !$check['fileKey']) {
            return response()->json(['message' => 'INVALID_OR_EXPIRED_DOWNLOAD_TOKEN'], 403);
        }

        $content = S3StorageService::getObject($check['fileKey']);
        if ($content === null) {
            return response()->json(['message' => 'FILE_NOT_FOUND'], 404);
        }

        return response($content, 200)
            ->header('Content-Type', 'application/octet-stream');
    }
}
