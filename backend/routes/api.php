<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PhimController;
use App\Http\Controllers\PhongChieuController;
use App\Http\Controllers\SuatChieuController;
use App\Http\Controllers\AuthController;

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