<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RefreshToken;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AuditService;
use App\Services\JwtService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string|min:6',
            'tenantSlug' => 'nullable|string',
        ]);

        $email = strtolower(trim($validated['email']));
        $tenantIdFilter = null;

        if (!empty($validated['tenantSlug'])) {
            $tenant = Tenant::where('slug', $validated['tenantSlug'])->first();
            if (!$tenant) {
                return response()->json(['message' => 'Invalid credentials'], 401);
            }
            $tenantIdFilter = $tenant->id;
        }

        $user = User::with('tenant')
            ->where('email', $email)
            ->when($tenantIdFilter, fn ($q) => $q->where('tenant_id', $tenantIdFilter))
            ->first();

        if (!$user || !$user->active) {
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        if ($user->locked_until && $user->locked_until->isFuture()) {
            return response()->json(['message' => 'Account temporarily locked'], 429);
        }

        if (!Hash::check($validated['password'], $user->password_hash)) {
            $attempts = $user->failed_login_attempts + 1;
            $user->update([
                'failed_login_attempts' => $attempts,
                'locked_until' => $attempts >= 5 ? now()->addMinutes(15) : null,
            ]);
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        $user->update(['failed_login_attempts' => 0, 'locked_until' => null]);

        $accessToken = JwtService::signAccessToken([
            'userId' => $user->id,
            'tenantId' => $user->tenant_id,
            'role' => $user->role,
            'email' => $user->email,
        ]);
        $refreshToken = JwtService::signRefreshToken([
            'userId' => $user->id,
            'tenantId' => $user->tenant_id,
        ]);

        RefreshToken::create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $refreshToken),
            'expires_at' => now()->addDays(7),
            'created_at' => now(),
        ]);

        AuditService::record([
            'tenantId' => $user->tenant_id,
            'actorId' => $user->id,
            'actorRole' => $user->role,
            'action' => 'USER_LOGIN',
            'resourceType' => 'User',
            'resourceId' => $user->id,
            'ipAddress' => $request->ip(),
        ]);

        return response()->json([
            'accessToken' => $accessToken,
            'refreshToken' => $refreshToken,
            'user' => [
                'id' => $user->id,
                'email' => $user->email,
                'firstName' => $user->first_name,
                'lastName' => $user->last_name,
                'role' => $user->role,
                'locale' => $user->locale,
                'timezone' => $user->timezone,
                'tenant' => [
                    'id' => $user->tenant->id,
                    'name' => $user->tenant->name,
                    'slug' => $user->tenant->slug,
                    'type' => $user->tenant->type,
                    'plan' => $user->tenant->plan,
                ],
            ],
        ]);
    }

    public function refresh(Request $request): JsonResponse
    {
        $refreshToken = $request->input('refreshToken');
        if (!$refreshToken) {
            return response()->json(['message' => 'refreshToken required'], 400);
        }

        try {
            $payload = JwtService::verifyRefreshToken($refreshToken);
            $record = RefreshToken::with('user')
                ->where('token_hash', hash('sha256', $refreshToken))
                ->first();

            if (!$record || $record->revoked_at || $record->expires_at->isPast()) {
                return response()->json(['message' => 'INVALID_REFRESH_TOKEN'], 401);
            }

            $accessToken = JwtService::signAccessToken([
                'userId' => $record->user->id,
                'tenantId' => $payload->tenantId,
                'role' => $record->user->role,
                'email' => $record->user->email,
            ]);

            return response()->json(['accessToken' => $accessToken]);
        } catch (\Throwable) {
            return response()->json(['message' => 'INVALID_REFRESH_TOKEN'], 401);
        }
    }

    public function logout(Request $request): JsonResponse
    {
        $refreshToken = $request->input('refreshToken');
        if ($refreshToken) {
            RefreshToken::where('token_hash', hash('sha256', $refreshToken))
                ->update(['revoked_at' => now()]);
        }
        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        $authUser = $request->attributes->get('authUser');
        $user = User::with('tenant')
            ->where('id', $authUser->userId)
            ->where('tenant_id', $authUser->tenantId)
            ->first();

        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        return response()->json([
            'id' => $user->id,
            'email' => $user->email,
            'firstName' => $user->first_name,
            'lastName' => $user->last_name,
            'role' => $user->role,
            'locale' => $user->locale,
            'timezone' => $user->timezone,
            'tenant' => [
                'id' => $user->tenant->id,
                'name' => $user->tenant->name,
                'slug' => $user->tenant->slug,
                'type' => $user->tenant->type,
                'plan' => $user->tenant->plan,
            ],
        ]);
    }
}
