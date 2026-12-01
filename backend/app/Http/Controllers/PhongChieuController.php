<?php

namespace App\Http\Controllers;

use App\Models\GheNgoi;
use App\Models\PhongChieu;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PhongChieuController extends Controller
{
    public function index()
    {
        $danhSach = PhongChieu::withCount('gheNgoi')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'message' => 'Thành công!',
            'data' => $danhSach
        ], 200);
    }

    // Lấy chi tiết 1 phòng kèm toàn bộ sơ đồ ghế
    public function show($id)
    {
        $phong = PhongChieu::with('gheNgoi')->find($id);
        if (!$phong) {
            return response()->json(['message' => 'Lỗi! Không tìm thấy phòng.'], 404);
        }

        return response()->json([
            'message' => 'Thành công!',
            'data' => $phong
        ], 200);
    }

    public function store(Request $request)
    {
        $validated = $this->validatePhong($request);

        $phong = DB::transaction(function () use ($validated) {
            $phong = PhongChieu::create($validated);
            $this->taoSoDoGhe($phong->id, (int) $phong->suc_chua);
            return $phong;
        });

        return response()->json([
            'message' => 'Thành công!',
            'data' => $phong->load('gheNgoi')
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $phong = PhongChieu::find($id);
        if (!$phong) {
            return response()->json(['message' => 'Lỗi! Không tìm thấy phòng.'], 404);
        }

        // Truyền $id để bỏ qua chính phòng đang sửa khi kiểm tra trùng tên
        $validated = $this->validatePhong($request, $id);
        $doiSucChua = (int) $validated['suc_chua'] !== (int) $phong->suc_chua;
        $doiLoaiPhong = $validated['loai_phong'] !== $phong->loai_phong;

        if ($doiSucChua) {
            $daCoSuatChieu = DB::table('suat_chieu')
                ->where('phong_chieu_id', $id)
                ->exists();

            if ($daCoSuatChieu) {
                return response()->json([
                    'message' => 'Phòng đã có suất chiếu, không thể đổi sức chứa làm lệch sơ đồ ghế.'
                ], 422);
            }
        }

        if ($doiLoaiPhong) {
            $dangCoSuatChuaChieu = DB::table('suat_chieu')
                ->where('phong_chieu_id', $id)
                ->whereRaw("CONCAT(ngay_chieu, ' ', gio_ket_thuc) >= ?", [now()])
                ->exists();

            if ($dangCoSuatChuaChieu) {
                return response()->json([
                    'message' => 'Phòng đang có suất chiếu chưa kết thúc, không thể đổi loại phòng (2D/3D/IMAX).'
                ], 422);
            }
        }

        DB::transaction(function () use ($phong, $validated, $doiSucChua) {
            $phong->update($validated);

            if ($doiSucChua || $phong->gheNgoi()->count() === 0) {
                GheNgoi::where('phong_chieu_id', $phong->id)->delete();
                $this->taoSoDoGhe($phong->id, (int) $phong->suc_chua);
            }
        });

        return response()->json([
            'message' => 'Sửa thành công!',
            'data' => $phong->load('gheNgoi')
        ], 200);
    }

    public function destroy($id)
    {
        $phong = PhongChieu::find($id);
        if (!$phong) {
            return response()->json(['message' => 'Lỗi!'], 404);
        }

        $daCoSuatChieu = DB::table('suat_chieu')
            ->where('phong_chieu_id', $id)
            ->exists();

        if ($daCoSuatChieu) {
            return response()->json([
                'message' => 'Không thể xóa phòng này vì đang có suất chiếu liên kết.'
            ], 422);
        }

        DB::transaction(function () use ($phong) {
            GheNgoi::where('phong_chieu_id', $phong->id)->delete();
            $phong->delete();
        });

        return response()->json(['message' => 'Xóa thành công!'], 200);
    }

    // Đổi loại 1 ghế cụ thể (thuong <-> vip)
   public function capNhatLoaiGhe(Request $request, $gheId)
    {
        $ghe = GheNgoi::find($gheId);
        if (!$ghe) {
            return response()->json(['message' => 'Không tìm thấy ghế.'], 404);
        }

        $validated = $request->validate([
            'loai_ghe' => 'required|in:thuong,vip',
        ]);

        $dangCoVeHoatDong = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->where('ve_ban.ghe_id', $gheId)
            ->where('ve_ban.trang_thai_ve', 'hop_le')
            ->whereRaw("CONCAT(suat_chieu.ngay_chieu, ' ', suat_chieu.gio_ket_thuc) >= ?", [now()])
            ->exists();

        if ($dangCoVeHoatDong) {
            return response()->json([
                'message' => "Ghế {$ghe->hang_ghe}{$ghe->so_ghe} đang có khách đặt vé ở suất chiếu chưa kết thúc, không thể đổi loại ghế."
            ], 422);
        }

        $ghe->update(['loai_ghe' => $validated['loai_ghe']]);

        return response()->json([
            'message' => 'Cập nhật ghế thành công!',
            'data' => $ghe
        ], 200);
    }

    // Đổi loại ghế cho cả 1 hàng (chặn nếu có bất kỳ ghế nào trong hàng đang có vé đặt)
    public function capNhatLoaiHangGhe(Request $request, $phongId)
    {
        $validated = $request->validate([
            'hang_ghe' => 'required|string|max:10',
            'loai_ghe' => 'required|in:thuong,vip',
        ]);

        $gheIds = GheNgoi::where('phong_chieu_id', $phongId)
            ->where('hang_ghe', $validated['hang_ghe'])
            ->pluck('id');

        $dangCoVeHoatDong = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->whereIn('ve_ban.ghe_id', $gheIds)
            ->where('ve_ban.trang_thai_ve', 'hop_le')
            ->whereRaw("CONCAT(suat_chieu.ngay_chieu, ' ', suat_chieu.gio_ket_thuc) >= ?", [now()])
            ->exists();

        if ($dangCoVeHoatDong) {
            return response()->json([
                'message' => "Hàng {$validated['hang_ghe']} đang có ghế được khách đặt ở suất chiếu chưa kết thúc, không thể đổi loại ghế cả hàng."
            ], 422);
        }

        GheNgoi::where('phong_chieu_id', $phongId)
            ->where('hang_ghe', $validated['hang_ghe'])
            ->update(['loai_ghe' => $validated['loai_ghe']]);

        return response()->json([
            'message' => 'Đã cập nhật loại ghế cho hàng ' . $validated['hang_ghe']
        ], 200);
    }

    // Ràng buộc sức chứa tối đa 150 ghế
    private function validatePhong(Request $request, $ignoreId = null): array
    {
        $uniqueRule = 'unique:phong_chieu,ten_phong' . ($ignoreId ? ',' . $ignoreId : '');

        return $request->validate([
            'ten_phong'  => ['required', 'string', 'max:255', $uniqueRule],
            'loai_phong' => 'required|in:2D,3D,IMAX',
            'suc_chua'   => [
                'required',
                'integer',
                function ($attribute, $value, $fail) use ($request) {
                    $loai = $request->input('loai_phong');
                    if ($loai === '3D' && ($value < 30 || $value > 100)) {
                        $fail('Phòng 3D phải từ 30 đến 100 ghế.');
                    }
                    if ($loai === '2D' && ($value < 40 || $value > 150)) {
                        $fail('Phòng 2D phải từ 40 đến 150 ghế.');
                    }
                    if ($loai === 'IMAX' && ($value < 80 || $value > 150)) {
                        $fail('Phòng IMAX phải từ 80 đến 150 ghế.');
                    }
                }
            ],
        ], [
            'ten_phong.unique' => 'Tên phòng chiếu này đã tồn tại.',
        ]);
    }

    // Tự động sinh ghế (<=100: 10 ghế/hàng, 101-150: 15 ghế/hàng -> tối đa 10 hàng A-J rất đẹp mắt)
    // Ưu tiên dàn đủ 15 ghế/hàng ngang khớp màn hình trước rồi mới xuống hàng dọc
    private function taoSoDoGhe(int $phongChieuId, int $sucChua): void
    {
        $soGheMoiHang = 15;
        $tongSoHang = (int) ceil($sucChua / $soGheMoiHang);
        $soHangVip = $tongSoHang >= 4 ? 2 : 1;

        $danhSachGhe = [];
        $daTao = 0;

        for ($h = 0; $h < $tongSoHang; $h++) {
            $hangGhe = chr(65 + $h);
            $laHangVip = $h >= ($tongSoHang - $soHangVip);

            for ($s = 1; $s <= $soGheMoiHang && $daTao < $sucChua; $s++) {
                $danhSachGhe[] = [
                    'phong_chieu_id' => $phongChieuId,
                    'hang_ghe' => $hangGhe,
                    'so_ghe' => $s,
                    'loai_ghe' => $laHangVip ? 'vip' : 'thuong',
                ];
                $daTao++;
            }
        }

        GheNgoi::insert($danhSachGhe);
    }
}