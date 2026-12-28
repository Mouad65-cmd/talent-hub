<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            if (app()->environment('testing')) {
                return Limit::none();
            }
            $email = strtolower((string) $request->input('email', ''));
            return Limit::perMinute(15)->by($request->ip() . '|' . $email);
        });

        RateLimiter::for('public-apply', function (Request $request) {
            if (app()->environment('testing')) {
                return Limit::none();
            }
            return Limit::perMinute(30)->by($request->ip());
        });
    }
}
