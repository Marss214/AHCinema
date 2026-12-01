<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GheNgoi extends Model
{
    protected $table = 'ghe_ngoi';

    // Bảng ghe_ngoi không có cột created_at và updated_at
    public $timestamps = false;

    protected $fillable = [
        'phong_chieu_id',
        'hang_ghe',
        'so_ghe',
        'loai_ghe',
    ];

    public function phongChieu()
    {
        return $this->belongsTo(PhongChieu::class, 'phong_chieu_id');
    }
}