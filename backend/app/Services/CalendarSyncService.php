<?php

namespace App\Services;

use App\Models\Interview;
use App\Models\InterviewParticipant;
use Carbon\Carbon;

class CalendarSyncService
{
    public static function intervalsOverlap(Carbon $aStart, Carbon $aEnd, Carbon $bStart, Carbon $bEnd): bool
    {
        return $aStart->lt($bEnd) && $bStart->lt($aEnd);
    }

    public static function checkMandatoryAvailability(
        string $tenantId,
        iterable $participants,
        Carbon $slotStart,
        Carbon $slotEnd,
        ?string $excludeInterviewId = null
    ): array {
        $conflicts = [];

        foreach ($participants as $p) {
            $isMandatory = is_array($p) ? ($p['isMandatory'] ?? true) : $p->is_mandatory;
            if (!$isMandatory) {
                continue;
            }

            $email = is_array($p) ? $p['email'] : $p->email;
            $busyList = is_array($p) ? ($p['externalBusySlots'] ?? []) : ($p->external_busy_slots ?? []);

            foreach ($busyList as $busy) {
                $bStart = Carbon::parse($busy['start']);
                $bEnd = Carbon::parse($busy['end']);
                if (self::intervalsOverlap($slotStart, $slotEnd, $bStart, $bEnd)) {
                    $src = $busy['source'] ?? 'CalDAV';
                    $conflicts[] = "{$email} occupé(e) sur agenda externe ({$src})";
                }
            }

            $query = Interview::where('tenant_id', $tenantId)
                ->where('status', 'CONFIRMED')
                ->whereNotNull('confirmed_start_at')
                ->whereNotNull('confirmed_end_at')
                ->whereHas('participants', fn ($q) => $q->where('email', $email));

            if ($excludeInterviewId) {
                $query->where('id', '!=', $excludeInterviewId);
            }

            foreach ($query->get(['id', 'title', 'confirmed_start_at', 'confirmed_end_at']) as $iv) {
                if (self::intervalsOverlap($slotStart, $slotEnd, $iv->confirmed_start_at, $iv->confirmed_end_at)) {
                    $conflicts[] = "{$email} déjà en entretien ({$iv->title})";
                }
            }
        }

        return [
            'available' => count($conflicts) === 0,
            'conflicts' => $conflicts,
        ];
    }

    public static function findAvailableSlots(
        string $tenantId,
        array $participants,
        Carbon $windowStart,
        Carbon $windowEnd,
        int $durationMinutes = 45,
        int $maxSlots = 6
    ): array {
        $slots = [];
        $cursor = $windowStart->copy()->utc();
        $end = $windowEnd->copy()->utc();

        while ($cursor->copy()->addMinutes($durationMinutes)->lte($end) && count($slots) < $maxSlots) {
            $day = $cursor->dayOfWeekIso; // 1=Mon .. 7=Sun
            $hour = $cursor->hour;
            if ($day >= 1 && $day <= 5 && $hour >= 8 && $hour < 18) {
                $slotEnd = $cursor->copy()->addMinutes($durationMinutes);
                $avail = self::checkMandatoryAvailability($tenantId, $participants, $cursor, $slotEnd);
                if ($avail['available']) {
                    $slots[] = [
                        'startAt' => $cursor->toIso8601String(),
                        'endAt' => $slotEnd->toIso8601String(),
                    ];
                }
            }
            $cursor->addMinutes(30);
        }

        return $slots;
    }

    public static function syncExternalCalendarBusySlots(string $tenantId, string $participantEmail, array $newBusySlots): array
    {
        $interviews = Interview::where('tenant_id', $tenantId)
            ->whereIn('status', ['PROPOSED', 'CONFIRMED'])
            ->whereHas('participants', fn ($q) => $q->where('email', $participantEmail))
            ->with(['participants', 'slots'])
            ->get();

        $flaggedConflicts = [];
        foreach ($interviews as $iv) {
            $part = $iv->participants->firstWhere('email', $participantEmail);
            if (!$part) {
                continue;
            }
            $part->update([
                'external_busy_slots' => $newBusySlots,
                'last_synced_at' => now(),
            ]);

            foreach ($iv->slots as $slot) {
                foreach ($newBusySlots as $b) {
                    if (self::intervalsOverlap($slot->start_at, $slot->end_at, Carbon::parse($b['start']), Carbon::parse($b['end']))) {
                        $slot->update(['conflict_detected' => true]);
                        $flaggedConflicts[] = $slot->id;
                        break;
                    }
                }
            }
        }

        return [
            'updatedInterviews' => $interviews->count(),
            'flaggedConflicts' => $flaggedConflicts,
        ];
    }
}
