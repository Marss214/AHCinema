<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PhimController;
use App\Http\Controllers\PhongChieuController;
use App\Http\Controllers\SuatChieuController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\NhanVienController;
use App\Http\Controllers\VeBanController;
use App\Http\Controllers\DanhGiaController;
use App\Http\Controllers\KhachHangController;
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
Route::post('auth/google', [AuthController::class, 'googleLogin']);
Route::get('auth/me', [AuthController::class, 'me']);

// Chỉ tài khoản vai_tro = 'admin' mới được quản lý nhân viên
Route::middleware('role:admin')->group(function () {
    Route::apiResource('nhan_vien', NhanVienController::class)->except(['show']);
});

// Xem sơ đồ ghế của suất chiếu 
Route::get('suat_chieu/{id}/so-do-ghe', [VeBanController::class, 'soDoGhe']);

// Đặt vé & xem lịch sử vé cá nhân 
// Route công khai để SePay bắn Webhook (bảo vệ bằng SEPAY_WEBHOOK_API_KEY)
Route::post('webhook/sepay', [VeBanController::class, 'webhookSepay']);

// Thêm route kiểm tra trạng thái vào nhóm đã đăng nhập:
Route::middleware('role:khach_hang,nhan_vien,admin')->group(function () {
    Route::put('profile', [AuthController::class, 'updateProfile']);
    Route::post('ve_ban', [VeBanController::class, 'store']);
    Route::post('ve_ban/kiem-tra-trang-thai', [VeBanController::class, 'kiemTraTrangThai']);
    Route::post('ve_ban/xac-nhan-thanh-toan', [VeBanController::class, 'xacNhanThanhToan']);
    Route::post('ve_ban/huy-thanh-toan', [VeBanController::class, 'huyThanhToan']);
    Route::get('ve_ban/cua-toi', [VeBanController::class, 'veCuaToi']);
    Route::post('phim/{phimId}/danh-gia', [DanhGiaController::class, 'luuDanhGia']);
    Route::put('danh-gia/{id}', [DanhGiaController::class, 'capNhatDanhGia']);
    //Route::delete('danh-gia/{id}', [DanhGiaController::class, 'xoaDanhGiaCuaToi']);
});

Route::middleware('role:nhan_vien,admin')->group(function () {
    Route::get('nhan-vien/thong-ke-ngay', [VeBanController::class, 'thongKeTrongNgay']);
    Route::get('nhan-vien/lich-chieu-hom-nay', [VeBanController::class, 'lichChieuHomNay']);
    Route::get('nhan-vien/so-do-ghe/{suatChieuId}', [VeBanController::class, 'soDoGhe']);
    Route::get('nhan-vien/soat-ve/{maVe}', [VeBanController::class, 'traCuuVe']);
    Route::post('nhan-vien/soat-ve/{maVe}/xac-nhan', [VeBanController::class, 'xacNhanSoatVe']);
});

Route::middleware('role:admin')->group(function () {
    Route::get('admin/dashboard', [VeBanController::class, 'thongKeDashboard']);
    Route::get('admin/ve-ban', [VeBanController::class, 'danhSachVeAdmin']);
    Route::post('admin/ve-ban/{id}/huy', [VeBanController::class, 'huyVeAdmin']);
    Route::post('admin/danh-gia/{id}/trang-thai', [DanhGiaController::class, 'doiTrangThai']);
    Route::get('admin/danh-gia', [DanhGiaController::class, 'danhSachAdmin']);
    Route::delete('admin/danh-gia/{id}', [DanhGiaController::class, 'xoaDanhGia']);
    Route::get('admin/khach-hang', [KhachHangController::class, 'index']);
    Route::post('admin/khach-hang/{id}/trang-thai', [KhachHangController::class, 'doiTrangThai']);
});
Route::get('phim/{phimId}/danh-gia', [DanhGiaController::class, 'danhSachTheoPhim']);

Route::post('quen-mat-khau', [AuthController::class, 'guiMaQuenMatKhau']);
Route::post('dat-lai-mat-khau', [AuthController::class, 'datLaiMatKhau']);

