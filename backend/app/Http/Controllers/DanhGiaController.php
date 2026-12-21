<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DanhGiaController extends Controller
{
    // 1. [Public] Lấy danh sách đánh giá & điểm trung bình của 1 phim
    public function danhSachTheoPhim($phimId)
    {
        $ds = DB::table('danh_gia_phim')
            ->join('nguoi_dung', 'danh_gia_phim.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->where('danh_gia_phim.phim_id', $phimId)
            ->where('danh_gia_phim.trang_thai', 'hien_thi')
            ->orderByDesc('danh_gia_phim.da_mua_ve')
            ->orderByDesc('danh_gia_phim.updated_at')
            ->select(
                'danh_gia_phim.id',
                'danh_gia_phim.phim_id',
                'danh_gia_phim.nguoi_dung_id',
                'danh_gia_phim.diem_so',
                'danh_gia_phim.noi_dung',
                'danh_gia_phim.da_mua_ve',
                'danh_gia_phim.created_at',
                'danh_gia_phim.updated_at',
                'nguoi_dung.ho_ten'
            )
            ->get();

        $tongLuot = $ds->count();
        $phanBoDiem = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];

        foreach ($ds as $item) {
            $diem = (int) $item->diem_so;
            if (isset($phanBoDiem[$diem])) {
                $phanBoDiem[$diem]++;
            }
        }

$diemTrungBinh = $ds->isNotEmpty() ? round($ds->avg('diem_so'), 1) : 0;

        return response()->json([
            'diem_trung_binh' => $diemTrungBinh,
            'tong_luot'       => $tongLuot,
            'phan_bo_diem'    => $phanBoDiem,
            'data'            => $ds,
        ], 200);
    }

    // 2. [Đã đăng nhập] Gửi hoặc cập nhật đánh giá (chống spam 1 acc & nhiều acc theo IP)
    public function luuDanhGia(Request $request, $phimId)
    {
        $user = $request->attributes->get('auth_user');
        if (!$user) {
            return response()->json(['message' => 'Vui lòng đăng nhập để đánh giá phim.'], 401);
        }

        $validated = $request->validate([
            'diem_so'  => 'required|integer|min:1|max:5',
            'noi_dung' => 'nullable|string|max:1000',
        ]);

        if (!DB::table('phim')->where('id', $phimId)->exists()) {
            return response()->json(['message' => 'Không tìm thấy phim.'], 404);
        }

        // Kiểm tra user này đã từng mua vé phim này chưa
        $daMuaVe = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->where('ve_ban.nguoi_dung_id', $user->id)
            ->where('suat_chieu.phim_id', $phimId)
            ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
            ->where('ve_ban.trang_thai_ve', '!=', 'da_huy')
            ->exists();

        $existing = DB::table('danh_gia_phim')
            ->where('phim_id', $phimId)
            ->where('nguoi_dung_id', $user->id)
            ->first();

        if ($existing && $existing->trang_thai === 'bi_an') {
            return response()->json([
                'message' => 'Đánh giá của bạn cho phim này đã bị quản trị viên ẩn do vi phạm quy định.',
            ], 403);
        }

        $ip = $request->ip();

        // Chống nhiều acc clone từ cùng 1 IP (áp dụng cho acc chưa mua vé)
        if (!$existing && !$daMuaVe) {
            $soAccCungIp = DB::table('danh_gia_phim')
                ->where('phim_id', $phimId)
                ->where('ip_address', $ip)
                ->where('da_mua_ve', 0)
                ->where('nguoi_dung_id', '!=', $user->id)
                ->where('created_at', '>=', now()->subHours(24))
                ->count();

            if ($soAccCungIp >= 2) {
                return response()->json([
                    'message' => 'Phát hiện nhiều đánh giá bất thường từ cùng mạng/thiết bị. Vui lòng thử lại sau 24 giờ hoặc mua vé để xác thực.',
                ], 429);
            }
        }

        $noiDung = trim((string) ($validated['noi_dung'] ?? ''));

        if ($existing) {
            DB::table('danh_gia_phim')
                ->where('id', $existing->id)
                ->update([
                    'diem_so'    => $validated['diem_so'],
                    'noi_dung'   => $noiDung,
                    'da_mua_ve'  => $daMuaVe ? 1 : 0,
                    'ip_address' => $ip,
                    'updated_at' => now(),
                ]);
            $msg = 'Đã cập nhật đánh giá của bạn!';
        } else {
            DB::table('danh_gia_phim')->insert([
                'phim_id'       => $phimId,
                'nguoi_dung_id' => $user->id,
                'diem_so'       => $validated['diem_so'],
                'noi_dung'      => $noiDung,
                'da_mua_ve'     => $daMuaVe ? 1 : 0,
                'trang_thai'    => 'hien_thi',
                'ip_address'    => $ip,
                'created_at'    => now(),
                'updated_at'    => now(),
            ]);
            $msg = 'Cảm ơn bạn đã đánh giá phim!';
        }

        return response()->json(['message' => $msg], 200);
    }

    // 3. [Admin] Ẩn / Hiện đánh giá vi phạm
    public function doiTrangThai($id)
    {
        $dg = DB::table('danh_gia_phim')->where('id', $id)->first();
        if (!$dg) {
            return response()->json(['message' => 'Không tìm thấy đánh giá.'], 404);
        }

        $moi = $dg->trang_thai === 'hien_thi' ? 'bi_an' : 'hien_thi';
        DB::table('danh_gia_phim')->where('id', $id)->update([
            'trang_thai' => $moi,
            'updated_at' => now(),
        ]);

        return response()->json([
            'message'    => $moi === 'bi_an' ? 'Đã ẩn đánh giá vi phạm.' : 'Đã hiển thị lại đánh giá.',
            'trang_thai' => $moi,
        ], 200);
    }
    // 4. [Admin] Danh sách toàn bộ đánh giá (lọc theo từ khóa, trạng thái)
    public function danhSachAdmin(Request $request)
    {
        $keyword = trim((string) $request->query('keyword', ''));
        $trangThai = (string) $request->query('trang_thai', 'all');

        $query = DB::table('danh_gia_phim')
            ->join('phim', 'danh_gia_phim.phim_id', '=', 'phim.id')
            ->join('nguoi_dung', 'danh_gia_phim.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->orderByDesc('danh_gia_phim.updated_at')
            ->select(
                'danh_gia_phim.id',
                'danh_gia_phim.diem_so',
                'danh_gia_phim.noi_dung',
                'danh_gia_phim.da_mua_ve',
                'danh_gia_phim.trang_thai',
                'danh_gia_phim.ip_address',
                'danh_gia_phim.created_at',
                'danh_gia_phim.updated_at',
                'phim.tieu_de as ten_phim',
                'nguoi_dung.id as nguoi_dung_id',
                'nguoi_dung.ho_ten',
                'nguoi_dung.email'
            );

        if ($keyword !== '') {
            $like = '%' . $keyword . '%';
            $query->where(function ($q) use ($like) {
                $q->where('phim.tieu_de', 'like', $like)
                    ->orWhere('nguoi_dung.ho_ten', 'like', $like)
                    ->orWhere('nguoi_dung.email', 'like', $like)
                    ->orWhere('danh_gia_phim.noi_dung', 'like', $like)
                    ->orWhere('danh_gia_phim.ip_address', 'like', $like);
            });
        }

        if (in_array($trangThai, ['hien_thi', 'bi_an'], true)) {
            $query->where('danh_gia_phim.trang_thai', $trangThai);
        }

        return response()->json(['data' => $query->get()], 200);
    }

    // 5. [Admin] Xóa hẳn đánh giá spam
    public function xoaDanhGia($id)
    {
        $deleted = DB::table('danh_gia_phim')->where('id', $id)->delete();
        if (!$deleted) {
            return response()->json(['message' => 'Không tìm thấy đánh giá.'], 404);
        }
        return response()->json(['message' => 'Đã xóa đánh giá vĩnh viễn.'], 200);
    }

    public function capNhatDanhGia(Request $request, $id)
{
    $user = $request->attributes->get('auth_user');

    $danhGia = DB::table('danh_gia_phim')->where('id', $id)->first();
    if (!$danhGia) {
        return response()->json(['message' => 'Không tìm thấy đánh giá cần sửa.'], 404);
    }

    // Chặn tuyệt đối việc sửa đánh giá của người khác
    if ((int) $danhGia->nguoi_dung_id !== (int) $user->id) {
        return response()->json(['message' => 'Bạn không có quyền chỉnh sửa đánh giá này.'], 403);
    }
    if ($danhGia->trang_thai === 'bi_an') {
    return response()->json([
        'message' => 'Đánh giá này đã bị quản trị viên ẩn, không thể chỉnh sửa.',
    ], 403);
}

    $validated = $request->validate([
        'diem_so'  => 'required|integer|min:1|max:5',
        'noi_dung' => 'nullable|string|max:1000',
    ], [
        'diem_so.required' => 'Vui lòng chọn số sao đánh giá (1–5).',
        'diem_so.min'      => 'Số sao tối thiểu là 1.',
        'diem_so.max'      => 'Số sao tối đa là 5.',
        'noi_dung.max'     => 'Nội dung bình luận tối đa 1000 ký tự.',
    ]);

    // Kiểm tra lại xem người dùng đã mua vé phim này chưa (nếu trước đó chưa mua, nay đã mua thì bật tích xanh luôn)
    $daMuaVe = DB::table('ve_ban')
        ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
        ->where('ve_ban.nguoi_dung_id', $user->id)
        ->where('suat_chieu.phim_id', $danhGia->phim_id)
        ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
        ->where('ve_ban.trang_thai_ve', '!=', 'da_huy')
        ->exists();

    DB::table('danh_gia_phim')
        ->where('id', $id)
        ->update([
            'diem_so'    => (int) $validated['diem_so'],
            'noi_dung'   => trim((string) ($validated['noi_dung'] ?? '')),
            'da_mua_ve'  => $daMuaVe ? 1 : 0,
            'updated_at' => now(),
        ]);

    return response()->json([
        'message' => 'Đã cập nhật đánh giá thành công!',
    ], 200);
}
/*
// [Đã đăng nhập] Người dùng tự xóa đánh giá của chính mình
public function xoaDanhGiaCuaToi(Request $request, $id)
{
    // B1: Lấy user đang đăng nhập (do middleware CheckRole gắn sẵn)
    $user = $request->attributes->get('auth_user');

    // B2: Tìm đánh giá theo id
    $danhGia = DB::table('danh_gia_phim')->where('id', $id)->first();
    if (!$danhGia) {
        return response()->json(['message' => 'Không tìm thấy đánh giá cần xóa.'], 404);
    }

    // B3: Chặn xóa đánh giá của người khác
    if ((int) $danhGia->nguoi_dung_id !== (int) $user->id) {
        return response()->json(['message' => 'Bạn không có quyền xóa đánh giá này.'], 403);
    }

    // B4: Xóa khỏi CSDL & trả kết quả
    DB::table('danh_gia_phim')->where('id', $id)->delete();

    return response()->json([
        'message' => 'Đã xóa đánh giá của bạn!',
    ], 200);
}*/
}