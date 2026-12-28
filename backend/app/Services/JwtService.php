<?php

namespace App\Services;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Support\Str;

class JwtService
{
    public static function signAccessToken(array $payload): string
    {
        $secret = env('JWT_SECRET', 'talenthub-dev-jwt-secret-change-in-production-32chars');
        $now = time();
        return JWT::encode(array_merge($payload, [
            'jti' => (string) Str::uuid(),
            'iat' => $now,
            'exp' => $now + 3600,
        ]), $secret, 'HS256');
    }

    public static function verifyAccessToken(string $token): object
    {
        $secret = env('JWT_SECRET', 'talenthub-dev-jwt-secret-change-in-production-32chars');
        return JWT::decode($token, new Key($secret, 'HS256'));
    }

    public static function signRefreshToken(array $payload): string
    {
        $secret = env('JWT_REFRESH_SECRET', 'talenthub-dev-refresh-secret-change-in-prod-32chars');
        $now = time();
        return JWT::encode(array_merge($payload, [
            'jti' => (string) Str::uuid(),
            'iat' => $now,
            'exp' => $now + 7 * 86400,
        ]), $secret, 'HS256');
    }

    public static function verifyRefreshToken(string $token): object
    {
        $secret = env('JWT_REFRESH_SECRET', 'talenthub-dev-refresh-secret-change-in-prod-32chars');
        return JWT::decode($token, new Key($secret, 'HS256'));
    }

    public static function createSignedDownloadToken(string $tenantId, string $fileKey, int $ttlSeconds = 300): array
    {
        $secret = env('SIGNED_URL_SECRET', 'talenthub-signed-url-secret-32chars');
        $expiresAt = time() + $ttlSeconds;
        $token = JWT::encode([
            'tenantId' => $tenantId,
            'fileKey' => $fileKey,
            'exp' => $expiresAt,
        ], $secret, 'HS256');

        return [
            'token' => $token,
            'expiresAt' => gmdate('c', $expiresAt),
        ];
    }

    public static function verifySignedDownloadToken(string $token, string $expectedTenantId): array
    {
        try {
            $secret = env('SIGNED_URL_SECRET', 'talenthub-signed-url-secret-32chars');
            $decoded = JWT::decode($token, new Key($secret, 'HS256'));
            if (($decoded->tenantId ?? null) !== $expectedTenantId) {
                return ['valid' => false, 'fileKey' => null];
            }
            return ['valid' => true, 'fileKey' => $decoded->fileKey ?? null];
        } catch (\Throwable) {
            return ['valid' => false, 'fileKey' => null];
        }
    }
}
