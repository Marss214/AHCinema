import { useState, useEffect } from 'react'
import '../admin/QuanLySuatChieu.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const getTodayString = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function LichChieuHomNay() {
  const [ngay, setNgay] = useState(getTodayString())
  const [dsSuat, setDsSuat] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchSuat = async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API_URL}/suat_chieu?ngay_chieu=${ngay}`)
        const data = await res.json().catch(() => ({}))
        setDsSuat(Array.isArray(data) ? data : data.data || [])
      } catch (err) {
        console.error('Lỗi tải lịch chiếu:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchSuat()
  }, [ngay])

  return (
    <div className="qlsc-container">
      <div className="qlsc-header">
        <div>
          <h1 className="qlsc-title">Lịch chiếu tại rạp</h1>
          <p className="qlsc-subtitle">Theo dõi phòng chiếu và khung giờ để hỗ trợ khách vào rạp</p>
        </div>
        <input
          type="date"
          className="qlsc-filter"
          value={ngay}
          onClick={(e) => e.target.showPicker?.()}
          onChange={(e) => setNgay(e.target.value)}
        />
      </div>

      <div className="qlsc-table-wrap">
        <table className="qlsc-table">
          <thead>
            <tr>
              <th>Phim</th>
              <th>Phòng chiếu</th>
              <th>Khung giờ</th>
              <th>Giá vé cơ bản</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4" className="qlsc-empty">Đang tải lịch chiếu...</td>
              </tr>
            ) : dsSuat.length === 0 ? (
              <tr>
                <td colSpan="4" className="qlsc-empty">Không có suất chiếu nào trong ngày này.</td>
              </tr>
            ) : (
              dsSuat.map((suat) => (
                <tr key={suat.id}>
                  <td>
                    <div className="qlsc-movie-cell">
                      <img
                        src={suat.phim?.anh_poster || '/images/godzilla.jpg'}
                        alt={suat.phim?.tieu_de || 'Phim'}
                        className="qlsc-poster-thumb"
                      />
                      <div>
                        <div className="qlsc-movie-name">{suat.phim?.tieu_de}</div>
                        <div className="qlsc-movie-meta">{suat.phim?.thoi_luong} phút</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="qlsc-room-cell">
                      <span>{suat.phong_chieu?.ten_phong}</span>
                      <span className="qlsc-room-badge">{suat.phong_chieu?.loai_phong}</span>
                    </div>
                  </td>
                  <td>
                    <span className="qlsc-time-pill">
                      {(suat.gio_bat_dau || '').slice(0, 5)} – {(suat.gio_ket_thuc || '').slice(0, 5)}
                    </span>
                  </td>
                  <td className="qlsc-price">
                    {Number(suat.gia_ve || 0).toLocaleString('vi-VN')} đ
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default LichChieuHomNay