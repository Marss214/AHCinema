<?php

namespace App\Http\Controllers;

use App\Models\Phim;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PhimController extends Controller
{
    // Lấy danh sách phim (có thể lọc theo ?trang_thai=dang_chieu)
    public function index(Request $request)
    {
        $query = Phim::orderByDesc('id');

        if ($request->filled('trang_thai')) {
            $query->where('trang_thai', $request->trang_thai);
        }

        if ($request->filled('the_loai')) {
            $query->where('the_loai', 'like', '%' . $request->the_loai . '%');
        }

        return response()->json($query->get());
    }

    // Xem chi tiết 1 phim
    public function show($id)
    {
        $phim = Phim::find($id);
        if (!$phim) {
            return response()->json(['message' => 'Không tìm thấy phim'], 404);
        }

        return response()->json($phim);
    }

    // Thêm phim mới
    public function store(Request $request)
    {
        $validated = $request->validate([
            'tieu_de' => 'required|string|max:255',
            'the_loai' => 'nullable|string|max:255',
            'mo_ta' => 'nullable|string',
            'thoi_luong' => 'required|integer|min:1|max:500',
            'ngay_cong_chieu' => 'nullable|date|after_or_equal:today',
            'anh_poster' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
            'link_trailer' => 'nullable|string|max:255',
            'trang_thai' => 'required|in:dang_chieu,sap_chieu,ngung_chieu',
        ], [
            'tieu_de.required' => 'Tên phim không được để trống',
            'thoi_luong.required' => 'Thời lượng phim không được để trống',
            'anh_poster.image' => 'File tải lên phải là hình ảnh',
            'anh_poster.max' => 'Dung lượng ảnh tối đa là 2MB',
        ]);

        if ($request->hasFile('anh_poster')) {
            $file = $request->file('anh_poster');
            $fileName = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
            $file->move(public_path('uploads/posters'), $fileName);
            $validated['anh_poster'] = url('uploads/posters/' . $fileName);
        }

        $phim = Phim::create($validated);
        return response()->json($phim, 201);
    }

    // Cập nhật phim
    public function update(Request $request, $id)
    {
        $phim = Phim::find($id);
        if (!$phim) {
            return response()->json(['message' => 'Không tìm thấy phim'], 404);
        }

        $validated = $request->validate([
            'tieu_de' => 'required|string|max:255',
            'the_loai' => 'nullable|string|max:255',
            'mo_ta' => 'nullable|string',
            'thoi_luong' => 'required|integer|min:1|max:500',
            'ngay_cong_chieu' => 'nullable|date',
            'anh_poster' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
            'link_trailer' => 'nullable|string|max:255',
            'trang_thai' => 'required|in:dang_chieu,sap_chieu,ngung_chieu',
        ], [
            'anh_poster.image' => 'File tải lên phải là hình ảnh',
            'anh_poster.max' => 'Dung lượng ảnh tối đa là 2MB',
        ]);

        $suatChuaKetThucIds = collect();

        // Kiểm tra nghiệp vụ khi chuyển phim sang Ngừng chiếu
        if ($validated['trang_thai'] === 'ngung_chieu' && $phim->trang_thai !== 'ngung_chieu') {
            $suatChuaKetThucIds = DB::table('suat_chieu')
                ->where('phim_id', $phim->id)
                ->whereRaw("CONCAT(ngay_chieu, ' ', gio_ket_thuc) >= ?", [now()->format('Y-m-d H:i:s')])
                ->pluck('id');

            if ($suatChuaKetThucIds->isNotEmpty()) {
                $coSuatDaBanVe = DB::table('ve_ban')
                    ->whereIn('suat_chieu_id', $suatChuaKetThucIds)
                    ->exists();

                if ($coSuatDaBanVe) {
                    return response()->json([
                        'message' => 'Phim vẫn còn suất chiếu sắp tới đã có khách đặt vé, không thể chuyển sang Ngừng chiếu.'
                    ], 422);
                }
            }
        }

        if ($request->hasFile('anh_poster')) {
            $file = $request->file('anh_poster');
            $fileName = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
            $file->move(public_path('uploads/posters'), $fileName);
            $validated['anh_poster'] = url('uploads/posters/' . $fileName);
        } else {
            unset($validated['anh_poster']);
        }

        DB::transaction(function () use ($phim, $validated, $suatChuaKetThucIds) {
            // Dọn các suất chiếu tương lai chưa ai đặt vé (giữ nguyên toàn bộ suất quá khứ)
            if ($suatChuaKetThucIds->isNotEmpty()) {
                DB::table('suat_chieu')->whereIn('id', $suatChuaKetThucIds)->delete();
            }

            $phim->update($validated);
        });

        return response()->json($phim);
    }

    // Xóa phim (Cách 1: Chặn nếu phim vẫn còn bất kỳ suất chiếu nào)
    // Xóa phim (Chặn nếu phim vẫn còn bất kỳ suất chiếu nào và báo rõ số lượng)
    public function destroy($id)
    {
        $phim = Phim::find($id);
        if (!$phim) {
            return response()->json(['message' => 'Không tìm thấy phim'], 404);
        }

        $soLuongSuatChieu = DB::table('suat_chieu')
            ->where('phim_id', $id)
            ->count();

        if ($soLuongSuatChieu > 0) {
            return response()->json([
                'message' => "Phim đang có {$soLuongSuatChieu} suất chiếu, không thể xóa. Hãy xóa hết suất chiếu trống trước hoặc đổi trạng thái sang \"Ngừng chiếu\" để lưu trữ.",
                'so_luong_suat_chieu' => $soLuongSuatChieu,
            ], 422);
        }
//
        $phim->delete();
        return response()->json(['message' => 'Đã xóa phim thành công']);
    }
}