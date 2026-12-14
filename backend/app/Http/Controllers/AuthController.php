<?php

namespace App\Http\Controllers;

use App\Models\NguoiDung;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    private const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 ngày

    // Đăng ký tài khoản khách hàng
    public function register(Request $request)
    {
        $validated = $request->validate([
            'ho_ten'        => 'required|string|max:100',
            'email'         => 'required|email|max:150|unique:nguoi_dung,email',
            'mat_khau'      => 'required|string|min:6|max:100',
            'so_dien_thoai' => 'nullable|regex:/^[0-9]{9,11}$/',
        ], [
            'ho_ten.required'     => 'Vui lòng nhập họ tên.',
            'email.required'      => 'Vui lòng nhập email.',
            'email.email'         => 'Email không đúng định dạng.',
            'email.unique'        => 'Email này đã được đăng ký.',
            'mat_khau.required'   => 'Vui lòng nhập mật khẩu.',
            'mat_khau.min'        => 'Mật khẩu phải có ít nhất 6 ký tự.',
            'so_dien_thoai.regex' => 'Số điện thoại không hợp lệ (9–11 chữ số).',
        ]);

        $user = NguoiDung::create([
            'ho_ten'        => trim($validated['ho_ten']),
            'email'         => strtolower(trim($validated['email'])),
            'mat_khau'      => Hash::make($validated['mat_khau']),
            'so_dien_thoai' => $validated['so_dien_thoai'] ?? null,
            'vai_tro'       => 'khach_hang',
        ]);

        $token = self::taoToken($user);

        return response()->json([
            'message' => 'Đăng ký tài khoản thành công!',
            'token'   => $token,
            'user'    => $user,
        ], 201);
    }

    // Đăng nhập (dùng chung cho cả Khách hàng, Nhân viên, Admin)
    public function login(Request $request)
    {
        $validated = $request->validate([
            'email'    => 'required|email',
            'mat_khau' => 'required|string',
        ], [
            'email.required'    => 'Vui lòng nhập email.',
            'email.email'       => 'Email không đúng định dạng.',
            'mat_khau.required' => 'Vui lòng nhập mật khẩu.',
        ]);

        $email = strtolower(trim($validated['email']));
        $user = NguoiDung::where('email', $email)->first();

        if (!$user || !Hash::check($validated['mat_khau'], $user->mat_khau)) {
            return response()->json([
                'message' => 'Email hoặc mật khẩu không chính xác.',
            ], 401);
        }
        if (($user->trang_thai ?? 'hoat_dong') === 'bi_khoa') {
                 return response()->json([
        'message' => 'Tài khoản của bạn đã bị khóa bởi quản trị viên.',
         ], 403);
}

        $token = self::taoToken($user);

        return response()->json([
            'message' => 'Đăng nhập thành công!',
            'token'   => $token,
            'user'    => $user,
        ], 200);
    }

    // Lấy thông tin tài khoản hiện tại từ Bearer Token
    public function me(Request $request)
    {
        $user = self::layUserTuRequest($request);

        if (!$user) {
            return response()->json([
                'message' => 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
            ], 401);
        }

        return response()->json([
            'message' => 'Thành công!',
            'user'    => $user,
        ], 200);
    }

    // --- Các hàm tiện ích tạo & giải mã Token (dùng lại được cho Đặt vé / Lịch sử vé sau này) ---

    public static function taoToken(NguoiDung $user): string
    {
        $payload = [
            'uid'     => $user->id,
            'vai_tro' => $user->vai_tro,
            'exp'     => time() + self::TOKEN_TTL_SECONDS,
        ];

        $data = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
        $sig = hash_hmac('sha256', $data, config('app.key'));

        return $data . '.' . $sig;
    }

    public static function layUserTuRequest(Request $request): ?NguoiDung
    {
        $token = $request->bearerToken();
        if (!$token || !str_contains($token, '.')) {
            return null;
        }

        [$data, $sig] = explode('.', $token, 2);
        $expectedSig = hash_hmac('sha256', $data, config('app.key'));

        if (!hash_equals($expectedSig, $sig)) {
            return null;
        }

        $decoded = json_decode(base64_decode(strtr($data, '-_', '+/')), true);
        if (!$decoded || empty($decoded['uid']) || ($decoded['exp'] ?? 0) < time()) {
            return null;
        }

        return NguoiDung::find($decoded['uid']);
    }

    // Cập nhật thông tin cá nhân (tên, SĐT, đổi mật khẩu tùy chọn)
    public function updateProfile(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $validated = $request->validate([
            'ho_ten'        => 'required|string|max:100',
            'so_dien_thoai' => 'nullable|regex:/^[0-9]{9,11}$/',
            'mat_khau_cu'   => 'nullable|string',
            'mat_khau_moi'  => 'nullable|string|min:6|max:100',
        ], [
            'ho_ten.required'     => 'Vui lòng nhập họ tên.',
            'so_dien_thoai.regex' => 'Số điện thoại không hợp lệ (9–11 chữ số).',
            'mat_khau_moi.min'    => 'Mật khẩu mới phải có ít nhất 6 ký tự.',
        ]);

        $payload = [
            'ho_ten'        => trim($validated['ho_ten']),
            'so_dien_thoai' => $validated['so_dien_thoai'] ?: null,
        ];

        // Nếu người dùng có nhập mật khẩu mới thì bắt buộc đối chiếu mật khẩu cũ
        if (!empty($validated['mat_khau_moi'])) {
            if (empty($validated['mat_khau_cu']) || !Hash::check($validated['mat_khau_cu'], $user->mat_khau)) {
                return response()->json([
                    'message' => 'Mật khẩu hiện tại không chính xác.',
                ], 422);
            }
            $payload['mat_khau'] = Hash::make($validated['mat_khau_moi']);
        }

        $user->update($payload);

        return response()->json([
            'message' => 'Cập nhật thông tin thành công!',
            'user'    => $user->fresh(),
        ], 200);
    }
}