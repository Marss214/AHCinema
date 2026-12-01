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

        $validated = $this->validatePhong($request);
        $doiSucChua = (int) $validated['suc_chua'] !== (int) $phong->suc_chua;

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

        DB::transaction(function () use ($phong, $validated, $doiSucChua) {
            $phong->update($validated);

            // Nếu đổi sức chứa (hoặc phòng cũ chưa có ghế nào) thì tự sinh lại sơ đồ ghế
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

        $ghe->update(['loai_ghe' => $validated['loai_ghe']]);

        return response()->json([
            'message' => 'Cập nhật ghế thành công!',
            'data' => $ghe
        ], 200);
    }

    // Đổi loại ghế cho cả 1 hàng (ví dụ đổi cả hàng D sang VIP)
    public function capNhatLoaiHangGhe(Request $request, $phongId)
    {
        $validated = $request->validate([
            'hang_ghe' => 'required|string|max:10',
            'loai_ghe' => 'required|in:thuong,vip',
        ]);

        GheNgoi::where('phong_chieu_id', $phongId)
            ->where('hang_ghe', $validated['hang_ghe'])
            ->update(['loai_ghe' => $validated['loai_ghe']]);

        return response()->json([
            'message' => 'Đã cập nhật loại ghế cho hàng ' . $validated['hang_ghe']
        ], 200);
    }

    // Gom chung logic validate 2D/3D/IMAX cho cả store và update
    private function validatePhong(Request $request): array
    {
        return $request->validate([
            'ten_phong'  => 'required|string|max:255',
            'loai_phong' => 'required|in:2D,3D,IMAX',
            'suc_chua'   => [
                'required',
                'integer',
                function ($attribute, $value, $fail) use ($request) {
                    $loai = $request->input('loai_phong');
                    if ($loai === '2D' && ($value < 50 || $value > 300)) {
                        $fail('Phòng 2D phải từ 50 đến 300 ghế.');
                    }
                    if ($loai === '3D' && ($value < 30 || $value > 100)) {
                        $fail('Phòng 3D (VIP) phải từ 30 đến 100 ghế.');
                    }
                    if ($loai === 'IMAX' && ($value < 200 || $value > 500)) {
                        $fail('Phòng IMAX phải từ 200 đến 500 ghế.');
                    }
                }
            ],
        ]);
    }

    // Tự động sinh ghế (2 hàng cuối mặc định là VIP)
    private function taoSoDoGhe(int $phongChieuId, int $sucChua): void
    {
        $soGheMoiHang = $sucChua <= 100 ? 10 : ($sucChua <= 240 ? 15 : 20);
        $tongSoHang = (int) ceil($sucChua / $soGheMoiHang);
        $soHangVip = $tongSoHang >= 3 ? 2 : 1;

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