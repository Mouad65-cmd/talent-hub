<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Application extends CamelCaseModel
{
    protected $fillable = [
        'tenant_id', 'job_offer_id', 'candidate_id', 'source', 'tracking_token',
        'current_stage', 'status', 'answers', 'rejection_reason', 'rejected_at',
        'eliminatory_flagged', 'eliminatory_reason', 'eliminatory_validated_by_recruiter',
        'stage_entered_at',
    ];

    protected $casts = [
        'answers' => 'array',
        'eliminatory_flagged' => 'boolean',
        'eliminatory_validated_by_recruiter' => 'boolean',
        'rejected_at' => 'datetime',
        'stage_entered_at' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function jobOffer(): BelongsTo
    {
        return $this->belongsTo(JobOffer::class);
    }

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class);
    }

    public function transitions(): HasMany
    {
        return $this->hasMany(ApplicationTransition::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(ApplicationNote::class);
    }

    public function matchScores(): HasMany
    {
        return $this->hasMany(MatchScore::class);
    }

    public function interviews(): HasMany
    {
        return $this->hasMany(Interview::class);
    }

    public function evaluations(): HasMany
    {
        return $this->hasMany(Evaluation::class);
    }
}
