<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ApplicationNote extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'author_id', 'content', 'mentions', 'attachments', 'created_at',
    ];

    protected $casts = [
        'mentions' => 'array',
        'attachments' => 'array',
        'created_at' => 'datetime',
    ];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
