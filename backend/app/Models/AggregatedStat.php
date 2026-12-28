<?php

namespace App\Models;

class AggregatedStat extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'period', 'job_offer_id', 'total_applications',
        'hired_count', 'rejected_count', 'avg_time_to_hire_days',
        'source_counts', 'stage_counts', 'updated_at',
    ];

    protected $casts = [
        'total_applications' => 'integer',
        'hired_count' => 'integer',
        'rejected_count' => 'integer',
        'avg_time_to_hire_days' => 'float',
        'source_counts' => 'array',
        'stage_counts' => 'array',
        'updated_at' => 'datetime',
    ];
}
