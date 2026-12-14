import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './DanhGiaPhim.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatDate = (str) => {
  if (!str) return ''
  const d = new Date(str)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function DanhGiaPhim({ phimId }) {
  const { user, token } = useAuth()

  const [diemTB, setDiemTB] = useState(0)
  const [tongLuot, setTongLuot] = useState(0)
  const [phanBo, setPhanBo] = useState({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
  const [dsDanhGia, setDsDanhGia] = useState([])
  const [loading, setLoading] = useState(true)

  // State form đánh giá của user hiện tại
  const [diemSo, setDiemSo] = useState(5)
  const [hoverSao, setHoverSao] = useState(0)
  const [noiDung, setNoiDung] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fetchDanhGia = useCallback(async () => {
    if (!phimId) return
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/phim/${phimId}/danh-gia`, {
        headers: { Accept: 'application/json' },
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        setDiemTB(json.diem_trung_binh || 0)
        setTongLuot(json.tong_luot || 0)
        setPhanBo(json.phan_bo_diem || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
        const list = json.data || []
        setDsDanhGia(list)

        // Nếu user đã đánh giá phim này trước đó -> điền sẵn để sửa
        if (user) {
          const cuaToi = list.find((item) => Number(item.nguoi_dung_id) === Number(user.id))
          if (cuaToi) {
            setDiemSo(Number(cuaToi.diem_so))
            setNoiDung(cuaToi.noi_dung || '')
          }
        }
      }
    } catch {
      // Bỏ qua lỗi mạng nhẹ khi tải đánh giá
    } finally {
      setLoading(false)
    }
  }, [phimId, user])

  useEffect(() => {
    fetchDanhGia()
  }, [fetchDanhGia])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token) return

    setSubmitting(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await fetch(`${API_URL}/phim/${phimId}/danh-gia`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          diem_so: diemSo,
          noi_dung: noiDung,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không thể gửi đánh giá.')
        return
      }
      setSuccessMsg(json.message || 'Đã lưu đánh giá!')
      fetchDanhGia()
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleHideReview = async (id) => {
    if (!window.confirm('Ẩn đánh giá vi phạm này? Điểm trung bình sẽ được tính lại.')) return
    try {
      const res = await fetch(`${API_URL}/admin/danh-gia/${id}/trang-thai`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      if (res.ok) fetchDanhGia()
    } catch {
      // ignore
    }
  }

  return (
    <section className="dg-section">
      <h2 className="dg-title">Đánh giá & nhận xét khán giả</h2>

      {/* Tổng quan điểm số */}
      <div className="dg-overview">
        <div className="dg-score-box">
          <div className="dg-score-num">{tongLuot > 0 ? Number(diemTB).toFixed(1) : '—'}</div>
          <div className="dg-score-stars">
            {'★'.repeat(Math.round(diemTB))}{'☆'.repeat(5 - Math.round(diemTB))}
          </div>
          <div className="dg-score-count">{tongLuot} lượt đánh giá</div>
        </div>

        <div className="dg-bars">
          {[5, 4, 3, 2, 1].map((sao) => {
            const count = phanBo[sao] || 0
            const pct = tongLuot > 0 ? Math.round((count / tongLuot) * 100) : 0
            return (
              <div key={sao} className="dg-bar-row">
                <span className="dg-bar-label">{sao} ★</span>
                <div className="dg-bar-track">
                  <div className="dg-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="dg-bar-num">{count}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Khối gửi đánh giá: Bắt buộc đăng nhập */}
      {!user || !token ? (
        <div className="dg-login-box">
          <p>Bạn cần đăng nhập tài khoản AHCinema để chấm điểm và viết nhận xét cho bộ phim này.</p>
          <Link to="/dang-nhap" className="dg-btn-primary">
            Đăng nhập để đánh giá
          </Link>
        </div>
      ) : (
        <form className="dg-form" onSubmit={handleSubmit}>
          <div className="dg-form-head">
            <strong style={{ fontSize: 15 }}>Đánh giá của bạn ({user.ho_ten})</strong>
            <div className="dg-star-picker">
              {[1, 2, 3, 4, 5].map((sao) => (
                <button
                  key={sao}
                  type="button"
                  className={`dg-star-btn ${(hoverSao || diemSo) >= sao ? 'active' : ''}`}
                  onMouseEnter={() => setHoverSao(sao)}
                  onMouseLeave={() => setHoverSao(0)}
                  onClick={() => setDiemSo(sao)}
                  title={`${sao} sao`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          {errorMsg && <div className="dg-alert dg-alert-error">{errorMsg}</div>}
          {successMsg && <div className="dg-alert dg-alert-success">{successMsg}</div>}

          <textarea
            className="dg-textarea"
            placeholder="Chia sẻ cảm nhận của bạn về bộ phim (không bắt buộc)..."
            maxLength={1000}
            value={noiDung}
            onChange={(e) => setNoiDung(e.target.value)}
          />

          <div className="dg-form-footer">
            <span className="dg-note">
              Mỗi tài khoản chỉ có 1 đánh giá cho mỗi phim (khách đã mua vé được gắn huy hiệu xác thực & trọng số x2).
            </span>
            <button type="submit" className="dg-btn-primary" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      )}

      {/* Danh sách đánh giá */}
      {loading ? (
        <p style={{ color: '#94a3b8', textAlign: 'center' }}>Đang tải đánh giá...</p>
      ) : dsDanhGia.length === 0 ? (
        <p style={{ color: '#94a3b8', textAlign: 'center', margin: 0 }}>
          Chưa có đánh giá nào cho phim này. Hãy là người đầu tiên chấm điểm!
        </p>
      ) : (
        <div className="dg-list">
          {dsDanhGia.map((item) => (
            <div key={item.id} className="dg-item">
              <div className="dg-item-top">
                <div>
                  <div className="dg-user-name">
                    <span>{item.ho_ten}</span>
                    {Boolean(item.da_mua_ve) && (
                      <span className="dg-verified">✓ Đã mua vé</span>
                    )}
                  </div>
                  <div className="dg-date">{formatDate(item.updated_at || item.created_at)}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="dg-item-stars">
                    {'★'.repeat(item.diem_so)}{'☆'.repeat(5 - item.diem_so)}
                  </span>
                  {user?.vai_tro === 'admin' && (
                    <button
                      type="button"
                      className="dg-btn-hide"
                      onClick={() => handleHideReview(item.id)}
                    >
                      Ẩn
                    </button>
                  )}
                </div>
              </div>

              {item.noi_dung && <p className="dg-item-content">{item.noi_dung}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default DanhGiaPhim