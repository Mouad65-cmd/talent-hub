<?php

namespace Database\Seeders;

use App\Models\AgencyClientAccess;
use App\Models\Application;
use App\Models\ApplicationTransition;
use App\Models\Candidate;
use App\Models\CandidateConsent;
use App\Models\JobOffer;
use App\Models\MatchScore;
use App\Models\Tenant;
use App\Models\User;
use App\Services\DedupService;
use App\Services\MatchingEngineService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $passwordHash = Hash::make('TalentHub2026!');

        $acme = Tenant::firstOrCreate(
            ['slug' => 'acme-tech'],
            [
                'name' => 'Acme Tech',
                'type' => 'ENTERPRISE',
                'plan' => 'ENTERPRISE',
                'career_domain' => 'careers.acmetech.fr',
                'languages' => ['fr', 'en', 'ar'],
                'retention_days' => 730,
                'quota_offers' => 100,
            ]
        );

        $beta = Tenant::firstOrCreate(
            ['slug' => 'beta-corp'],
            [
                'name' => 'Beta Corp',
                'type' => 'ENTERPRISE',
                'plan' => 'PRO',
                'languages' => ['fr', 'en'],
                'retention_days' => 365,
            ]
        );

        $agency = Tenant::firstOrCreate(
            ['slug' => 'elite-agency'],
            [
                'name' => 'Elite Recrutement',
                'type' => 'AGENCY',
                'plan' => 'ENTERPRISE',
                'languages' => ['fr', 'en'],
            ]
        );

        AgencyClientAccess::firstOrCreate(
            ['agency_tenant_id' => $agency->id, 'client_tenant_id' => $acme->id],
            ['active' => true]
        );

        $recruiter = User::firstOrCreate(
            ['tenant_id' => $acme->id, 'email' => 'recruiter@acmetech.fr'],
            [
                'password_hash' => $passwordHash,
                'first_name' => 'Camille',
                'last_name' => 'Laurent',
                'role' => 'RECRUITER',
            ]
        );

        User::firstOrCreate(
            ['tenant_id' => $acme->id, 'email' => 'manager@acmetech.fr'],
            [
                'password_hash' => $passwordHash,
                'first_name' => 'Karim',
                'last_name' => 'Benali',
                'role' => 'MANAGER',
            ]
        );

        User::firstOrCreate(
            ['tenant_id' => $acme->id, 'email' => 'admin@acmetech.fr'],
            [
                'password_hash' => $passwordHash,
                'first_name' => 'Sophie',
                'last_name' => 'Martin',
                'role' => 'TENANT_ADMIN',
            ]
        );

        User::firstOrCreate(
            ['tenant_id' => $beta->id, 'email' => 'recruiter@betacorp.fr'],
            [
                'password_hash' => $passwordHash,
                'first_name' => 'Luc',
                'last_name' => 'Moreau',
                'role' => 'RECRUITER',
            ]
        );

        $weightedCriteria = [
            ['name' => 'TypeScript', 'type' => 'SKILL', 'weight' => 25, 'targetValue' => 'typescript'],
            ['name' => 'React', 'type' => 'SKILL', 'weight' => 25, 'targetValue' => 'react'],
            ['name' => 'Node.js', 'type' => 'SKILL', 'weight' => 20, 'targetValue' => 'node.js'],
            ['name' => 'PostgreSQL', 'type' => 'SKILL', 'weight' => 15, 'targetValue' => 'postgresql'],
            ['name' => 'Expérience >= 3 ans', 'type' => 'EXPERIENCE', 'weight' => 15, 'targetValue' => 3],
        ];

        $job1 = JobOffer::firstOrCreate(
            ['tenant_id' => $acme->id, 'slug' => 'dev-fullstack-ts-react'],
            [
                'title' => 'Développeur Fullstack TypeScript / React',
                'description' => 'Rejoignez notre équipe produit pour développer la plateforme SaaS TalentHub.',
                'location' => 'Paris',
                'remote_policy' => 'HYBRID',
                'contract_type' => 'CDI',
                'salary_min' => 50000,
                'salary_max' => 65000,
                'required_skills' => ['typescript', 'react', 'node.js', 'postgresql'],
                'weighted_criteria' => $weightedCriteria,
                'eliminatory_criteria' => [
                    ['name' => 'Expérience min 1 an', 'type' => 'MIN_EXPERIENCE', 'requiredValue' => 1],
                ],
                'status' => 'PUBLISHED',
                'published_at' => now(),
                'created_by_id' => $recruiter->id,
            ]
        );

        $demoCandidates = [
            [
                'first_name' => 'Yasmine',
                'last_name' => 'El Amrani',
                'email' => 'yasmine.elamrani@example.com',
                'phone' => '+33612345678',
                'location' => 'Paris',
                'experience_years' => 5,
                'normalized_skills' => ['typescript', 'react', 'node.js', 'postgresql', 'docker'],
                'languages' => ['fr', 'en'],
            ],
            [
                'first_name' => 'Thomas',
                'last_name' => 'Dubois',
                'email' => 'thomas.dubois@example.com',
                'phone' => '+33698765432',
                'location' => 'Lyon',
                'experience_years' => 2,
                'normalized_skills' => ['typescript', 'react', 'php', 'laravel'],
                'languages' => ['fr'],
            ],
        ];

        foreach ($demoCandidates as $dc) {
            $cand = Candidate::firstOrCreate(
                ['tenant_id' => $acme->id, 'email' => $dc['email']],
                array_merge($dc, [
                    'dedup_fingerprint' => DedupService::computeFingerprint([
                        'firstName' => $dc['first_name'],
                        'lastName' => $dc['last_name'],
                        'email' => $dc['email'],
                        'phone' => $dc['phone'],
                        'location' => $dc['location'],
                    ]),
                    'retention_expires_at' => now()->addDays($acme->retention_days),
                ])
            );

            CandidateConsent::firstOrCreate(
                ['tenant_id' => $acme->id, 'candidate_id' => $cand->id, 'purpose' => 'RECRUITMENT'],
                ['granted' => true, 'expires_at' => now()->addDays($acme->retention_days)]
            );

            $existingApp = Application::where('tenant_id', $acme->id)
                ->where('job_offer_id', $job1->id)
                ->where('candidate_id', $cand->id)
                ->first();

            if (!$existingApp) {
                $match = MatchingEngineService::computeMatchScore(
                    [
                        'normalizedSkills' => $cand->normalized_skills,
                        'experienceYears' => $cand->experience_years,
                        'location' => $cand->location,
                        'languages' => $cand->languages,
                    ],
                    [
                        'requiredSkills' => $job1->required_skills,
                        'eliminatoryCriteria' => $job1->eliminatory_criteria,
                        'weightedCriteria' => $job1->weighted_criteria,
                        'location' => $job1->location,
                        'remotePolicy' => $job1->remote_policy,
                    ]
                );

                $app = Application::create([
                    'tenant_id' => $acme->id,
                    'job_offer_id' => $job1->id,
                    'candidate_id' => $cand->id,
                    'source' => 'CAREER_SITE',
                    'tracking_token' => (string) Str::uuid(),
                    'current_stage' => 'SCREENING',
                    'status' => 'ACTIVE',
                    'eliminatory_flagged' => $match['eliminatoryFlagged'],
                    'eliminatory_reason' => implode('; ', $match['eliminatoryReasons']) ?: null,
                ]);

                MatchScore::create([
                    'tenant_id' => $acme->id,
                    'application_id' => $app->id,
                    'global_score' => $match['globalScore'],
                    'criteria_breakdown' => $match['criteriaBreakdown'],
                    'satisfied_criteria' => $match['satisfiedCriteria'],
                    'missing_criteria' => $match['missingCriteria'],
                    'model_version' => $match['modelVersion'],
                ]);

                ApplicationTransition::create([
                    'tenant_id' => $acme->id,
                    'application_id' => $app->id,
                    'from_stage' => 'NONE',
                    'to_stage' => 'SCREENING',
                    'note' => 'Candidature de démonstration',
                ]);
            }
        }
    }
}
