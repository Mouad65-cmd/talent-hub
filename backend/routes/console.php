<?php

use App\Models\Tenant;
use App\Services\GdprPurgeService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('gdpr:purge', function () {
    $total = 0;
    foreach (Tenant::where('active', true)->get(['id', 'slug']) as $tenant) {
        $res = GdprPurgeService::purgeExpiredCandidates($tenant->id);
        $total += $res['purgedCount'];
        $this->info("Tenant {$tenant->slug}: {$res['purgedCount']} purged");
    }
    $this->info("Total purged: {$total}");
})->purpose('Anonymize expired candidate records per tenant retention policy');

Schedule::command('gdpr:purge')->dailyAt('02:00');
