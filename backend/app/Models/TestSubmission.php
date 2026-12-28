<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TestSubmission extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'test_id', 'application_id', 'started_at', 'submitted_at',
        'answers', 'auto_score', 'manual_score', 'final_score', 'graded_by_id',
    ];

    protected $casts = [
        'started_at' => 'datetime',
        'submitted_at' => 'datetime',
        'answers' => 'array',
        'auto_score' => 'float',
        'manual_score' => 'float',
        'final_score' => 'float',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }
}
