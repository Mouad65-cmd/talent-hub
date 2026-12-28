<?php

namespace App\Models;

class MessageTemplate extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'name', 'subject', 'body', 'variables', 'channel', 'created_at',
    ];

    protected $casts = [
        'variables' => 'array',
        'created_at' => 'datetime',
    ];
}
