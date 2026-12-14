<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KhachHangController extends Controller
{
    // 1. [Admin] Danh sách tài khoản khách hàng + thống kê vé & đánh giá
    public function index(Request $request)
    {
        $keyword = trim((string) $request->query('keyword', ''));
        $trangThai = (string) $request->query('trang_thai', 'all');

        $query = DB::table('nguoi_dung')
            ->where('vai_tro', 'khach_hang')
            ->orderByDesc('id')
            ->select('id', 'ho_ten', 'email', 'so_dien_thoai', 'trang_thai', 'created_at');

        if ($keyword !== '') {
            $like = '%' . $keyword . '%';
            $query->where(function ($q) use ($like) {
                $q->where('ho_ten', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('so_dien_thoai', 'like', $like);
            });
        }

        if (in_array($trangThai, ['hoat_dong', 'bi_khoa'], true)) {
            $query->where('trang_thai', $trangThai);
        }

        $ds = $query->get()->map(function ($kh) {
            $veStats = DB::table('ve_ban')
                ->where('nguoi_dung_id', $kh->id)
                ->where('trang_thai_thanh_toan', 'da_thanh_toan')
                ->where('trang_thai_ve', '!=', 'da_huy')
                ->selectRaw('COUNT(*) as so_ve, COALESCE(SUM(tong_tien), 0) as tong_chi')
                ->first();

            $kh->so_ve = (int) ($veStats->so_ve ?? 0);
            $kh->tong_chi = (float) ($veStats->tong_chi ?? 0);
            $kh->so_danh_gia = DB::table('danh_gia_phim')->where('nguoi_dung_id', $kh->id)->count();
            return $kh;
        });

        return response()->json(['data' => $ds], 200);
    }

    // 2. [Admin] Khóa / Mở khóa tài khoản khách hàng
    public function doiTrangThai($id)
    {
        $kh = DB::table('nguoi_dung')
            ->where('id', $id)
            ->where('vai_tro', 'khach_hang')
            ->first();

        if (!$kh) {
            return response()->json(['message' => 'Không tìm thấy tài khoản khách hàng.'], 404);
        }

        $moi = ($kh->trang_thai ?? 'hoat_dong') === 'hoat_dong' ? 'bi_khoa' : 'hoat_dong';

        DB::table('nguoi_dung')->where('id', $id)->update([
            'trang_thai' => $moi,
        ]);

        return response()->json([
            'message'    => $moi === 'bi_khoa' ? "Đã khóa tài khoản {$kh->email}." : "Đã mở khóa tài khoản {$kh->email}.",
            'trang_thai' => $moi,
        ], 200);
    }
}