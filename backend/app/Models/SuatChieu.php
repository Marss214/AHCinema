<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SuatChieu extends Model
{
    use HasFactory;

    protected $table = 'suat_chieu';
    public $timestamps = false;
    protected $fillable = [
        'phim_id',
        'phong_chieu_id',
        'ngay_chieu',
        'gio_bat_dau',
        'gio_ket_thuc',
        'gia_ve',
    ];

    public function phim()
    {
        return $this->belongsTo(Phim::class, 'phim_id');
    }

    public function phongChieu()
    {
        return $this->belongsTo(PhongChieu::class, 'phong_chieu_id');
    }
}