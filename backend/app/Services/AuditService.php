<?php

namespace App\Services;

use App\Models\AuditLog;

class AuditService
{
    public static function record(array $data): void
    {
        AuditLog::create([
            'tenant_id' => $data['tenantId'],
            'actor_id' => $data['actorId'] ?? null,
            'actor_role' => $data['actorRole'] ?? null,
            'action' => $data['action'],
            'resource_type' => $data['resourceType'],
            'resource_id' => $data['resourceId'] ?? null,
            'metadata' => $data['metadata'] ?? [],
            'ip_address' => $data['ipAddress'] ?? null,
            'created_at' => now(),
        ]);
    }
}
