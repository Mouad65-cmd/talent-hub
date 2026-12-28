<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AgencyClientAccess extends CamelCaseModel
{
    public $timestamps = false;
    protected $table = 'agency_client_access';

    protected $fillable = ['agency_tenant_id', 'client_tenant_id', 'active', 'created_at'];

    protected $casts = [
        'active' => 'boolean',
        'created_at' => 'datetime',
    ];

    public function agencyTenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'agency_tenant_id');
    }

    public function clientTenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'client_tenant_id');
    }
}
