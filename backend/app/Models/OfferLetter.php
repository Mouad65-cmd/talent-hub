<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OfferLetter extends CamelCaseModel
{
    public $timestamps = false;

    protected $fillable = [
        'tenant_id', 'application_id', 'template_name', 'content', 'salary',
        'start_date', 'signature_status', 'signed_at', 'signature_hash', 'created_at',
    ];

    protected $casts = [
        'salary' => 'integer',
        'start_date' => 'datetime',
        'signed_at' => 'datetime',
        'created_at' => 'datetime',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }
}
