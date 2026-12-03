<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class VeBan extends Model
{
    use HasFactory;

    protected $table = 've_ban';

    const CREATED_AT = 'created_at';
    const UPDATED_AT = null;

    protected $fillable = [
        'nguoi_dung_id',
        'suat_chieu_id',
        'ghe_id',
        'tong_tien',
        'trang_thai_thanh_toan',
        'trang_thai_ve',
        'ma_ve',
    ];
}