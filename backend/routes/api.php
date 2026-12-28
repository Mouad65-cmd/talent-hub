<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\ApplicationsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CandidatesController;
use App\Http\Controllers\Api\InterviewsController;
use App\Http\Controllers\Api\JobsController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Health
    Route::get('health', [AdminController::class, 'health']);

    // Auth (public)
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('auth/refresh', [AuthController::class, 'refresh'])->middleware('throttle:login');
    Route::post('auth/logout', [AuthController::class, 'logout']);

    // Public Career Site & Application Tracking
    Route::get('public/careers/{tenantSlug}', [JobsController::class, 'getCareerSite']);
    Route::get('public/careers/{tenantSlug}/jobs/{jobSlug}', [JobsController::class, 'getCareerJob']);
    Route::get('public/careers/{tenantSlug}/feed.json', [JobsController::class, 'feedJson']);
    Route::get('public/careers/{tenantSlug}/feed.xml', [JobsController::class, 'feedXml']);
    Route::post('public/careers/{tenantSlug}/jobs/{jobId}/apply', [ApplicationsController::class, 'applyPublic'])->middleware('throttle:public-apply');
    Route::get('public/applications/track/{trackingToken}', [ApplicationsController::class, 'trackPublic']);
    Route::patch('public/applications/track/{trackingToken}/profile', [ApplicationsController::class, 'updatePublicProfile']);
    Route::post('public/applications/track/{trackingToken}/messages', [ApplicationsController::class, 'sendPublicMessage']);
    Route::post('public/applications/track/{trackingToken}/anonymize', [ApplicationsController::class, 'anonymizePublic']);
    Route::post('public/applications/track/{trackingToken}/interviews/{interviewId}/confirm', [ApplicationsController::class, 'confirmPublicSlot']);

    // Test submission & offer signing (protected inside controller via JWT or valid application trackingToken)
    Route::post('tests/{testId}/submit', [InterviewsController::class, 'submitTest']);
    Route::post('offers/{id}/sign', [InterviewsController::class, 'signOffer']);

    // Authenticated routes
    Route::middleware(['jwt.auth'])->group(function () {
        Route::get('auth/me', [AuthController::class, 'me']);

        // Jobs
        Route::get('jobs', [JobsController::class, 'index']);
        Route::post('jobs', [JobsController::class, 'store'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::patch('jobs/{id}', [JobsController::class, 'update'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('jobs/{id}/submit-approval', [JobsController::class, 'submitApproval'])->middleware('role:RECRUITER,AGENCY,TENANT_ADMIN');
        Route::post('jobs/{id}/publish', [JobsController::class, 'publish'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('jobs/{id}/approve', [JobsController::class, 'approve'])->middleware('role:MANAGER,TENANT_ADMIN');
        Route::post('jobs/{id}/duplicate', [JobsController::class, 'duplicate'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('jobs/{id}/close', [JobsController::class, 'close'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('jobs/{id}/archive', [JobsController::class, 'archive'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('jobs/{id}/republish', [JobsController::class, 'republish'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');

        // Candidates
        Route::get('candidates/search', [CandidatesController::class, 'search']);
        Route::get('candidates/duplicates', [CandidatesController::class, 'listDuplicates']);
        Route::post('candidates/merge', [CandidatesController::class, 'merge'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('candidates/{id}/unmerge', [CandidatesController::class, 'unmerge'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::patch('candidates/{id}/talent-pool', [CandidatesController::class, 'updateTalentPool'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::get('candidates/{id}/export', [CandidatesController::class, 'exportData']);
        Route::post('candidates/{id}/share-with-client', [CandidatesController::class, 'shareWithClient'])->middleware('role:AGENCY,TENANT_ADMIN');

        // Applications
        Route::get('applications', [ApplicationsController::class, 'index']);
        Route::get('applications/{id}', [ApplicationsController::class, 'show']);
        Route::post('applications/{id}/transition', [ApplicationsController::class, 'transition'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('applications/bulk-transition', [ApplicationsController::class, 'bulkTransition'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('applications/{id}/validate-eliminatory', [ApplicationsController::class, 'validateEliminatory'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');
        Route::post('applications/{id}/score/override', [ApplicationsController::class, 'overrideScore'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,AGENCY');
        Route::post('applications/{id}/notes', [ApplicationsController::class, 'addNote']);
        Route::post('applications/{id}/cv-download-url', [ApplicationsController::class, 'getDownloadUrl']);
        Route::get('files/download', [ApplicationsController::class, 'downloadLocal']);

        // Interviews, Evaluations, Tests, Offers
        Route::get('interviews', [InterviewsController::class, 'index'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('interviews/available-slots', [InterviewsController::class, 'availableSlots'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('interviews', [InterviewsController::class, 'createInterview'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('interviews/{id}/confirm', [InterviewsController::class, 'confirmSlot']);
        Route::post('interviews/calendar-sync', [InterviewsController::class, 'calendarSync'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('evaluations', [InterviewsController::class, 'submitEvaluation'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::get('evaluations/{applicationId}', [InterviewsController::class, 'getEvaluations'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::get('tests', [InterviewsController::class, 'listTests'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('tests', [InterviewsController::class, 'createTest'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN');
        Route::post('tests/submissions/{submissionId}/grade', [InterviewsController::class, 'gradeTestManual'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,AGENCY');
        Route::get('offers', [InterviewsController::class, 'listOffers'])->middleware('role:RECRUITER,MANAGER,AGENCY,TENANT_ADMIN');
        Route::post('offers', [InterviewsController::class, 'createOffer'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY');

        // Admin
        Route::get('admin/analytics', [AdminController::class, 'analytics'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,SERVICE_ADMIN,AGENCY');
        Route::get('admin/fairness-report', [AdminController::class, 'fairnessReport'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,SERVICE_ADMIN,AGENCY');
        Route::get('admin/audit-logs', [AdminController::class, 'auditLogs'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN,RECRUITER');
        Route::post('admin/gdpr/purge', [AdminController::class, 'gdprPurge'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN');
        Route::get('admin/tenant', [AdminController::class, 'getTenant']);
        Route::patch('admin/tenant', [AdminController::class, 'updateTenant'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN');
        Route::get('admin/users', [AdminController::class, 'listUsers'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN');
        Route::post('admin/users', [AdminController::class, 'createUser'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN');
        Route::patch('admin/users/{id}', [AdminController::class, 'updateUser'])->middleware('role:TENANT_ADMIN,SERVICE_ADMIN');
        Route::get('admin/messages', [AdminController::class, 'listMessages'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,AGENCY,SERVICE_ADMIN');
        Route::get('admin/message-templates', [AdminController::class, 'listTemplates'])->middleware('role:RECRUITER,MANAGER,TENANT_ADMIN,AGENCY,SERVICE_ADMIN');
        Route::post('admin/message-templates', [AdminController::class, 'createTemplate'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY,SERVICE_ADMIN');
        Route::post('admin/messages/send', [AdminController::class, 'sendMessage'])->middleware('role:RECRUITER,TENANT_ADMIN,AGENCY,SERVICE_ADMIN');
    });
});
