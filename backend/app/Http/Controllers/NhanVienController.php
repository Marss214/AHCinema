<?php

namespace App\Http\Controllers;

use App\Models\NguoiDung;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class NhanVienController extends Controller
{
    // Lấy danh sách tài khoản nhân viên
    public function index()
    {
        $dsNhanVien = NguoiDung::where('vai_tro', 'nhan_vien')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'message' => 'Thành công!',
            'data' => $dsNhanVien,
        ], 200);
    }

    // Admin tạo tài khoản nhân viên mới
    public function store(Request $request)
    {
        $validated = $request->validate([
            'ho_ten'        => 'required|string|max:100',
            'email'         => 'required|email|max:150|unique:nguoi_dung,email',
            'so_dien_thoai' => 'nullable|regex:/^[0-9]{9,11}$/',
            'mat_khau'      => 'required|string|min:6|max:100',
        ], [
            'ho_ten.required'     => 'Vui lòng nhập họ tên nhân viên.',
            'email.required'      => 'Vui lòng nhập email.',
            'email.email'         => 'Email không đúng định dạng.',
            'email.unique'        => 'Email này đã tồn tại trong hệ thống.',
            'so_dien_thoai.regex' => 'Số điện thoại không hợp lệ (9–11 chữ số).',
            'mat_khau.required'   => 'Vui lòng nhập mật khẩu.',
            'mat_khau.min'        => 'Mật khẩu phải có ít nhất 6 ký tự.',
        ]);

        $nhanVien = NguoiDung::create([
            'ho_ten'        => trim($validated['ho_ten']),
            'email'         => strtolower(trim($validated['email'])),
            'so_dien_thoai' => $validated['so_dien_thoai'] ?? null,
            'mat_khau'      => Hash::make($validated['mat_khau']),
            'vai_tro'       => 'nhan_vien',
        ]);

        return response()->json([
            'message' => 'Tạo tài khoản nhân viên thành công!',
            'data' => $nhanVien,
        ], 201);
    }

    // Admin cập nhật thông tin nhân viên (để trống mật khẩu nếu không đổi)
    public function update(Request $request, $id)
    {
        $nhanVien = NguoiDung::where('vai_tro', 'nhan_vien')->find($id);
        if (!$nhanVien) {
            return response()->json(['message' => 'Không tìm thấy nhân viên.'], 404);
        }

        $validated = $request->validate([
            'ho_ten'        => 'required|string|max:100',
            'email'         => ['required', 'email', 'max:150', Rule::unique('nguoi_dung', 'email')->ignore($id)],
            'so_dien_thoai' => 'nullable|regex:/^[0-9]{9,11}$/',
            'mat_khau'      => 'nullable|string|min:6|max:100',
        ], [
            'ho_ten.required'     => 'Vui lòng nhập họ tên nhân viên.',
            'email.unique'        => 'Email này đã được sử dụng.',
            'so_dien_thoai.regex' => 'Số điện thoại không hợp lệ (9–11 chữ số).',
            'mat_khau.min'        => 'Mật khẩu mới phải có ít nhất 6 ký tự.',
        ]);

        $payload = [
            'ho_ten'        => trim($validated['ho_ten']),
            'email'         => strtolower(trim($validated['email'])),
            'so_dien_thoai' => $validated['so_dien_thoai'] ?? null,
        ];

        if (!empty($validated['mat_khau'])) {
            $payload['mat_khau'] = Hash::make($validated['mat_khau']);
        }

        $nhanVien->update($payload);

        return response()->json([
            'message' => 'Cập nhật nhân viên thành công!',
            'data' => $nhanVien,
        ], 200);
    }

    // Admin xóa tài khoản nhân viên
    public function destroy($id)
    {
        $nhanVien = NguoiDung::where('vai_tro', 'nhan_vien')->find($id);
        if (!$nhanVien) {
            return response()->json(['message' => 'Không tìm thấy nhân viên.'], 404);
        }

        $nhanVien->delete();

        return response()->json(['message' => 'Đã xóa tài khoản nhân viên.'], 200);
    }
}