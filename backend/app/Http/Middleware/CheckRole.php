<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use Closure;
use Illuminate\Http\Request;

class CheckRole
{
    public function handle(Request $request, Closure $next, ...$roles)
    {
        $user = AuthController::layUserTuRequest($request);

        if (!$user) {
            return response()->json([
                'message' => 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.',
            ], 401);
        }

        if (!in_array($user->vai_tro, $roles, true)) {
            return response()->json([
                'message' => 'Bạn không có quyền thực hiện chức năng này.',
            ], 403);
        }

        // Gắn user vào request để Controller có thể dùng lại nếu cần
        $request->attributes->set('auth_user', $user);

        return $next($request);
    }
}