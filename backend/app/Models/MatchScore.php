<?php

namespace App\Models;

class MatchScore extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'global_score', 'criteria_breakdown',
        'satisfied_criteria', 'missing_criteria', 'recruiter_override_score',
        'recruiter_override_reason', 'model_version', 'calculated_at',
    ];

    protected $casts = [
        'global_score' => 'float',
        'recruiter_override_score' => 'float',
        'criteria_breakdown' => 'array',
        'satisfied_criteria' => 'array',
        'missing_criteria' => 'array',
        'calculated_at' => 'datetime',
    ];
}
