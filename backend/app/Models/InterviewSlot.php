<?php

namespace App\Models;

class InterviewSlot extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'interview_id', 'start_at', 'end_at', 'is_selected', 'conflict_detected',
    ];

    protected $casts = [
        'start_at' => 'datetime',
        'end_at' => 'datetime',
        'is_selected' => 'boolean',
        'conflict_detected' => 'boolean',
    ];
}
