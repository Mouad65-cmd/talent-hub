<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JobOffer extends CamelCaseModel
{
    protected $fillable = [
        'tenant_id', 'title', 'slug', 'description', 'location', 'remote_policy',
        'contract_type', 'salary_min', 'salary_max', 'currency', 'required_skills',
        'eliminatory_criteria', 'weighted_criteria', 'screening_questions',
        'pipeline_stages', 'status', 'approval_flow', 'approval_history',
        'channels', 'closes_at', 'published_at', 'created_by_id',
    ];

    protected $casts = [
        'salary_min' => 'integer',
        'salary_max' => 'integer',
        'required_skills' => 'array',
        'eliminatory_criteria' => 'array',
        'weighted_criteria' => 'array',
        'screening_questions' => 'array',
        'pipeline_stages' => 'array',
        'approval_flow' => 'array',
        'approval_history' => 'array',
        'channels' => 'array',
        'closes_at' => 'datetime',
        'published_at' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }
}
