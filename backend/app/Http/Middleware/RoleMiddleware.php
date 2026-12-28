<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $authUser = $request->attributes->get('authUser');
        if (!$authUser || !in_array($authUser->role, $roles, true)) {
            $role = $authUser->role ?? 'UNKNOWN';
            return response()->json(['message' => "Role {$role} not permitted"], 403);
        }

        return $next($request);
    }
}
