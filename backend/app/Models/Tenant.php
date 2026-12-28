<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Tenant extends CamelCaseModel
{
    protected $fillable = [
        'name', 'slug', 'type', 'plan', 'career_domain', 'career_theme',
        'languages', 'retention_days', 'quota_offers', 'quota_users',
        'quota_applications', 'active',
    ];

    protected $casts = [
        'career_theme' => 'array',
        'languages' => 'array',
        'active' => 'boolean',
        'retention_days' => 'integer',
        'quota_offers' => 'integer',
        'quota_users' => 'integer',
        'quota_applications' => 'integer',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function jobOffers(): HasMany
    {
        return $this->hasMany(JobOffer::class);
    }
}
