<?php

namespace App\Http\Middleware;

use App\Models\AgencyClientAccess;
use App\Services\JwtService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class JwtAuthMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $authHeader = $request->header('Authorization', '');
        if (!str_starts_with($authHeader, 'Bearer ')) {
            return response()->json(['message' => 'Missing or invalid bearer token'], 401);
        }

        try {
            $user = JwtService::verifyAccessToken(substr($authHeader, 7));
        } catch (\Throwable) {
            return response()->json(['message' => 'Invalid or expired token'], 401);
        }

        $effectiveTenantId = $user->tenantId;
        $requestedClientTenant = $request->header('x-client-tenant-id');

        if (is_string($requestedClientTenant) && $requestedClientTenant !== '' && $requestedClientTenant !== $user->tenantId) {
            if ($user->role === 'AGENCY') {
                $link = AgencyClientAccess::where('agency_tenant_id', $user->tenantId)
                    ->where('client_tenant_id', $requestedClientTenant)
                    ->where('active', true)
                    ->first();
                if (!$link) {
                    return response()->json(['message' => 'No active agency-client authorization for this tenant'], 403);
                }
                $effectiveTenantId = $requestedClientTenant;
            } elseif ($user->role === 'SERVICE_ADMIN') {
                $effectiveTenantId = $requestedClientTenant;
            } else {
                return response()->json(['message' => 'Cross-tenant access denied'], 403);
            }
        }

        $request->attributes->set('authUser', $user);
        $request->attributes->set('effectiveTenantId', $effectiveTenantId);

        return $next($request);
    }
}
