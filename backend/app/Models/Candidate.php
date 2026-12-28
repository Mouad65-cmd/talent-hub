<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Candidate extends CamelCaseModel
{
    protected $fillable = [
        'tenant_id', 'email', 'phone', 'first_name', 'last_name', 'location',
        'availability', 'experience_years', 'seniority_level', 'summary',
        'normalized_skills', 'languages', 'cv_file_key', 'cv_text', 'parsed_data',
        'dedup_fingerprint', 'merged_into_id', 'anonymized_at', 'retention_expires_at',
        'talent_pool_tags', 'encrypted_sensitive_data',
    ];

    protected $casts = [
        'experience_years' => 'float',
        'normalized_skills' => 'array',
        'languages' => 'array',
        'parsed_data' => 'array',
        'talent_pool_tags' => 'array',
        'anonymized_at' => 'datetime',
        'retention_expires_at' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function consents(): HasMany
    {
        return $this->hasMany(CandidateConsent::class);
    }
}
