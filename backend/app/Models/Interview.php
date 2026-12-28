<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Interview extends CamelCaseModel
{
    protected $fillable = [
        'tenant_id', 'application_id', 'stage', 'title', 'duration_minutes',
        'timezone', 'status', 'video_link', 'video_provider',
        'confirmed_start_at', 'confirmed_end_at', 'created_by_id',
    ];

    protected $casts = [
        'duration_minutes' => 'integer',
        'confirmed_start_at' => 'datetime',
        'confirmed_end_at' => 'datetime',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function participants(): HasMany
    {
        return $this->hasMany(InterviewParticipant::class);
    }

    public function slots(): HasMany
    {
        return $this->hasMany(InterviewSlot::class);
    }
}
