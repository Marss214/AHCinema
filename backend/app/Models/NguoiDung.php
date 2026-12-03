<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NguoiDung extends Model
{
    use HasFactory;

    protected $table = 'nguoi_dung';

    // Tắt timestamps mặc định để tránh lỗi Unknown column 'updated_at' nếu bảng không có
    public $timestamps = false;

    protected $fillable = [
        'ho_ten',
        'email',
        'mat_khau',
        'so_dien_thoai',
        'vai_tro',
    ];

    // Ẩn mật khẩu khi trả JSON về Frontend
    protected $hidden = [
        'mat_khau',
    ];
}