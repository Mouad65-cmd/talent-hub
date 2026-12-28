<?php

namespace App\Models;

class MessageLog extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'candidate_id', 'template_id',
        'channel', 'recipient', 'subject', 'rendered_content', 'status', 'sent_at',
    ];

    protected $casts = ['sent_at' => 'datetime'];
}
