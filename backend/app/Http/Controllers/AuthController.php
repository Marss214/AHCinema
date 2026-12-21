<?php

namespace App\Http\Controllers;

use App\Models\NguoiDung;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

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

    // --- Các hàm tiện ích tạo & giải mã Token ---

    public static function taoToken(NguoiDung $user): string
    {
        $payload = [
            'uid'     => $user->id,
            'vai_tro' => $user->vai_tro,
            // Gắn dấu vân tay mật khẩu hiện tại (đã hash trong DB) vào token
            'ph'      => substr(hash('sha256', (string) $user->mat_khau), 0, 16),
            'exp'     => time() + self::TOKEN_TTL_SECONDS,
        ];

        $data = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
        $sig = hash_hmac('sha256', $data, config('app.key'));

        return $data . '.' . $sig;
    }

    public static function giaiMaToken(?string $token): ?array
    {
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

        $user = NguoiDung::find($decoded['uid']);
        if (!$user) {
            return null;
        }

        // 1. Chặn ngay nếu tài khoản đã bị khóa
        if (($user->trang_thai ?? 'hoat_dong') === 'bi_khoa') {
            return null;
        }

        // 2. Chặn ngay nếu mật khẩu trong DB đã thay đổi so với lúc cấp token
        $currentPh = substr(hash('sha256', (string) $user->mat_khau), 0, 16);
        if (empty($decoded['ph']) || !hash_equals($currentPh, (string) $decoded['ph'])) {
            return null;
        }

        return $decoded;
    }

    public static function layUserTuRequest(Request $request): ?NguoiDung
    {
        $decoded = self::giaiMaToken($request->bearerToken());
        if (!$decoded) {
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

    // Gửi mã OTP 6 số về email
    public function guiMaQuenMatKhau(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ], [
            'email.required' => 'Vui lòng nhập email.',
            'email.email'    => 'Email không đúng định dạng.',
        ]);

        $email = strtolower(trim($validated['email']));
        $user = NguoiDung::where('email', $email)->first();

        if (!$user) {
            return response()->json([
                'message' => 'Không tìm thấy tài khoản nào ứng với email này.',
            ], 404);
        }

        if (($user->trang_thai ?? 'hoat_dong') === 'bi_khoa') {
            return response()->json([
                'message' => 'Tài khoản này đang bị khóa, không thể đặt lại mật khẩu.',
            ], 403);
        }

        $otp = (string) random_int(100000, 999999);

        // Xóa mã cũ (nếu có) và lưu mã mới
        DB::table('password_reset_tokens')->where('email', $email)->delete();
        DB::table('password_reset_tokens')->insert([
            'email'      => $email,
            'token'      => Hash::make($otp),
            'created_at' => now(),
        ]);

        try {
            Mail::raw(
                "Xin chào {$user->ho_ten},\n\nMã xác thực (OTP) đặt lại mật khẩu AHCinema của bạn là: {$otp}\nMã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.",
                function ($message) use ($email) {
                    $message->to($email)->subject('[AHCinema] Mã xác thực đặt lại mật khẩu');
                }
            );
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Không gửi được email xác thực. Vui lòng kiểm tra cấu hình SMTP trên server.',
            ], 500);
        }

        return response()->json([
            'message' => 'Đã gửi mã OTP 6 số tới email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Spam).',
        ], 200);
    }

    // Xác thực OTP và cập nhật mật khẩu mới
    public function datLaiMatKhau(Request $request)
    {
        $validated = $request->validate([
            'email'        => 'required|email',
            'otp'          => 'required|string|size:6',
            'mat_khau_moi' => 'required|string|min:6|confirmed',
        ], [
            'otp.size'               => 'Mã OTP phải gồm đúng 6 chữ số.',
            'mat_khau_moi.min'       => 'Mật khẩu mới tối thiểu 6 ký tự.',
            'mat_khau_moi.confirmed' => 'Mật khẩu xác nhận không khớp.',
        ]);

        $email = strtolower(trim($validated['email']));
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (!$record) {
            return response()->json(['message' => 'Yêu cầu không tồn tại hoặc đã hết hạn.'], 400);
        }

        // Kiểm tra hạn 15 phút
        if (now()->diffInMinutes($record->created_at) > 15) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            return response()->json(['message' => 'Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.'], 400);
        }

        if (!Hash::check($validated['otp'], $record->token)) {
            return response()->json(['message' => 'Mã OTP không chính xác.'], 400);
        }

        $user = NguoiDung::where('email', $email)->first();
        if (!$user) {
            return response()->json(['message' => 'Không tìm thấy tài khoản.'], 404);
        }

        $user->mat_khau = Hash::make($validated['mat_khau_moi']);
        $user->save();

        DB::table('password_reset_tokens')->where('email', $email)->delete();

        return response()->json([
            'message' => 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.',
        ], 200);
    }

    // Đăng nhập Google OAuth 2.0
    public function googleLogin(Request $request)
    {
        $validated = $request->validate([
            'credential' => 'required|string',
        ]);

        // Xác thực ID Token trực tiếp với máy chủ Google
        try {
            $http = app()->isLocal() ? Http::withoutVerifying()->timeout(10) : Http::timeout(10);
            $res = $http->get('https://oauth2.googleapis.com/tokeninfo', [
                'id_token' => $validated['credential'],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Không thể kết nối tới máy chủ xác thực Google.',
            ], 502);
        }

        if (!$res->ok()) {
            return response()->json([
                'message' => 'Token Google không hợp lệ hoặc đã hết hạn.',
            ], 401);
        }

        $googleUser = $res->json();
        $expectedClientId = env('GOOGLE_CLIENT_ID');
        $emailVerified = filter_var($googleUser['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (
            empty($googleUser['email']) ||
            !$emailVerified ||
            ($expectedClientId && ($googleUser['aud'] ?? '') !== $expectedClientId)
        ) {
            return response()->json([
                'message' => 'Không thể xác minh tài khoản Google này.',
            ], 401);
        }

        $email = strtolower(trim($googleUser['email']));
        $googleId = $googleUser['sub'] ?? null;
        $hoTen = trim((string) ($googleUser['name'] ?? explode('@', $email)[0]));

        // 1. Dùng Model NguoiDung để khớp kiểu với self::taoToken(NguoiDung $user)
        $user = NguoiDung::where('email', $email)->first();

        if ($user) {
            if (($user->trang_thai ?? 'hoat_dong') === 'bi_khoa') {
                return response()->json([
                    'message' => 'Tài khoản của bạn đã bị khóa bởi quản trị viên.',
                ], 403);
            }

            // Gộp tài khoản: lưu bổ sung google_id nếu trước đó đăng ký thủ công
            if (empty($user->google_id) && $googleId) {
                $user->google_id = $googleId;
                $user->save();
            }
        } else {
            // 2. Gmail chưa từng đăng ký -> Tạo mới khách hàng (khớp đúng cấu trúc register)
            $user = NguoiDung::create([
                'ho_ten'        => $hoTen,
                'email'         => $email,
                'so_dien_thoai' => null,
                'mat_khau'      => Hash::make(Str::random(24)),
                'vai_tro'       => 'khach_hang',
            ]);

            // Gán riêng google_id để không bị bỏ qua kể cả khi chưa thêm vào $fillable
            if ($googleId) {
                $user->google_id = $googleId;
                $user->save();
            }
        }

        $token = self::taoToken($user);

        return response()->json([
            'message' => 'Đăng nhập Google thành công!',
            'token'   => $token,
            'user'    => $user->fresh(),
        ], 200);
    }
}