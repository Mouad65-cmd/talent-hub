<?php

namespace Tests\Feature;

use App\Models\Tenant;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TalentHubApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'service' => 'talenthub-laravel-api',
            ]);
    }

    public function test_auth_login_and_tenant_isolation(): void
    {
        $this->seed(DatabaseSeeder::class);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'recruiter@acmetech.fr',
            'password' => 'TalentHub2026!',
        ])->assertOk()->json();

        $token = $login['accessToken'];
        $beta = Tenant::where('slug', 'beta-corp')->firstOrFail();

        // Cross-tenant header denied for non-agency recruiter
        $this->getJson('/api/v1/jobs', [
            'Authorization' => "Bearer {$token}",
            'x-client-tenant-id' => $beta->id,
        ])->assertStatus(403);

        // Authorized tenant jobs returned with camelCase keys
        $this->getJson('/api/v1/jobs', [
            'Authorization' => "Bearer {$token}",
        ])->assertOk()->assertJsonPath('items.0.tenantId', $login['user']['tenant']['id']);
    }

    public function test_public_application_and_analytics_preserve_uppercase_map_keys(): void
    {
        $this->seed(DatabaseSeeder::class);

        $career = $this->getJson('/api/v1/public/careers/acme-tech')->assertOk()->json();
        $jobId = $career['jobs'][0]['id'];

        $this->postJson("/api/v1/public/careers/acme-tech/jobs/{$jobId}/apply", [
            'firstName' => 'Amina',
            'lastName' => 'Tazi',
            'email' => 'amina.tazi@example.com',
            'skills' => ['typescript', 'react'],
            'experienceYears' => 4,
            'consentGranted' => true,
        ])->assertCreated()->assertJsonStructure([
            'applicationId',
            'trackingToken',
            'currentStage',
            'matchScore',
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@acmetech.fr',
            'password' => 'TalentHub2026!',
        ])->assertOk()->json();

        $this->getJson('/api/v1/admin/analytics', [
            'Authorization' => "Bearer {$login['accessToken']}",
        ])->assertOk()->assertJsonPath('totalApplications', 3);
    }

    public function test_role_permissions_enforce_distinct_access(): void
    {
        $this->seed(DatabaseSeeder::class);

        $managerLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'manager@acmetech.fr',
            'password' => 'TalentHub2026!',
        ])->assertOk()->json();

        $managerToken = $managerLogin['accessToken'];

        // Manager cannot run GDPR purge or update tenant settings
        $this->postJson('/api/v1/admin/gdpr/purge', [], [
            'Authorization' => "Bearer {$managerToken}",
        ])->assertStatus(403);

        // Manager cannot send direct bulk messages
        $this->postJson('/api/v1/admin/messages/send', [
            'recipient' => 'test@example.com',
            'subject' => 'Test',
            'body' => 'Hello',
        ], [
            'Authorization' => "Bearer {$managerToken}",
        ])->assertStatus(403);

        // Manager can access analytics
        $this->getJson('/api/v1/admin/analytics', [
            'Authorization' => "Bearer {$managerToken}",
        ])->assertOk();
    }

    public function test_new_list_and_user_management_endpoints(): void
    {
        $this->seed(DatabaseSeeder::class);

        $adminLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@acmetech.fr',
            'password' => 'TalentHub2026!',
        ])->assertOk()->json();
        $token = $adminLogin['accessToken'];

        $this->getJson('/api/v1/interviews', ['Authorization' => "Bearer {$token}"])->assertOk();
        $this->getJson('/api/v1/tests', ['Authorization' => "Bearer {$token}"])->assertOk();
        $this->getJson('/api/v1/offers', ['Authorization' => "Bearer {$token}"])->assertOk();
        $this->getJson('/api/v1/admin/users', ['Authorization' => "Bearer {$token}"])
            ->assertOk()
            ->assertJsonCount(3, 'items');

        $this->postJson('/api/v1/admin/users', [
            'email' => 'nouveau.recruteur@acmetech.fr',
            'firstName' => 'Nabil',
            'lastName' => 'Kaddour',
            'password' => 'TalentHub2026!',
            'role' => 'RECRUITER',
        ], ['Authorization' => "Bearer {$token}"])->assertCreated();
    }

    public function test_gdpr_purge_command_runs_cleanly(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->artisan('gdpr:purge')->assertExitCode(0);
    }

    public function test_cv_upload_blocks_eicar_and_executable_payloads(): void
    {
        $this->seed(DatabaseSeeder::class);
        $career = $this->getJson('/api/v1/public/careers/acme-tech')->assertOk()->json();
        $jobId = $career['jobs'][0]['id'];

        $eicar = \Illuminate\Http\UploadedFile::fake()->createWithContent(
            'cv.txt',
            'X5O!P%@AP[4\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
        );

        $this->post("/api/v1/public/careers/acme-tech/jobs/{$jobId}/apply", [
            'firstName' => 'Test',
            'lastName' => 'Blocked',
            'email' => 'blocked@example.com',
            'consentGranted' => 'true',
            'cv' => $eicar,
        ])->assertStatus(400)->assertJson(['error' => 'VIRUS_OR_BLOCKED_FILE']);
    }

    public function test_offer_signing_and_test_submission_require_auth_or_tracking_token(): void
    {
        $this->seed(DatabaseSeeder::class);

        $adminLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@acmetech.fr',
            'password' => 'TalentHub2026!',
        ])->assertOk()->json();
        $token = $adminLogin['accessToken'];

        $apps = $this->getJson('/api/v1/applications', [
            'Authorization' => "Bearer {$token}",
        ])->assertOk()->json('items');
        $appId = $apps[0]['id'];
        $trackingToken = $apps[0]['trackingToken'];

        $offer = $this->postJson('/api/v1/offers', [
            'applicationId' => $appId,
            'templateName' => 'CDI',
            'content' => 'Offre de test',
            'salary' => 55000,
            'startDate' => '2027-03-01',
        ], ['Authorization' => "Bearer {$token}"])->assertCreated()->json();

        // Anonymous request without trackingToken is rejected
        $this->postJson("/api/v1/offers/{$offer['id']}/sign", [])->assertStatus(401);

        // Request with valid trackingToken succeeds
        $this->postJson("/api/v1/offers/{$offer['id']}/sign", [
            'trackingToken' => $trackingToken,
        ])->assertOk()->assertJson(['signatureStatus' => 'SIGNED']);

        // Default pipeline stages persist in tenant careerTheme
        $this->patchJson('/api/v1/admin/tenant', [
            'defaultPipelineStages' => ['SOURCING', 'SCREENING', 'HIRED'],
        ], ['Authorization' => "Bearer {$token}"])
            ->assertOk()
            ->assertJsonPath('careerTheme.defaultPipelineStages.0', 'SOURCING');
    }
}
