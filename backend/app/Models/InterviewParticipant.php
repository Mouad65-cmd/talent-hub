<?php

namespace App\Models;

class InterviewParticipant extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'interview_id', 'user_id', 'email', 'name', 'is_mandatory',
        'external_calendar_type', 'external_busy_slots', 'last_synced_at',
    ];

    protected $casts = [
        'is_mandatory' => 'boolean',
        'external_busy_slots' => 'array',
        'last_synced_at' => 'datetime',
    ];
}
