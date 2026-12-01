<?php

namespace App\Http\Controllers;

use App\Models\Phim;
use App\Models\PhongChieu;
use App\Models\SuatChieu;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SuatChieuController extends Controller
{
    private const THOI_GIAN_DON_PHONG = 15; // phút

    // Lấy danh sách suất chiếu (có hỗ trợ lọc theo ngày, phòng, phim)
    public function index(Request $request)
    {
        $query = SuatChieu::with(['phim', 'phongChieu'])
            ->orderBy('ngay_chieu', 'asc')
            ->orderBy('gio_bat_dau', 'asc');

        if ($request->filled('ngay_chieu')) {
            $query->where('ngay_chieu', $request->ngay_chieu);
        }

        if ($request->filled('phong_chieu_id')) {
            $query->where('phong_chieu_id', $request->phong_chieu_id);
        }

        if ($request->filled('phim_id')) {
            $query->where('phim_id', $request->phim_id);
        }

        return response()->json([
            'message' => 'Thành công!',
            'data' => $query->get(),
        ], 200);
    }

    // Chi tiết 1 suất chiếu
    public function show($id)
    {
        $suatChieu = SuatChieu::with(['phim', 'phongChieu'])->find($id);
        if (!$suatChieu) {
            return response()->json(['message' => 'Không tìm thấy suất chiếu.'], 404);
        }

        return response()->json([
            'message' => 'Thành công!',
            'data' => $suatChieu,
        ], 200);
    }

    // Thêm suất chiếu mới
    public function store(Request $request)
    {
        $ketQua = $this->validateVaTinhGio($request);
        if (isset($ketQua['error'])) {
            return response()->json(['message' => $ketQua['error']], 422);
        }

        $suatChieu = SuatChieu::create($ketQua['payload']);

        return response()->json([
            'message' => 'Tạo suất chiếu thành công!',
            'data' => $suatChieu->load(['phim', 'phongChieu']),
        ], 201);
    }

    // Cập nhật suất chiếu
    public function update(Request $request, $id)
    {
        $suatChieu = SuatChieu::find($id);
        if (!$suatChieu) {
            return response()->json(['message' => 'Không tìm thấy suất chiếu.'], 404);
        }

        $daCoVe = DB::table('ve_ban')->where('suat_chieu_id', $id)->exists();
        if ($daCoVe) {
            return response()->json([
                'message' => 'Suất chiếu này đã có khách đặt vé, không thể chỉnh sửa lịch hoặc giá vé.'
            ], 422);
        }

        $ketQua = $this->validateVaTinhGio($request, $id);
        if (isset($ketQua['error'])) {
            return response()->json(['message' => $ketQua['error']], 422);
        }

        $suatChieu->update($ketQua['payload']);

        return response()->json([
            'message' => 'Cập nhật suất chiếu thành công!',
            'data' => $suatChieu->load(['phim', 'phongChieu']),
        ], 200);
    }

    // Xóa suất chiếu
    public function destroy($id)
    {
        $suatChieu = SuatChieu::find($id);
        if (!$suatChieu) {
            return response()->json(['message' => 'Không tìm thấy suất chiếu.'], 404);
        }

        $daCoVe = DB::table('ve_ban')->where('suat_chieu_id', $id)->exists();
        if ($daCoVe) {
            return response()->json([
                'message' => 'Không thể xóa suất chiếu này vì đã có vé bán liên kết.'
            ], 422);
        }

        $suatChieu->delete();

        return response()->json(['message' => 'Xóa suất chiếu thành công!'], 200);
    }

    // Gom toàn bộ logic validate, tính giờ kết thúc và chống trùng lịch
    private function validateVaTinhGio(Request $request, $ignoreId = null): array
    {
        $validated = $request->validate([
            'phim_id'        => 'required|integer|exists:phim,id',
            'phong_chieu_id' => 'required|integer|exists:phong_chieu,id',
            'ngay_chieu'     => 'required|date_format:Y-m-d',
            'gio_bat_dau'    => 'required|regex:/^\d{2}:\d{2}(:\d{2})?$/',
            'gia_ve'         => 'required|numeric|min:10000|max:1000000',
        ], [
            'phim_id.required'        => 'Vui lòng chọn phim.',
            'phim_id.exists'          => 'Phim không tồn tại.',
            'phong_chieu_id.required' => 'Vui lòng chọn phòng chiếu.',
            'phong_chieu_id.exists'   => 'Phòng chiếu không tồn tại.',
            'ngay_chieu.required'     => 'Vui lòng chọn ngày chiếu.',
            'gio_bat_dau.required'    => 'Vui lòng nhập giờ bắt đầu.',
            'gia_ve.min'              => 'Giá vé cơ bản tối thiểu là 10.000đ.',
        ]);

        // 1. Kiểm tra trạng thái phim
        $phim = Phim::find($validated['phim_id']);
        if ($phim->trang_thai === 'ngung_chieu') {
            return ['error' => 'Phim này đã ngừng chiếu, không thể xếp suất chiếu mới.'];
        }

        // 2. Kiểm tra phòng chiếu đã có sơ đồ ghế chưa
        $phong = PhongChieu::withCount('gheNgoi')->find($validated['phong_chieu_id']);
        if ($phong->ghe_ngoi_count === 0) {
            return ['error' => 'Phòng chiếu này chưa có sơ đồ ghế, vui lòng thiết lập ghế trước.'];
        }

        // 3. Tính thời gian bắt đầu & kết thúc theo giờ Việt Nam
        $gioBatDauChuan = substr($validated['gio_bat_dau'], 0, 5); // HH:mm
        $batDau = Carbon::createFromFormat(
            'Y-m-d H:i',
            $validated['ngay_chieu'] . ' ' . $gioBatDauChuan,
            'Asia/Ho_Chi_Minh'
        );

        if ($batDau->isPast()) {
            return ['error' => 'Không thể xếp suất chiếu ở thời điểm trong quá khứ.'];
        }

        $ketThuc = $batDau->copy()->addMinutes((int) $phim->thoi_luong + self::THOI_GIAN_DON_PHONG);

        if ($ketThuc->toDateString() !== $batDau->toDateString()) {
            return ['error' => 'Suất chiếu kết thúc quá 23:59 trong ngày (đã tính 15 phút dọn phòng), vui lòng chọn giờ sớm hơn.'];
        }

        $gioBatDauStr = $batDau->format('H:i:s');
        $gioKetThucStr = $ketThuc->format('H:i:s');

        // 4. Kiểm tra trùng lịch trong cùng phòng và cùng ngày
        $trungLich = SuatChieu::with('phim')
            ->where('phong_chieu_id', $validated['phong_chieu_id'])
            ->where('ngay_chieu', $validated['ngay_chieu'])
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->where('gio_bat_dau', '<', $gioKetThucStr)
            ->where('gio_ket_thuc', '>', $gioBatDauStr)
            ->first();

        if ($trungLich) {
            $tenPhimTrung = $trungLich->phim->tieu_de ?? 'một phim khác';
            $tu = substr($trungLich->gio_bat_dau, 0, 5);
            $den = substr($trungLich->gio_ket_thuc, 0, 5);
            return [
                'error' => "Trùng lịch tại {$phong->ten_phong}! Khung giờ {$tu} - {$den} đã có phim \"{$tenPhimTrung}\"."
            ];
        }

        return [
            'payload' => [
                'phim_id'        => $validated['phim_id'],
                'phong_chieu_id' => $validated['phong_chieu_id'],
                'ngay_chieu'     => $validated['ngay_chieu'],
                'gio_bat_dau'    => $gioBatDauStr,
                'gio_ket_thuc'   => $gioKetThucStr,
                'gia_ve'         => $validated['gia_ve'],
            ],
        ];
    }
}