<?php

namespace App\Models;

class OnlineTest extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'job_offer_id', 'title', 'duration_minutes',
        'questions', 'passing_score', 'created_at',
    ];

    protected $casts = [
        'duration_minutes' => 'integer',
        'questions' => 'array',
        'passing_score' => 'float',
        'created_at' => 'datetime',
    ];
}
