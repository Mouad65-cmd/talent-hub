<?php

namespace App\Services;

use App\Models\MessageLog;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class MessagingService
{
    public static function sendCandidateMessage(array $params): array
    {
        $content = $params['body'] ?? '';
        foreach (($params['variables'] ?? []) as $key => $val) {
            $content = str_replace('{{' . $key . '}}', (string) $val, $content);
        }

        $channel = $params['channel'] ?? 'EMAIL';
        $recipient = $params['recipient'];
        $subject = $params['subject'];
        $deliveryStatus = 'SENT';

        if ($channel === 'EMAIL' && filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            try {
                Mail::raw($content, function ($message) use ($recipient, $subject) {
                    $message->to($recipient)->subject($subject);
                });
            } catch (\Throwable $e) {
                $deliveryStatus = 'FAILED_FALLBACK_LOG';
                Log::warning('SMTP email delivery failed; recorded in MessageLog', [
                    'recipient' => $recipient,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $log = MessageLog::create([
            'tenant_id' => $params['tenantId'],
            'application_id' => $params['applicationId'] ?? null,
            'candidate_id' => $params['candidateId'] ?? null,
            'template_id' => $params['templateId'] ?? null,
            'channel' => $channel,
            'recipient' => $recipient,
            'subject' => $subject,
            'rendered_content' => $content,
            'status' => $deliveryStatus,
            'sent_at' => now(),
        ]);

        return $log->toArray();
    }
}
