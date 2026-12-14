import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './NhanVien.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const getTodayStr = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const getShowtimeStatus = (ngay, gioBatDau, gioKetThuc) => {
  const now = new Date()
  const start = new Date(`${ngay}T${gioBatDau}`)
  const end = new Date(`${ngay}T${gioKetThuc}`)
  if (now > end) return { label: 'Đã kết thúc', cls: 'nv-badge-gray', ended: true }
  if (now >= start && now <= end) return { label: 'Đang chiếu', cls: 'nv-badge-amber', ended: false }
  return { label: 'Sắp chiếu', cls: 'nv-badge-green', ended: false }
}

function LichChieuHomNay() {
  const { token } = useAuth()
  const navigate = useNavigate()

  const [ngay, setNgay] = useState(getTodayStr())
  const [dsSuat, setDsSuat] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`${API_URL}/nhan-vien/lich-chieu-hom-nay?ngay=${ngay}`, {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setError(data.message || 'Không tải được lịch chiếu.')
          return
        }
        setDsSuat(data.data || [])
      } catch {
        setError('Lỗi kết nối tới máy chủ.')
      } finally {
        setLoading(false)
      }
    }

    if (token) fetchData()
  }, [ngay, token])

  return (
    <div className="nv-page">
      <div className="nv-header">
        <div>
          <h1 className="nv-title">Lịch chiếu trong ngày</h1>
          <p className="nv-subtitle">Theo dõi tình trạng phòng chiếu và chuyển nhanh sang bán vé tại quầy</p>
        </div>

        <input
          type="date"
          className="nv-date-input"
          value={ngay}
          onChange={(e) => setNgay(e.target.value)}
        />
      </div>

      {error && <div className="nv-alert nv-alert-error">{error}</div>}

      {loading ? (
        <div className="nv-empty">Đang tải lịch chiếu...</div>
      ) : dsSuat.length === 0 ? (
        <div className="nv-empty">Không có suất chiếu nào trong ngày {ngay}.</div>
      ) : (
        <div className="nv-showtime-grid">
          {dsSuat.map((suat) => {
            const st = getShowtimeStatus(suat.ngay_chieu, suat.gio_bat_dau, suat.gio_ket_thuc)
            return (
              <div key={suat.id} className="nv-showtime-card">
                <div className="nv-showtime-top">
                  <img
                    src={suat.anh_poster || '/images/godzilla.jpg'}
                    alt={suat.tieu_de}
                    className="nv-poster"
                  />
                  <div className="nv-showtime-info">
                    <h3>{suat.tieu_de}</h3>
                    <p className="nv-meta">
                      Giờ chiếu: <strong>{(suat.gio_bat_dau || '').slice(0, 5)} – {(suat.gio_ket_thuc || '').slice(0, 5)}</strong>
                    </p>
                    <p className="nv-meta">
                      Phòng: <strong>{suat.ten_phong}</strong> ({suat.loai_phong})
                    </p>
                    <p className="nv-meta">
                      Giá cơ bản: <strong>{Number(suat.gia_ve).toLocaleString('vi-VN')} đ</strong>
                    </p>
                    <div className="nv-badges">
                      <span className={`nv-badge ${st.cls}`}>{st.label}</span>
                      <span className="nv-badge nv-badge-blue">
                        Còn {suat.ghe_trong}/{suat.tong_ghe} ghế
                      </span>
                    </div>
                  </div>
                </div>

                <div className="nv-showtime-footer">
                  <span className="nv-seat-stat">Đã bán: <strong>{suat.ghe_da_ban}</strong> vé</span>
                  <button
                    type="button"
                    className="nv-btn-primary"
                    disabled={st.ended || suat.ghe_trong === 0}
                    onClick={() => navigate(`/nhan-vien/ban-ve?suatChieuId=${suat.id}&ngay=${ngay}`)}
                  >
                    {st.ended ? 'Đã chiếu xong' : suat.ghe_trong === 0 ? 'Hết ghế' : 'Bán vé suất này'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default LichChieuHomNay