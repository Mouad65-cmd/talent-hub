<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class User extends CamelCaseModel
{
    protected $fillable = [
        'tenant_id', 'email', 'password_hash', 'first_name', 'last_name',
        'role', 'locale', 'timezone', 'active', 'failed_login_attempts', 'locked_until',
    ];

    protected $hidden = ['password_hash'];

    protected $casts = [
        'active' => 'boolean',
        'failed_login_attempts' => 'integer',
        'locked_until' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
