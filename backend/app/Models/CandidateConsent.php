<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CandidateConsent extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'candidate_id', 'purpose', 'target_tenant_id',
        'granted', 'granted_at', 'revoked_at', 'expires_at',
    ];

    protected $casts = [
        'granted' => 'boolean',
        'granted_at' => 'datetime',
        'revoked_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class);
    }
}
