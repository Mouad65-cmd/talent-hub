<?php

namespace App\Services;

use Aws\S3\S3Client;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class S3StorageService
{
    private static ?bool $bucketEnsured = null;

    private static function isS3Enabled(): bool
    {
        return !empty(env('AWS_ENDPOINT', env('S3_ENDPOINT'))) && app()->environment() !== 'testing';
    }

    private static function ensureBucketExists(): void
    {
        if (self::$bucketEnsured === true) {
            return;
        }

        $endpoint = env('AWS_ENDPOINT', env('S3_ENDPOINT'));
        $bucket = env('AWS_BUCKET', env('S3_BUCKET', 'talenthub-uploads'));
        if (!$endpoint || !$bucket) {
            return;
        }

        $client = new S3Client([
            'version' => 'latest',
            'region' => env('AWS_DEFAULT_REGION', env('S3_REGION', 'eu-west-1')),
            'endpoint' => $endpoint,
            'use_path_style_endpoint' => true,
            'credentials' => [
                'key' => env('AWS_ACCESS_KEY_ID', env('S3_ACCESS_KEY', 'talenthub_minio')),
                'secret' => env('AWS_SECRET_ACCESS_KEY', env('S3_SECRET_KEY', 'talenthub_minio_secret')),
            ],
        ]);

        if (!$client->doesBucketExist($bucket)) {
            $client->createBucket(['Bucket' => $bucket]);
        }

        self::$bucketEnsured = true;
    }

    public static function uploadObject(string $key, string $content, string $mimeType = 'application/octet-stream'): string
    {
        if (self::isS3Enabled()) {
            try {
                self::ensureBucketExists();
                $ok = Storage::disk('s3')->put($key, $content, [
                    'visibility' => 'private',
                    'ContentType' => $mimeType,
                ]);
                if ($ok) {
                    return 's3';
                }
            } catch (\Throwable $e) {
                Log::warning('S3 upload failed; falling back to local disk', [
                    'key' => $key,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        Storage::disk('local')->put("uploads/{$key}", $content);
        return 'local';
    }

    public static function createPresignedDownloadUrl(string $key, int $ttlSeconds = 300): ?string
    {
        if (!self::isS3Enabled()) {
            return null;
        }

        try {
            if (!Storage::disk('s3')->exists($key)) {
                return null;
            }
            $url = Storage::disk('s3')->temporaryUrl($key, now()->addSeconds($ttlSeconds));
            $publicEndpoint = rtrim((string) env('S3_PUBLIC_ENDPOINT', 'http://localhost:9000'), '/');
            $internalEndpoint = rtrim((string) env('AWS_ENDPOINT', env('S3_ENDPOINT', 'http://s3:9000')), '/');
            if ($internalEndpoint && $publicEndpoint && $internalEndpoint !== $publicEndpoint) {
                return str_replace($internalEndpoint, $publicEndpoint, $url);
            }
            return $url;
        } catch (\Throwable $e) {
            Log::warning('S3 presigned URL generation failed', ['key' => $key, 'error' => $e->getMessage()]);
            return null;
        }
    }

    public static function getObject(string $key): ?string
    {
        if (self::isS3Enabled()) {
            try {
                if (Storage::disk('s3')->exists($key)) {
                    return Storage::disk('s3')->get($key);
                }
            } catch (\Throwable) {
                // fallback to local
            }
        }

        $localPath = "uploads/{$key}";
        if (Storage::disk('local')->exists($localPath)) {
            return Storage::disk('local')->get($localPath);
        }

        return null;
    }
}
