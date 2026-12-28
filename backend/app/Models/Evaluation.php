<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Evaluation extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'interview_id', 'stage', 'evaluator_id',
        'criteria_scores', 'weighted_total', 'comment', 'recommendation',
        'submitted_at', 'created_at',
    ];

    protected $casts = [
        'criteria_scores' => 'array',
        'weighted_total' => 'float',
        'submitted_at' => 'datetime',
        'created_at' => 'datetime',
    ];

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluator_id');
    }
}
