<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('type')->default('ENTERPRISE');
            $table->string('plan')->default('PRO');
            $table->string('career_domain')->nullable()->unique();
            $table->jsonb('career_theme')->default('{}');
            $table->jsonb('languages')->default('["fr","en"]');
            $table->integer('retention_days')->default(730);
            $table->integer('quota_offers')->default(50);
            $table->integer('quota_users')->default(25);
            $table->integer('quota_applications')->default(10000);
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('agency_client_access', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('agency_tenant_id');
            $table->uuid('client_tenant_id');
            $table->boolean('active')->default(true);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('agency_tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('client_tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->unique(['agency_tenant_id', 'client_tenant_id']);
        });

        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->string('email')->index();
            $table->string('password_hash');
            $table->string('first_name');
            $table->string('last_name');
            $table->string('role')->default('RECRUITER');
            $table->string('locale')->default('fr');
            $table->string('timezone')->default('Europe/Paris');
            $table->boolean('active')->default(true);
            $table->integer('failed_login_attempts')->default(0);
            $table->timestamp('locked_until')->nullable();
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->unique(['tenant_id', 'email']);
        });

        Schema::create('refresh_tokens', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('user_id');
            $table->string('token_hash')->unique();
            $table->timestamp('expires_at');
            $table->timestamp('revoked_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('job_offers', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->string('title');
            $table->string('slug');
            $table->text('description');
            $table->string('location');
            $table->string('remote_policy')->default('HYBRID');
            $table->string('contract_type')->default('CDI');
            $table->integer('salary_min')->nullable();
            $table->integer('salary_max')->nullable();
            $table->string('currency')->default('EUR');
            $table->jsonb('required_skills')->default('[]');
            $table->jsonb('eliminatory_criteria')->default('[]');
            $table->jsonb('weighted_criteria')->default('[]');
            $table->jsonb('screening_questions')->default('[]');
            $table->jsonb('pipeline_stages')->default('["SOURCING","SCREENING","TEST","INTERVIEW","OFFER","HIRED"]');
            $table->string('status')->default('DRAFT');
            $table->jsonb('approval_flow')->default('[]');
            $table->jsonb('approval_history')->default('[]');
            $table->jsonb('channels')->default('["CAREER_SITE"]');
            $table->timestamp('closes_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->uuid('created_by_id');
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('created_by_id')->references('id')->on('users');
            $table->unique(['tenant_id', 'slug']);
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('candidates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->string('first_name');
            $table->string('last_name');
            $table->string('location')->nullable();
            $table->string('availability')->nullable();
            $table->float('experience_years')->default(0);
            $table->string('seniority_level')->nullable();
            $table->text('summary')->nullable();
            $table->jsonb('normalized_skills')->default('[]');
            $table->jsonb('languages')->default('[]');
            $table->string('cv_file_key')->nullable();
            $table->text('cv_text')->nullable();
            $table->jsonb('parsed_data')->default('{}');
            $table->string('dedup_fingerprint')->nullable();
            $table->uuid('merged_into_id')->nullable();
            $table->timestamp('anonymized_at')->nullable();
            $table->timestamp('retention_expires_at')->nullable();
            $table->jsonb('talent_pool_tags')->default('[]');
            $table->text('encrypted_sensitive_data')->nullable();
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->index(['tenant_id', 'email']);
            $table->index(['tenant_id', 'dedup_fingerprint']);
            $table->index(['tenant_id', 'retention_expires_at']);
        });

        Schema::create('candidate_consents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('candidate_id');
            $table->string('purpose');
            $table->uuid('target_tenant_id')->nullable();
            $table->boolean('granted')->default(true);
            $table->timestamp('granted_at')->useCurrent();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamp('expires_at')->nullable();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('candidate_id')->references('id')->on('candidates')->cascadeOnDelete();
            $table->index(['tenant_id', 'candidate_id']);
        });

        Schema::create('applications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('job_offer_id');
            $table->uuid('candidate_id');
            $table->string('source')->default('CAREER_SITE');
            $table->string('tracking_token')->unique();
            $table->string('current_stage')->default('SOURCING');
            $table->string('status')->default('ACTIVE');
            $table->jsonb('answers')->default('{}');
            $table->string('rejection_reason')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->boolean('eliminatory_flagged')->default(false);
            $table->string('eliminatory_reason')->nullable();
            $table->boolean('eliminatory_validated_by_recruiter')->default(false);
            $table->timestamp('stage_entered_at')->useCurrent();
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->foreign('job_offer_id')->references('id')->on('job_offers')->cascadeOnDelete();
            $table->foreign('candidate_id')->references('id')->on('candidates')->cascadeOnDelete();
            $table->index(['tenant_id', 'job_offer_id', 'current_stage']);
            $table->index(['tenant_id', 'candidate_id']);
        });

        Schema::create('application_transitions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->string('from_stage');
            $table->string('to_stage');
            $table->uuid('actor_id')->nullable();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->index(['tenant_id', 'application_id']);
        });

        Schema::create('application_notes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->uuid('author_id');
            $table->text('content');
            $table->jsonb('mentions')->default('[]');
            $table->jsonb('attachments')->default('[]');
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->foreign('author_id')->references('id')->on('users');
            $table->index(['tenant_id', 'application_id']);
        });

        Schema::create('match_scores', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->float('global_score');
            $table->jsonb('criteria_breakdown');
            $table->jsonb('satisfied_criteria')->default('[]');
            $table->jsonb('missing_criteria')->default('[]');
            $table->float('recruiter_override_score')->nullable();
            $table->string('recruiter_override_reason')->nullable();
            $table->string('model_version')->default('v1.0-weighted-explainable');
            $table->timestamp('calculated_at')->useCurrent();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->index(['tenant_id', 'application_id']);
            $table->index(['tenant_id', 'global_score']);
        });

        Schema::create('interviews', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->string('stage');
            $table->string('title');
            $table->integer('duration_minutes')->default(45);
            $table->string('timezone')->default('Europe/Paris');
            $table->string('status')->default('PROPOSED');
            $table->string('video_link')->nullable();
            $table->string('video_provider')->default('TALENTHUB_JITSI');
            $table->timestamp('confirmed_start_at')->nullable();
            $table->timestamp('confirmed_end_at')->nullable();
            $table->uuid('created_by_id');
            $table->timestamps();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->index(['tenant_id', 'application_id']);
        });

        Schema::create('interview_participants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('interview_id');
            $table->uuid('user_id')->nullable();
            $table->string('email');
            $table->string('name');
            $table->boolean('is_mandatory')->default(true);
            $table->string('external_calendar_type')->default('INTERNAL');
            $table->jsonb('external_busy_slots')->default('[]');
            $table->timestamp('last_synced_at')->nullable();

            $table->foreign('interview_id')->references('id')->on('interviews')->cascadeOnDelete();
        });

        Schema::create('interview_slots', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('interview_id');
            $table->timestamp('start_at');
            $table->timestamp('end_at');
            $table->boolean('is_selected')->default(false);
            $table->boolean('conflict_detected')->default(false);

            $table->foreign('interview_id')->references('id')->on('interviews')->cascadeOnDelete();
        });

        Schema::create('evaluations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->uuid('interview_id')->nullable();
            $table->string('stage');
            $table->uuid('evaluator_id');
            $table->jsonb('criteria_scores');
            $table->float('weighted_total');
            $table->text('comment');
            $table->string('recommendation');
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->foreign('interview_id')->references('id')->on('interviews')->nullOnDelete();
            $table->foreign('evaluator_id')->references('id')->on('users');
            $table->unique(['application_id', 'stage', 'evaluator_id']);
            $table->index(['tenant_id', 'application_id', 'stage']);
        });

        Schema::create('online_tests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('job_offer_id');
            $table->string('title');
            $table->integer('duration_minutes')->default(30);
            $table->jsonb('questions');
            $table->float('passing_score')->default(60);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('job_offer_id')->references('id')->on('job_offers')->cascadeOnDelete();
        });

        Schema::create('test_submissions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('test_id');
            $table->uuid('application_id');
            $table->timestamp('started_at')->useCurrent();
            $table->timestamp('submitted_at')->nullable();
            $table->jsonb('answers')->default('{}');
            $table->float('auto_score')->nullable();
            $table->float('manual_score')->nullable();
            $table->float('final_score')->nullable();
            $table->uuid('graded_by_id')->nullable();

            $table->foreign('test_id')->references('id')->on('online_tests')->cascadeOnDelete();
            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
            $table->unique(['test_id', 'application_id']);
        });

        Schema::create('offer_letters', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id');
            $table->string('template_name');
            $table->text('content');
            $table->integer('salary');
            $table->timestamp('start_date');
            $table->string('signature_status')->default('DRAFT');
            $table->timestamp('signed_at')->nullable();
            $table->string('signature_hash')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('application_id')->references('id')->on('applications')->cascadeOnDelete();
        });

        Schema::create('message_templates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->string('name');
            $table->string('subject');
            $table->text('body');
            $table->jsonb('variables')->default('[]');
            $table->string('channel')->default('EMAIL');
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
        });

        Schema::create('message_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('application_id')->nullable();
            $table->uuid('candidate_id')->nullable();
            $table->uuid('template_id')->nullable();
            $table->string('channel')->default('EMAIL');
            $table->string('recipient');
            $table->string('subject');
            $table->text('rendered_content');
            $table->string('status')->default('SENT');
            $table->timestamp('sent_at')->useCurrent();

            $table->index(['tenant_id', 'application_id']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->uuid('actor_id')->nullable();
            $table->string('actor_role')->nullable();
            $table->string('action');
            $table->string('resource_type');
            $table->string('resource_id')->nullable();
            $table->jsonb('metadata')->default('{}');
            $table->string('ip_address')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->index(['tenant_id', 'created_at']);
            $table->index(['tenant_id', 'resource_type', 'resource_id']);
        });

        Schema::create('aggregated_stats', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->string('period');
            $table->uuid('job_offer_id')->nullable();
            $table->integer('total_applications')->default(0);
            $table->integer('hired_count')->default(0);
            $table->integer('rejected_count')->default(0);
            $table->float('avg_time_to_hire_days')->default(0);
            $table->jsonb('source_counts')->default('{}');
            $table->jsonb('stage_counts')->default('{}');
            $table->timestamp('updated_at')->useCurrent();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            $table->unique(['tenant_id', 'period', 'job_offer_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aggregated_stats');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('message_logs');
        Schema::dropIfExists('message_templates');
        Schema::dropIfExists('offer_letters');
        Schema::dropIfExists('test_submissions');
        Schema::dropIfExists('online_tests');
        Schema::dropIfExists('evaluations');
        Schema::dropIfExists('interview_slots');
        Schema::dropIfExists('interview_participants');
        Schema::dropIfExists('interviews');
        Schema::dropIfExists('match_scores');
        Schema::dropIfExists('application_notes');
        Schema::dropIfExists('application_transitions');
        Schema::dropIfExists('applications');
        Schema::dropIfExists('candidate_consents');
        Schema::dropIfExists('candidates');
        Schema::dropIfExists('job_offers');
        Schema::dropIfExists('refresh_tokens');
        Schema::dropIfExists('users');
        Schema::dropIfExists('agency_client_access');
        Schema::dropIfExists('tenants');
    }
};
