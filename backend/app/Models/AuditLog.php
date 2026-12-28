<?php

namespace App\Models;

class AuditLog extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'actor_id', 'actor_role', 'action',
        'resource_type', 'resource_id', 'metadata', 'ip_address', 'created_at',
    ];

    protected $casts = [
        'metadata' => 'array',
        'created_at' => 'datetime',
    ];
}
