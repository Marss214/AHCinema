<?php

namespace App\Http\Controllers;

use App\Models\VeBan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VeBanController extends Controller
{
    // Phụ thu ghế VIP so với giá vé gốc của suất chiếu (VNĐ)
    private const PHU_THU_VIP = 20000;

    // 1. Lấy thông tin suất chiếu + sơ đồ ghế kèm trạng thái đã đặt / còn trống (Public)
    public function soDoGhe($suatChieuId)
    {
        $suat = DB::table('suat_chieu')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->where('suat_chieu.id', $suatChieuId)
            ->select(
                'suat_chieu.id',
                'suat_chieu.phim_id',
                'suat_chieu.phong_chieu_id',
                'suat_chieu.ngay_chieu',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'suat_chieu.gia_ve',
                'phim.tieu_de',
                'phim.the_loai',
                'phim.thoi_luong',
                'phim.anh_poster',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong'
            )
            ->first();

        if (!$suat) {
            return response()->json(['message' => 'Không tìm thấy suất chiếu.'], 404);
        }

        // Lấy danh sách ID ghế đã có người mua (trừ vé đã hủy)
        $gheDaDatIds = DB::table('ve_ban')
            ->where('suat_chieu_id', $suatChieuId)
            ->where('trang_thai_ve', '!=', 'da_huy')
            ->pluck('ghe_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $giaGoc = (float) $suat->gia_ve;

        $dsGhe = DB::table('ghe_ngoi')
            ->where('phong_chieu_id', $suat->phong_chieu_id)
            ->orderBy('hang_ghe')
            ->orderBy('so_ghe')
            ->get()
            ->map(function ($ghe) use ($gheDaDatIds, $giaGoc) {
                $isVip = strtolower((string) $ghe->loai_ghe) === 'vip';
                return [
                    'id'       => (int) $ghe->id,
                    'hang_ghe' => $ghe->hang_ghe,
                    'so_ghe'   => (int) $ghe->so_ghe,
                    'ma_ghe'   => $ghe->hang_ghe . $ghe->so_ghe,
                    'loai_ghe' => $isVip ? 'vip' : 'thuong',
                    'gia_ghe'  => $isVip ? $giaGoc + self::PHU_THU_VIP : $giaGoc,
                    'da_dat'   => in_array((int) $ghe->id, $gheDaDatIds, true),
                ];
            });

        return response()->json([
            'suat_chieu'  => $suat,
            'phu_thu_vip' => self::PHU_THU_VIP,
            'danh_sach_ghe' => $dsGhe,
        ], 200);
    }

    // 2. Đặt vé (hỗ trợ chọn nhiều ghế trong 1 lần thanh toán, tối đa 8 ghế/lần)
    public function store(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            'suat_chieu_id' => 'required|integer|exists:suat_chieu,id',
            'ghe_ids'       => 'required|array|min:1|max:8',
            'ghe_ids.*'     => 'required|integer|distinct',
        ], [
            'suat_chieu_id.required' => 'Vui lòng chọn suất chiếu.',
            'suat_chieu_id.exists'   => 'Suất chiếu không tồn tại.',
            'ghe_ids.required'       => 'Vui lòng chọn ít nhất 1 ghế.',
            'ghe_ids.min'            => 'Vui lòng chọn ít nhất 1 ghế.',
            'ghe_ids.max'            => 'Mỗi lần chỉ được đặt tối đa 8 ghế.',
        ]);

        $suat = DB::table('suat_chieu')->where('id', $validated['suat_chieu_id'])->first();

        // Không cho khách đặt online suất đã bắt đầu chiếu (nhân viên quầy vẫn bán được tới trước giờ kết thúc)
        $mocGio = $user->vai_tro === 'nhan_vien'
            ? $suat->ngay_chieu . ' ' . $suat->gio_ket_thuc
            : $suat->ngay_chieu . ' ' . $suat->gio_bat_dau;

        if ($mocGio <= now()->format('Y-m-d H:i:s')) {
            return response()->json([
                'message' => 'Suất chiếu này đã bắt đầu hoặc đã kết thúc, không thể đặt vé.',
            ], 422);
        }

        $gheIds = array_map('intval', $validated['ghe_ids']);

        // Kiểm tra toàn bộ ghế gửi lên có thuộc đúng phòng của suất chiếu này không
        $dsGhe = DB::table('ghe_ngoi')
            ->where('phong_chieu_id', $suat->phong_chieu_id)
            ->whereIn('id', $gheIds)
            ->get()
            ->keyBy('id');

        if ($dsGhe->count() !== count($gheIds)) {
            return response()->json([
                'message' => 'Có ghế không hợp lệ hoặc không thuộc phòng chiếu này.',
            ], 422);
        }

        // Giao dịch khóa dòng chống đặt trùng ghế
        $ketQua = DB::transaction(function () use ($user, $suat, $gheIds, $dsGhe) {
            $gheBiTrungIds = DB::table('ve_ban')
                ->where('suat_chieu_id', $suat->id)
                ->whereIn('ghe_id', $gheIds)
                ->where('trang_thai_ve', '!=', 'da_huy')
                ->lockForUpdate()
                ->pluck('ghe_id')
                ->map(fn ($id) => (int) $id)
                ->all();

            if (!empty($gheBiTrungIds)) {
                $tenGheTrung = collect($gheBiTrungIds)
                    ->map(fn ($id) => $dsGhe[$id]->hang_ghe . $dsGhe[$id]->so_ghe)
                    ->implode(', ');

                return [
                    'error' => "Ghế {$tenGheTrung} vừa có người khác đặt trước. Vui lòng chọn lại ghế trống.",
                ];
            }

            $giaGoc = (float) $suat->gia_ve;
            $dsVeTao = [];
            $tongThanhToan = 0;

            foreach ($gheIds as $gheId) {
                $ghe = $dsGhe[$gheId];
                $isVip = strtolower((string) $ghe->loai_ghe) === 'vip';
                $giaGhe = $isVip ? $giaGoc + self::PHU_THU_VIP : $giaGoc;
                $tongThanhToan += $giaGhe;

                $maVe = 'AH' . now()->format('ymd') . '-' . strtoupper(Str::random(6));

                $ve = VeBan::create([
                    'nguoi_dung_id'         => $user->id,
                    'suat_chieu_id'         => $suat->id,
                    'ghe_id'                => $gheId,
                    'tong_tien'             => $giaGhe,
                    'trang_thai_thanh_toan' => 'da_thanh_toan',
                    'trang_thai_ve'         => 'hop_le',
                    'ma_ve'                 => $maVe,
                ]);

                $dsVeTao[] = [
                    'id'            => $ve->id,
                    'ma_ve'         => $ve->ma_ve,
                    'ma_ghe'        => $ghe->hang_ghe . $ghe->so_ghe,
                    'loai_ghe'      => $isVip ? 'vip' : 'thuong',
                    'tong_tien'     => $giaGhe,
                    'trang_thai_ve' => $ve->trang_thai_ve,
                ];
            }

            return [
                'tickets'        => $dsVeTao,
                'tong_thanh_toan' => $tongThanhToan,
            ];
        });

        if (!empty($ketQua['error'])) {
            return response()->json(['message' => $ketQua['error']], 422);
        }

        return response()->json([
            'message'         => 'Đặt vé thành công!',
            'tong_thanh_toan' => $ketQua['tong_thanh_toan'],
            'data'            => $ketQua['tickets'],
        ], 201);
    }

    // 3. Lấy lịch sử vé của tài khoản đang đăng nhập (cho trang "Vé của tôi")
    public function veCuaToi(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $dsVe = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->where('ve_ban.nguoi_dung_id', $user->id)
            ->orderByDesc('ve_ban.id')
            ->select(
                've_ban.id',
                've_ban.ma_ve',
                've_ban.tong_tien',
                've_ban.trang_thai_thanh_toan',
                've_ban.trang_thai_ve',
                've_ban.created_at',
                'suat_chieu.ngay_chieu',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'phim.id as phim_id',
                'phim.tieu_de',
                'phim.anh_poster',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong',
                'ghe_ngoi.hang_ghe',
                'ghe_ngoi.so_ghe',
                'ghe_ngoi.loai_ghe'
            )
            ->get();

        return response()->json([
            'message' => 'Thành công!',
            'data'    => $dsVe,
        ], 200);
    }
}