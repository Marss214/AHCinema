<?php

namespace App\Http\Controllers;

use App\Models\VeBan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Support\Carbon;

class VeBanController extends Controller
{
    private const PHU_THU_VIP = 20000;
    private const THOI_GIAN_GIU_GHE_PHUT = 10;

    // Tự động hủy các vé giữ chỗ quá 10 phút chưa thanh toán để nhả ghế
    private function huyVeHetHan(): void
    {
        $hanChot = now()->subMinutes(self::THOI_GIAN_GIU_GHE_PHUT);

        DB::table('ve_ban')
            ->where('trang_thai_thanh_toan', 'cho_thanh_toan')
            ->where('created_at', '<', $hanChot)
            ->update([
                'trang_thai_thanh_toan' => 'het_han',
                'trang_thai_ve'         => 'da_huy',
            ]);
    }

    // 1. Lấy thông tin suất chiếu + sơ đồ ghế
    public function soDoGhe($suatChieuId)
    {
        $this->huyVeHetHan();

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

        // Ghế đang bị khóa gồm cả ghế đã thanh toán lẫn ghế đang giữ chỗ chờ thanh toán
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
            'suat_chieu'    => $suat,
            'phu_thu_vip'   => self::PHU_THU_VIP,
            'danh_sach_ghe' => $dsGhe,
        ], 200);
    }

    // 2. Tạo vé (mặc định giữ ghế chờ thanh toán 10 phút; nhân viên quầy có thể truyền thanh_toan_ngay)
    public function store(Request $request)
    {
        $this->huyVeHetHan();
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            'suat_chieu_id' => 'required|integer|exists:suat_chieu,id',
            'ghe_ids'       => 'required|array|min:1|max:8',
            'ghe_ids.*'     => 'required|integer|distinct',
            'che_do'        => 'nullable|in:cho_thanh_toan,thanh_toan_ngay',
        ], [
            'suat_chieu_id.required' => 'Vui lòng chọn suất chiếu.',
            'suat_chieu_id.exists'   => 'Suất chiếu không tồn tại.',
            'ghe_ids.required'       => 'Vui lòng chọn ít nhất 1 ghế.',
            'ghe_ids.min'            => 'Vui lòng chọn ít nhất 1 ghế.',
            'ghe_ids.max'            => 'Mỗi lần chỉ được đặt tối đa 8 ghế.',
        ]);

        $suat = DB::table('suat_chieu')->where('id', $validated['suat_chieu_id'])->first();

        $mocGio = $user->vai_tro === 'nhan_vien'
            ? $suat->ngay_chieu . ' ' . $suat->gio_ket_thuc
            : $suat->ngay_chieu . ' ' . $suat->gio_bat_dau;

        if ($mocGio <= now()->format('Y-m-d H:i:s')) {
            return response()->json([
                'message' => 'Suất chiếu này đã bắt đầu hoặc đã kết thúc, không thể đặt vé.',
            ], 422);
        }

        $gheIds = array_map('intval', $validated['ghe_ids']);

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

        // Chỉ nhân viên/admin mới được đặt chế độ thanh_toan_ngay bỏ qua bước Checkout
        $thanhToanNgay = ($validated['che_do'] ?? 'cho_thanh_toan') === 'thanh_toan_ngay'
            && in_array($user->vai_tro, ['nhan_vien', 'admin'], true);

        $trangThaiTT = $thanhToanNgay ? 'da_thanh_toan' : 'cho_thanh_toan';
        $trangThaiVe = $thanhToanNgay ? 'hop_le' : 'cho_thanh_toan';

        $ketQua = DB::transaction(function () use ($user, $suat, $gheIds, $dsGhe, $trangThaiTT, $trangThaiVe) {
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
                    'trang_thai_thanh_toan' => $trangThaiTT,
                    'trang_thai_ve'         => $trangThaiVe,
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
                'tickets'         => $dsVeTao,
                'tong_thanh_toan' => $tongThanhToan,
            ];
        });

        if (!empty($ketQua['error'])) {
            return response()->json(['message' => $ketQua['error']], 422);
        }

        return response()->json([
            'message'         => $thanhToanNgay ? 'Đặt vé thành công!' : 'Đã giữ ghế thành công! Vui lòng hoàn tất thanh toán.',
            'tong_thanh_toan' => $ketQua['tong_thanh_toan'],
            'giu_ghe_giay'    => self::THOI_GIAN_GIU_GHE_PHUT * 60,
            'data'            => $ketQua['tickets'],
        ], 201);
    }

    // 3. Xác nhận hoàn tất thanh toán cho các vé đang giữ chỗ
    public function xacNhanThanhToan(Request $request)
    {
        $this->huyVeHetHan();
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            've_ids'   => 'required|array|min:1',
            've_ids.*' => 'required|integer',
        ]);

        $veIds = array_map('intval', $validated['ve_ids']);

        $dsVe = VeBan::where('nguoi_dung_id', $user->id)
            ->whereIn('id', $veIds)
            ->where('trang_thai_thanh_toan', 'cho_thanh_toan')
            ->get();

        if ($dsVe->count() !== count($veIds)) {
            return response()->json([
                'message' => 'Phiên giữ ghế đã hết hạn hoặc đã bị hủy. Vui lòng chọn ghế lại.',
            ], 422);
        }

        DB::table('ve_ban')
            ->where('nguoi_dung_id', $user->id)
            ->whereIn('id', $veIds)
            ->update([
                'trang_thai_thanh_toan' => 'da_thanh_toan',
                'trang_thai_ve'         => 'hop_le',
            ]);

        return response()->json([
            'message' => 'Thanh toán thành công! Vé điện tử đã sẵn sàng.',
            'data'    => $dsVe->map(fn ($v) => [
                'id'            => $v->id,
                'ma_ve'         => $v->ma_ve,
                'tong_tien'     => (float) $v->tong_tien,
                'trang_thai_ve' => 'hop_le',
            ]),
        ], 200);
    }

    // 4. Hủy phiên thanh toán và nhả ghế ngay lập tức
    public function huyThanhToan(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            've_ids'   => 'required|array|min:1',
            've_ids.*' => 'required|integer',
        ]);

        DB::table('ve_ban')
            ->where('nguoi_dung_id', $user->id)
            ->whereIn('id', array_map('intval', $validated['ve_ids']))
            ->where('trang_thai_thanh_toan', 'cho_thanh_toan')
            ->update([
                'trang_thai_thanh_toan' => 'da_huy',
                'trang_thai_ve'         => 'da_huy',
            ]);

        return response()->json([
            'message' => 'Đã hủy giao dịch và nhả ghế.',
        ], 200);
    }

    // 5. Lấy lịch sử vé của tài khoản đang đăng nhập
    public function veCuaToi(Request $request)
    {
        $this->huyVeHetHan();
        $user = $request->attributes->get('auth_user');
        $bayGio = now()->format('Y-m-d H:i:s');

        $dsVe = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->where('ve_ban.nguoi_dung_id', $user->id)
            ->where('ve_ban.trang_thai_thanh_toan', '!=', 'cho_thanh_toan')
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
            ->get()
            ->map(function ($ve) use ($bayGio) {
                $thoiDiemKetThuc = $ve->ngay_chieu . ' ' . $ve->gio_ket_thuc;
                $daQuaGio = $ve->trang_thai_ve === 'hop_le' && $thoiDiemKetThuc < $bayGio;

                $ve->da_qua_gio = $daQuaGio;
                if ($daQuaGio) {
                    $ve->trang_thai_ve = 'het_han';
                }
                return $ve;
            });

        return response()->json([
            'message' => 'Thành công!',
            'data'    => $dsVe,
        ], 200);
    }

    // 6. Webhook nhận thông báo chuyển khoản tự động từ SePay
    public function webhookSepay(Request $request)
    {
        // Kiểm tra API Key từ Header Authorization: Apikey <KEY>
        $expectedKey = env('SEPAY_WEBHOOK_API_KEY');
        if ($expectedKey) {
            $authHeader = trim((string) $request->header('Authorization', ''));
            if ($authHeader !== 'Apikey ' . $expectedKey) {
                return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
            }
        }

        // Chỉ xử lý giao dịch tiền vào
        if ($request->input('transferType') !== 'in') {
            return response()->json(['success' => true, 'message' => 'Bỏ qua giao dịch tiền ra'], 200);
        }

        $soTienNhan = (float) $request->input('transferAmount', 0);
        $noiDung = (string) $request->input('content', '');

        // Tìm mã vé dạng AH261204BQOZQH hoặc AH261204-BQOZQH trong nội dung chuyển khoản
        if (!preg_match('/AH(\d{6})-?([A-Z0-9]{6})/i', $noiDung, $matches)) {
            return response()->json(['success' => true, 'message' => 'Không tìm thấy mã vé trong nội dung'], 200);
        }

        $maVeChuan = strtoupper('AH' . $matches[1] . '-' . $matches[2]);

        $veGoc = VeBan::where('ma_ve', $maVeChuan)->first();
        if (!$veGoc) {
            return response()->json(['success' => true, 'message' => 'Không tìm thấy vé'], 200);
        }

        if ($veGoc->trang_thai_thanh_toan === 'da_thanh_toan') {
            return response()->json(['success' => true, 'message' => 'Vé đã thanh toán trước đó'], 200);
        }

        if ($veGoc->trang_thai_thanh_toan !== 'cho_thanh_toan') {
            return response()->json(['success' => true, 'message' => 'Đơn vé đã hết hạn hoặc bị hủy'], 200);
        }

        // Gom tất cả các vé đặt cùng 1 lần (cùng user, cùng suất chiếu, tạo trong vòng ±10 giây)
        $mocThoiGian = Carbon::parse($veGoc->created_at);
        $dsVeCungDon = VeBan::where('nguoi_dung_id', $veGoc->nguoi_dung_id)
            ->where('suat_chieu_id', $veGoc->suat_chieu_id)
            ->where('trang_thai_thanh_toan', 'cho_thanh_toan')
            ->whereBetween('created_at', [
                $mocThoiGian->copy()->subSeconds(10),
                $mocThoiGian->copy()->addSeconds(10),
            ])
            ->get();

        $tongCanThanhToan = (float) $dsVeCungDon->sum('tong_tien');

        if ($soTienNhan < $tongCanThanhToan) {
            return response()->json([
                'success' => true,
                'message' => 'Số tiền chuyển khoản chưa đủ tổng đơn hàng',
            ], 200);
        }

        // Cập nhật toàn bộ vé trong đơn sang đã thanh toán & hợp lệ
        DB::table('ve_ban')
            ->whereIn('id', $dsVeCungDon->pluck('id')->all())
            ->update([
                'trang_thai_thanh_toan' => 'da_thanh_toan',
                'trang_thai_ve'         => 'hop_le',
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Đã kích hoạt vé thành công',
        ], 200);
    }

    // 7. API để Frontend gọi kiểm tra định kỳ (polling) xem Webhook đã kích hoạt vé chưa
    public function kiemTraTrangThai(Request $request)
    {
        $this->huyVeHetHan();
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            've_ids'   => 'required|array|min:1',
            've_ids.*' => 'required|integer',
        ]);

        $veIds = array_map('intval', $validated['ve_ids']);

        $dsVe = VeBan::where('nguoi_dung_id', $user->id)
            ->whereIn('id', $veIds)
            ->get();

        if ($dsVe->isEmpty()) {
            return response()->json([
                'da_thanh_toan' => false,
                'da_huy'        => true,
            ], 200);
        }

        $daThanhToanHet = $dsVe->every(fn ($v) => $v->trang_thai_thanh_toan === 'da_thanh_toan');
        $biHuy = $dsVe->contains(fn ($v) => $v->trang_thai_ve === 'da_huy');

        return response()->json([
            'da_thanh_toan' => $daThanhToanHet,
            'da_huy'        => $biHuy,
        ], 200);
    }
    // 8. [Nhân viên] Lấy danh sách suất chiếu theo ngày (mặc định hôm nay) kèm số ghế đã bán
    public function lichChieuHomNay(Request $request)
    {
        $this->huyVeHetHan();
        $ngay = $request->query('ngay', now()->format('Y-m-d'));

        $dsSuat = DB::table('suat_chieu')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->where('suat_chieu.ngay_chieu', $ngay)
            ->orderBy('suat_chieu.gio_bat_dau')
            ->select(
                'suat_chieu.id',
                'suat_chieu.ngay_chieu',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'suat_chieu.gia_ve',
                'suat_chieu.phong_chieu_id',
                'phim.tieu_de',
                'phim.thoi_luong',
                'phim.anh_poster',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong'
            )
            ->get()
            ->map(function ($suat) {
                $tongGhe = DB::table('ghe_ngoi')
                    ->where('phong_chieu_id', $suat->phong_chieu_id)
                    ->count();

                $gheDaBan = DB::table('ve_ban')
                    ->where('suat_chieu_id', $suat->id)
                    ->where('trang_thai_ve', '!=', 'da_huy')
                    ->count();

                $suat->tong_ghe = $tongGhe;
                $suat->ghe_da_ban = $gheDaBan;
                $suat->ghe_trong = max(0, $tongGhe - $gheDaBan);
                return $suat;
            });

        return response()->json([
            'ngay' => $ngay,
            'data' => $dsSuat,
        ], 200);
    }

    // 9. [Nhân viên] Tra cứu thông tin vé theo mã vé (nhập tay hoặc quét QR)
    public function traCuuVe($maVe)
    {
        $this->huyVeHetHan();
        $maVeClean = strtoupper(trim($maVe));

        $ve = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->leftJoin('nguoi_dung', 've_ban.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->where('ve_ban.ma_ve', $maVeClean)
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
                'phim.tieu_de',
                'phim.anh_poster',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong',
                'ghe_ngoi.hang_ghe',
                'ghe_ngoi.so_ghe',
                'ghe_ngoi.loai_ghe',
                'nguoi_dung.ho_ten as ten_khach',
                'nguoi_dung.email as email_khach'
            )
            ->first();

       if (!$ve) {
            return response()->json([
                'message' => "Không tìm thấy vé có mã {$maVeClean}.",
            ], 404);
        }

        $thoiDiemKetThuc = $ve->ngay_chieu . ' ' . $ve->gio_ket_thuc;
        if ($ve->trang_thai_ve === 'hop_le' && $thoiDiemKetThuc < now()->format('Y-m-d H:i:s')) {
            $ve->trang_thai_ve = 'het_han';
        }

        return response()->json([
            'data' => $ve,
        ], 200);
       
    }

    // 10. [Nhân viên] Xác nhận soát vé (đổi hop_le -> da_su_dung)
    public function xacNhanSoatVe($maVe)
    {
        $this->huyVeHetHan();
        $maVeClean = strtoupper(trim($maVe));

        $ve = VeBan::where('ma_ve', $maVeClean)->first();
        if (!$ve) {
            return response()->json(['message' => 'Không tìm thấy mã vé này.'], 404);
        }

        if ($ve->trang_thai_thanh_toan !== 'da_thanh_toan') {
            return response()->json(['message' => 'Vé chưa hoàn tất thanh toán, không thể vào rạp.'], 422);
        }
        $suat = DB::table('suat_chieu')->where('id', $ve->suat_chieu_id)->first();
        if ($suat && ($suat->ngay_chieu . ' ' . $suat->gio_ket_thuc) < now()->format('Y-m-d H:i:s')) {
            return response()->json(['message' => 'Suất chiếu của vé này đã kết thúc, vé đã hết hạn sử dụng.'], 422);
        }

        if ($ve->trang_thai_ve === 'da_su_dung') {
            return response()->json(['message' => 'Vé này đã được soát trước đó!'], 422);
        }

        if ($ve->trang_thai_ve !== 'hop_le') {
            return response()->json(['message' => 'Vé không hợp lệ hoặc đã bị hủy.'], 422);
        }

        $ve->trang_thai_ve = 'da_su_dung';
        $ve->save();

        return response()->json([
            'message' => "Soát vé {$maVeClean} thành công! Cho phép khách vào phòng chiếu.",
            'data'    => $ve,
        ], 200);
    }
    // 11. [Nhân viên] Thống kê & danh sách vé bán trong ngày
    public function thongKeTrongNgay(Request $request)
    {
        $this->huyVeHetHan();
        $ngay = $request->query('ngay', now()->format('Y-m-d'));
        $bayGio = now()->format('Y-m-d H:i:s');

        // Danh sách vé đã thanh toán được bán trong ngày (hoặc thuộc suất chiếu trong ngày)
        $dsVe = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->leftJoin('nguoi_dung', 've_ban.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->whereDate('ve_ban.created_at', $ngay)
            ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
            ->orderByDesc('ve_ban.id')
            ->select(
                've_ban.id',
                've_ban.ma_ve',
                've_ban.tong_tien',
                've_ban.trang_thai_ve',
                've_ban.created_at',
                'suat_chieu.ngay_chieu',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'phim.tieu_de',
                'phong_chieu.ten_phong',
                'ghe_ngoi.hang_ghe',
                'ghe_ngoi.so_ghe',
                'ghe_ngoi.loai_ghe',
                'nguoi_dung.ho_ten as ten_nguoi_dat',
                'nguoi_dung.vai_tro as vai_tro_nguoi_dat'
            )
            ->get()
            ->map(function ($ve) use ($bayGio) {
                $ketThuc = $ve->ngay_chieu . ' ' . $ve->gio_ket_thuc;
                if ($ve->trang_thai_ve === 'hop_le' && $ketThuc < $bayGio) {
                    $ve->trang_thai_ve = 'het_han';
                }
                return $ve;
            });

        // Tỷ lệ lấp đầy các suất chiếu diễn ra trong ngày
        $suatChieuTrongNgay = DB::table('suat_chieu')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->where('suat_chieu.ngay_chieu', $ngay)
            ->orderBy('suat_chieu.gio_bat_dau')
            ->select(
                'suat_chieu.id',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'suat_chieu.phong_chieu_id',
                'phim.tieu_de',
                'phong_chieu.ten_phong'
            )
            ->get()
            ->map(function ($s) {
                $tongGhe = DB::table('ghe_ngoi')->where('phong_chieu_id', $s->phong_chieu_id)->count();
                $daBan = DB::table('ve_ban')
                    ->where('suat_chieu_id', $s->id)
                    ->where('trang_thai_thanh_toan', 'da_thanh_toan')
                    ->where('trang_thai_ve', '!=', 'da_huy')
                    ->count();

                $s->tong_ghe = $tongGhe;
                $s->da_ban = $daBan;
                $s->ty_le = $tongGhe > 0 ? round(($daBan / $tongGhe) * 100) : 0;
                return $s;
            });

        $tongVe = $dsVe->count();
        $tongDoanhThu = (float) $dsVe->sum('tong_tien');
        $daSoat = $dsVe->where('trang_thai_ve', 'da_su_dung')->count();
        $chuaSoat = $dsVe->where('trang_thai_ve', 'hop_le')->count();
        $banTaiQuay = $dsVe->whereIn('vai_tro_nguoi_dat', ['nhan_vien', 'admin'])->count();
        $banOnline = $tongVe - $banTaiQuay;

        return response()->json([
            'ngay' => $ngay,
            'thong_ke' => [
                'tong_ve'        => $tongVe,
                'tong_doanh_thu' => $tongDoanhThu,
                'da_soat'        => $daSoat,
                'chua_soat'      => $chuaSoat,
                'ban_tai_quay'   => $banTaiQuay,
                'ban_online'     => $banOnline,
            ],
            'suat_chieu'   => $suatChieuTrongNgay,
            'danh_sach_ve' => $dsVe,
        ], 200);
    }
    // 12. [Admin] Thống kê tổng quan Dashboard (chi tiết)
    public function thongKeDashboard(Request $request)
    {
        $this->huyVeHetHan();

        $days = (int) $request->query('days', 7);
        if (!in_array($days, [7, 14, 30], true)) {
            $days = 7;
        }

        $homNay = now()->format('Y-m-d');
        $homQua = now()->subDay()->format('Y-m-d');
        $bayGio = now()->format('Y-m-d H:i:s');
        $dauThang = now()->startOfMonth()->format('Y-m-d 00:00:00');

        $baseQuery = DB::table('ve_ban')
            ->where('trang_thai_thanh_toan', 'da_thanh_toan')
            ->where('trang_thai_ve', '!=', 'da_huy');

        $tongDoanhThu = (float) (clone $baseQuery)->sum('tong_tien');
        $tongVeDaBan = (clone $baseQuery)->count();
        $giaVeTrungBinh = $tongVeDaBan > 0 ? round($tongDoanhThu / $tongVeDaBan) : 0;

        $doanhThuHomNay = (float) (clone $baseQuery)->whereDate('created_at', $homNay)->sum('tong_tien');
        $veBanHomNay = (clone $baseQuery)->whereDate('created_at', $homNay)->count();

        $doanhThuHomQua = (float) (clone $baseQuery)->whereDate('created_at', $homQua)->sum('tong_tien');
        $veBanHomQua = (clone $baseQuery)->whereDate('created_at', $homQua)->count();

        $doanhThuThangNay = (float) (clone $baseQuery)->where('created_at', '>=', $dauThang)->sum('tong_tien');
        $veThangNay = (clone $baseQuery)->where('created_at', '>=', $dauThang)->count();

        $tongKhachHang = DB::table('nguoi_dung')->where('vai_tro', 'khach_hang')->count();
        $tongPhim = DB::table('phim')->count();
        $tongPhong = DB::table('phong_chieu')->count();
        $tongSuatHomNay = DB::table('suat_chieu')->where('ngay_chieu', $homNay)->count();

        // Tỷ trọng kênh bán (Online vs Tại quầy)
        $theoKenh = DB::table('ve_ban')
            ->leftJoin('nguoi_dung', 've_ban.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
            ->where('ve_ban.trang_thai_ve', '!=', 'da_huy')
            ->select('ve_ban.tong_tien', 'nguoi_dung.vai_tro')
            ->get();

        $onlineVe = 0;
        $onlineTien = 0;
        $taiQuayVe = 0;
        $taiQuayTien = 0;

        foreach ($theoKenh as $row) {
            if (in_array($row->vai_tro, ['nhan_vien', 'admin'], true)) {
                $taiQuayVe++;
                $taiQuayTien += (float) $row->tong_tien;
            } else {
                $onlineVe++;
                $onlineTien += (float) $row->tong_tien;
            }
        }

        // Phân bổ trạng thái vé (tính cả vé quá giờ -> het_han)
        $tatCaVe = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->where('ve_ban.trang_thai_thanh_toan', '!=', 'cho_thanh_toan')
            ->select('ve_ban.trang_thai_ve', 'suat_chieu.ngay_chieu', 'suat_chieu.gio_ket_thuc')
            ->get();

        $trangThaiCount = [
            'hop_le'     => 0,
            'da_su_dung' => 0,
            'het_han'    => 0,
            'da_huy'     => 0,
        ];

        foreach ($tatCaVe as $v) {
            if ($v->trang_thai_ve === 'da_huy') {
                $trangThaiCount['da_huy']++;
            } elseif ($v->trang_thai_ve === 'da_su_dung') {
                $trangThaiCount['da_su_dung']++;
            } elseif ($v->trang_thai_ve === 'hop_le') {
                if (($v->ngay_chieu . ' ' . $v->gio_ket_thuc) < $bayGio) {
                    $trangThaiCount['het_han']++;
                } else {
                    $trangThaiCount['hop_le']++;
                }
            }
        }

        // Biểu đồ doanh thu theo khoảng ngày (7 / 14 / 30 ngày)
        $doanhThuTheoNgay = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $ngayObj = now()->subDays($i);
            $ngay = $ngayObj->format('Y-m-d');
            $row = (clone $baseQuery)
                ->whereDate('created_at', $ngay)
                ->selectRaw('COUNT(*) as so_ve, COALESCE(SUM(tong_tien), 0) as doanh_thu')
                ->first();

            $doanhThuTheoNgay[] = [
                'ngay'      => $ngay,
                'nhan'      => $ngayObj->format('d/m'),
                'so_ve'     => (int) ($row->so_ve ?? 0),
                'doanh_thu' => (float) ($row->doanh_thu ?? 0),
            ];
        }

        // Top 5 phim doanh thu cao nhất
        $topPhim = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
            ->where('ve_ban.trang_thai_ve', '!=', 'da_huy')
            ->groupBy('phim.id', 'phim.tieu_de', 'phim.anh_poster')
            ->select(
                'phim.id',
                'phim.tieu_de',
                'phim.anh_poster',
                DB::raw('COUNT(ve_ban.id) as so_ve'),
                DB::raw('SUM(ve_ban.tong_tien) as doanh_thu')
            )
            ->orderByDesc('doanh_thu')
            ->limit(5)
            ->get()
            ->map(function ($p) use ($tongDoanhThu) {
                $p->ty_le_doanh_thu = $tongDoanhThu > 0 ? round(($p->doanh_thu / $tongDoanhThu) * 100, 1) : 0;
                return $p;
            });

        // Tỷ lệ lấp đầy các suất chiếu hôm nay
        $suatChieuHomNay = DB::table('suat_chieu')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->where('suat_chieu.ngay_chieu', $homNay)
            ->orderBy('suat_chieu.gio_bat_dau')
            ->select(
                'suat_chieu.id',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'suat_chieu.phong_chieu_id',
                'phim.tieu_de',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong'
            )
            ->get()
            ->map(function ($s) {
                $tongGhe = DB::table('ghe_ngoi')->where('phong_chieu_id', $s->phong_chieu_id)->count();
                $daBan = DB::table('ve_ban')
                    ->where('suat_chieu_id', $s->id)
                    ->where('trang_thai_thanh_toan', 'da_thanh_toan')
                    ->where('trang_thai_ve', '!=', 'da_huy')
                    ->count();

                $s->tong_ghe = $tongGhe;
                $s->da_ban = $daBan;
                $s->ty_le = $tongGhe > 0 ? round(($daBan / $tongGhe) * 100) : 0;
                return $s;
            });

        // 10 giao dịch đặt vé gần nhất
        $giaoDichGanDay = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->leftJoin('nguoi_dung', 've_ban.nguoi_dung_id', '=', 'nguoi_dung.id')
            ->where('ve_ban.trang_thai_thanh_toan', 'da_thanh_toan')
            ->orderByDesc('ve_ban.id')
            ->limit(10)
            ->select(
                've_ban.id',
                've_ban.ma_ve',
                've_ban.tong_tien',
                've_ban.trang_thai_ve',
                've_ban.created_at',
                'suat_chieu.ngay_chieu',
                'suat_chieu.gio_bat_dau',
                'suat_chieu.gio_ket_thuc',
                'phim.tieu_de',
                'phong_chieu.ten_phong',
                'ghe_ngoi.hang_ghe',
                'ghe_ngoi.so_ghe',
                'nguoi_dung.ho_ten as ten_nguoi_dat',
                'nguoi_dung.vai_tro as vai_tro_nguoi_dat'
            )
            ->get()
            ->map(function ($ve) use ($bayGio) {
                if ($ve->trang_thai_ve === 'hop_le' && ($ve->ngay_chieu . ' ' . $ve->gio_ket_thuc) < $bayGio) {
                    $ve->trang_thai_ve = 'het_han';
                }
                return $ve;
            });

        return response()->json([
            'days' => $days,
            'kpi' => [
                'tong_doanh_thu'      => $tongDoanhThu,
                'doanh_thu_thang_nay' => $doanhThuThangNay,
                've_thang_nay'        => $veThangNay,
                'doanh_thu_hom_nay'   => $doanhThuHomNay,
                've_ban_hom_nay'      => $veBanHomNay,
                'doanh_thu_hom_qua'   => $doanhThuHomQua,
                've_ban_hom_qua'      => $veBanHomQua,
                'gia_ve_trung_binh'   => $giaVeTrungBinh,
                'tong_ve_da_ban'      => $tongVeDaBan,
                'tong_khach_hang'     => $tongKhachHang,
                'tong_phim'           => $tongPhim,
                'tong_phong'          => $tongPhong,
                'tong_suat_hom_nay'   => $tongSuatHomNay,
            ],
            'kenh_ban' => [
                'online'   => ['so_ve' => $onlineVe, 'doanh_thu' => $onlineTien],
                'tai_quay' => ['so_ve' => $taiQuayVe, 'doanh_thu' => $taiQuayTien],
            ],
            'trang_thai_ve'     => $trangThaiCount,
            'doanh_thu_theo_ngay' => $doanhThuTheoNgay,
            'top_phim'          => $topPhim,
            'suat_chieu_hom_nay' => $suatChieuHomNay,
            'giao_dich_gan_day' => $giaoDichGanDay,
        ], 200);
    }
    // 13. [Admin] Danh sách & bộ lọc toàn bộ vé / đơn hàng
    public function danhSachVeAdmin(Request $request)
    {
        $this->huyVeHetHan();
        $bayGio = now()->format('Y-m-d H:i:s');

        $keyword = trim((string) $request->query('keyword', ''));
        $trangThai = (string) $request->query('trang_thai', 'all');
        $kenh = (string) $request->query('kenh', 'all');
        $tuNgay = $request->query('tu_ngay');
        $denNgay = $request->query('den_ngay');

        $query = DB::table('ve_ban')
            ->join('suat_chieu', 've_ban.suat_chieu_id', '=', 'suat_chieu.id')
            ->join('phim', 'suat_chieu.phim_id', '=', 'phim.id')
            ->join('phong_chieu', 'suat_chieu.phong_chieu_id', '=', 'phong_chieu.id')
            ->join('ghe_ngoi', 've_ban.ghe_id', '=', 'ghe_ngoi.id')
            ->leftJoin('nguoi_dung', 've_ban.nguoi_dung_id', '=', 'nguoi_dung.id')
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
                'phim.tieu_de',
                'phim.anh_poster',
                'phong_chieu.ten_phong',
                'phong_chieu.loai_phong',
                'ghe_ngoi.hang_ghe',
                'ghe_ngoi.so_ghe',
                'ghe_ngoi.loai_ghe',
                'nguoi_dung.ho_ten as ten_nguoi_dat',
                'nguoi_dung.email as email_nguoi_dat',
                'nguoi_dung.so_dien_thoai as sdt_nguoi_dat',
                'nguoi_dung.vai_tro as vai_tro_nguoi_dat'
            );

        if ($keyword !== '') {
            $like = '%' . $keyword . '%';
            $query->where(function ($q) use ($like) {
                $q->where('ve_ban.ma_ve', 'like', $like)
                    ->orWhere('phim.tieu_de', 'like', $like)
                    ->orWhere('nguoi_dung.ho_ten', 'like', $like)
                    ->orWhere('nguoi_dung.email', 'like', $like);
            });
        }

        if ($tuNgay) {
            $query->whereDate('ve_ban.created_at', '>=', $tuNgay);
        }

        if ($denNgay) {
            $query->whereDate('ve_ban.created_at', '<=', $denNgay);
        }

        $dsVe = $query->get()->map(function ($ve) use ($bayGio) {
            $ketThuc = $ve->ngay_chieu . ' ' . $ve->gio_ket_thuc;

            // Tính trạng thái hiển thị thực tế
            if ($ve->trang_thai_thanh_toan === 'cho_thanh_toan') {
                $ve->trang_thai_hien_thi = 'cho_thanh_toan';
            } elseif ($ve->trang_thai_ve === 'hop_le' && $ketThuc < $bayGio) {
                $ve->trang_thai_hien_thi = 'het_han';
            } else {
                $ve->trang_thai_hien_thi = $ve->trang_thai_ve;
            }

            // Phân loại kênh bán
            $ve->kenh_ban = ($ve->vai_tro_nguoi_dat === 'nhan_vien') ? 'tai_quay' : 'online';

            // Có được phép hủy hay không (chỉ hủy khi chưa soát, chưa hủy và chưa quá giờ chiếu)
            $ve->co_the_huy = (
                $ve->trang_thai_ve !== 'da_huy'
                && $ve->trang_thai_ve !== 'da_su_dung'
                && $ketThuc >= $bayGio
            );

            return $ve;
        });

        // Lọc theo trạng thái & kênh sau khi đã tính toán động
        if ($trangThai !== 'all') {
            $dsVe = $dsVe->where('trang_thai_hien_thi', $trangThai)->values();
        }

        if ($kenh !== 'all') {
            $dsVe = $dsVe->where('kenh_ban', $kenh)->values();
        }

        // Thống kê nhanh theo bộ lọc hiện tại
        $veDoanhThu = $dsVe->filter(function ($v) {
            return $v->trang_thai_thanh_toan === 'da_thanh_toan' && $v->trang_thai_ve !== 'da_huy';
        });

        return response()->json([
            'thong_ke' => [
                'tong_ve'        => $dsVe->count(),
                'tong_doanh_thu' => (float) $veDoanhThu->sum('tong_tien'),
                'hop_le'         => $dsVe->where('trang_thai_hien_thi', 'hop_le')->count(),
                'da_su_dung'     => $dsVe->where('trang_thai_hien_thi', 'da_su_dung')->count(),
                'het_han'        => $dsVe->where('trang_thai_hien_thi', 'het_han')->count(),
                'da_huy'         => $dsVe->where('trang_thai_hien_thi', 'da_huy')->count(),
            ],
            'data' => $dsVe->values(),
        ], 200);
    }

    // 14. [Admin] Hủy vé và giải phóng ghế
    public function huyVeAdmin($id)
    {
        $ve = VeBan::find($id);
        if (!$ve) {
            return response()->json(['message' => 'Không tìm thấy vé cần hủy.'], 404);
        }

        if ($ve->trang_thai_ve === 'da_huy') {
            return response()->json(['message' => 'Vé này đã được hủy trước đó.'], 422);
        }

        if ($ve->trang_thai_ve === 'da_su_dung') {
            return response()->json(['message' => 'Không thể hủy vé đã được soát vào rạp.'], 422);
        }

        $suat = DB::table('suat_chieu')->where('id', $ve->suat_chieu_id)->first();
        if ($suat && ($suat->ngay_chieu . ' ' . $suat->gio_ket_thuc) < now()->format('Y-m-d H:i:s')) {
            return response()->json(['message' => 'Không thể hủy vé của suất chiếu đã kết thúc.'], 422);
        }

        $ve->trang_thai_ve = 'da_huy';
        $ve->save();

        return response()->json([
            'message' => "Đã hủy vé {$ve->ma_ve} và giải phóng ghế thành công.",
            'data'    => $ve,
        ], 200);
    }
}