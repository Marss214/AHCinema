<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PhimController;
use App\Http\Controllers\PhongChieuController;
use App\Http\Controllers\SuatChieuController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\NhanVienController;
use App\Http\Controllers\VeBanController;
// Quản lý phim
Route::apiResource('phim', PhimController::class);

// Quản lý phòng chiếu & ghế ngồi
Route::apiResource('phong_chieu', PhongChieuController::class);
Route::put('ghe_ngoi/{gheId}', [PhongChieuController::class, 'capNhatLoaiGhe']);
Route::put('phong_chieu/{phongId}/hang_ghe', [PhongChieuController::class, 'capNhatLoaiHangGhe']);

Route::apiResource('suat_chieu', SuatChieuController::class);

// Xác thực tài khoản (Đăng ký / Đăng nhập / Lấy thông tin user)
Route::post('auth/register', [AuthController::class, 'register']);
Route::post('auth/login', [AuthController::class, 'login']);
Route::get('auth/me', [AuthController::class, 'me']);

// Chỉ tài khoản vai_tro = 'admin' mới được quản lý nhân viên
Route::middleware('role:admin')->group(function () {
    Route::apiResource('nhan_vien', NhanVienController::class)->except(['show']);
});

// Xem sơ đồ ghế của suất chiếu 
Route::get('suat_chieu/{id}/so-do-ghe', [VeBanController::class, 'soDoGhe']);

// Đặt vé & xem lịch sử vé cá nhân 
Route::middleware('role:khach_hang,nhan_vien,admin')->group(function () {
    Route::put('profile', [AuthController::class, 'updateProfile']);
    Route::post('ve_ban', [VeBanController::class, 'store']);
    Route::post('ve_ban/xac-nhan-thanh-toan', [VeBanController::class, 'xacNhanThanhToan']);
    Route::post('ve_ban/huy-thanh-toan', [VeBanController::class, 'huyThanhToan']);
    Route::get('ve_ban/cua-toi', [VeBanController::class, 'veCuaToi']);
});