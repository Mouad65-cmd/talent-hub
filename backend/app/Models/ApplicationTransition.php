<?php

namespace App\Models;

class ApplicationTransition extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'from_stage', 'to_stage', 'actor_id', 'note', 'created_at',
    ];

    protected $casts = ['created_at' => 'datetime'];
}
