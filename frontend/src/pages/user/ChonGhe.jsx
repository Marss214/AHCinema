import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './ChonGhe.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatDateVN = (dateStr) => {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

function ChonGhe() {
  const { suatChieuId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { token, isAuthenticated } = useAuth()

  const [suat, setSuat] = useState(null)
  const [dsGhe, setDsGhe] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [bookingResult, setBookingResult] = useState(null)

  const fetchSoDoGhe = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await fetch(`${API_URL}/suat_chieu/${suatChieuId}/so-do-ghe`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không tải được sơ đồ ghế.')
        return
      }
      setSuat(data.suat_chieu)
      setDsGhe(data.danh_sach_ghe || [])
    } catch (err) {
      setErrorMsg('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSoDoGhe()
    setSelectedIds([])
    setBookingResult(null)
  }, [suatChieuId])

  // Gom danh sách ghế theo từng hàng (A, B, C...)
  const rows = useMemo(() => {
    const grouped = {}
    dsGhe.forEach((ghe) => {
      if (!grouped[ghe.hang_ghe]) grouped[ghe.hang_ghe] = []
      grouped[ghe.hang_ghe].push(ghe)
    })
    return Object.entries(grouped)
  }, [dsGhe])

  const selectedSeats = useMemo(
    () => dsGhe.filter((g) => selectedIds.includes(g.id)),
    [dsGhe, selectedIds]
  )

  const tongTien = useMemo(
    () => selectedSeats.reduce((sum, g) => sum + Number(g.gia_ghe || 0), 0),
    [selectedSeats]
  )

  const toggleSeat = (ghe) => {
    if (ghe.da_dat) return
    setErrorMsg('')

    setSelectedIds((prev) => {
      if (prev.includes(ghe.id)) {
        return prev.filter((id) => id !== ghe.id)
      }
      if (prev.length >= 8) {
        setErrorMsg('Mỗi lần chỉ được chọn tối đa 8 ghế.')
        return prev
      }
      return [...prev, ghe.id]
    })
  }

  const handleBookTickets = async () => {
    if (selectedIds.length === 0) return

    if (!isAuthenticated) {
      navigate('/dang-nhap', { state: { from: location.pathname } })
      return
    }

    setSubmitting(true)
    setErrorMsg('')

    try {
      const res = await fetch(`${API_URL}/ve_ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          suat_chieu_id: Number(suatChieuId),
          ghe_ids: selectedIds,
          che_do: 'cho_thanh_toan',
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setErrorMsg(data.message || 'Không thể giữ ghế. Vui lòng thử lại.')
        fetchSoDoGhe()
        setSelectedIds([])
        return
      }

      // Chuyển sang trang thanh toán kèm thông tin ghế vừa giữ
      navigate('/thanh-toan', {
        state: {
          suat,
          tickets: data.data || [],
          tongThanhToan: data.tong_thanh_toan,
          giuGheGiay: data.giu_ghe_giay || 600,
        },
      })
    } catch (err) {
      setErrorMsg('Lỗi kết nối khi giữ ghế.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !suat) {
    return <div className="cg-state">Đang tải sơ đồ ghế...</div>
  }

  if (!suat) {
    return (
      <div className="cg-state">
        <p>{errorMsg || 'Không tìm thấy suất chiếu.'}</p>
        <Link to="/phim" className="cg-back-link">← Quay lại danh sách phim</Link>
      </div>
    )
  }

  return (
    <div className="cg-container">
      <div className="cg-top-bar">
        <Link to={`/phim/${suat.phim_id}/suat-chieu`} className="cg-back-link">
          ← Chọn suất chiếu khác
        </Link>
      </div>

      <div className="cg-layout">
        {/* Cột trái: Màn hình & Sơ đồ ghế */}
        <div className="cg-map-card">
          <div className="cg-screen-wrap">
            <div className="cg-screen-bar" />
            <span className="cg-screen-label">MÀN HÌNH</span>
          </div>

          <div className="cg-grid-scroll">
            <div className="cg-seat-rows">
              {rows.map(([hang, gheTrongHang]) => (
                <div key={hang} className="cg-row">
                  <span className="cg-row-label">{hang}</span>
                  <div className="cg-row-seats">
                    {gheTrongHang.map((ghe) => {
                      const isSelected = selectedIds.includes(ghe.id)
                      let seatClass = 'cg-seat'
                      if (ghe.da_dat) seatClass += ' is-booked'
                      else if (isSelected) seatClass += ' is-selected'
                      else if (ghe.loai_ghe === 'vip') seatClass += ' is-vip'

                      return (
                        <button
                          key={ghe.id}
                          type="button"
                          className={seatClass}
                          disabled={ghe.da_dat}
                          onClick={() => toggleSeat(ghe)}
                          title={`${ghe.ma_ghe} (${ghe.loai_ghe === 'vip' ? 'VIP' : 'Thường'}) - ${Number(ghe.gia_ghe).toLocaleString('vi-VN')}đ`}
                        >
                          {ghe.da_dat ? '✕' : ghe.ma_ghe}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Chú thích màu ghế */}
          <div className="cg-legend">
            <div className="cg-legend-item">
              <span className="cg-legend-box regular" /> Ghế thường
            </div>
            <div className="cg-legend-item">
              <span className="cg-legend-box vip" /> Ghế VIP
            </div>
            <div className="cg-legend-item">
              <span className="cg-legend-box selected" /> Đang chọn
            </div>
            <div className="cg-legend-item">
              <span className="cg-legend-box booked" /> Đã đặt
            </div>
          </div>
        </div>

        {/* Cột phải: Tóm tắt hóa đơn & Thanh toán */}
        <aside className="cg-summary-card">
          <div className="cg-summary-movie">
            <img
              src={suat.anh_poster || '/images/godzilla.jpg'}
              alt={suat.tieu_de}
              className="cg-summary-poster"
            />
            <div>
              <h2 className="cg-summary-title">{suat.tieu_de}</h2>
              <p className="cg-summary-sub">{suat.the_loai}</p>
              <span className="cg-summary-tag">{suat.loai_phong}</span>
            </div>
          </div>

          <div className="cg-divider" />

          <div className="cg-info-list">
            <div className="cg-info-row">
              <span>Phòng chiếu</span>
              <strong>{suat.ten_phong}</strong>
            </div>
            <div className="cg-info-row">
              <span>Ngày chiếu</span>
              <strong>{formatDateVN(suat.ngay_chieu)}</strong>
            </div>
            <div className="cg-info-row">
              <span>Suất chiếu</span>
              <strong>
                {(suat.gio_bat_dau || '').slice(0, 5)} – {(suat.gio_ket_thuc || '').slice(0, 5)}
              </strong>
            </div>
            <div className="cg-info-row">
              <span>Ghế đã chọn ({selectedSeats.length})</span>
              <strong className="cg-selected-list">
                {selectedSeats.length > 0
                  ? selectedSeats.map((g) => g.ma_ghe).join(', ')
                  : 'Chưa chọn ghế'}
              </strong>
            </div>
          </div>

          <div className="cg-divider" />

          <div className="cg-total-row">
            <span>Tổng thanh toán</span>
            <strong className="cg-total-price">
              {tongTien.toLocaleString('vi-VN')} đ
            </strong>
          </div>

          {errorMsg && <div className="cg-error">{errorMsg}</div>}

          <button
            type="button"
            className="cg-btn-checkout"
            disabled={selectedIds.length === 0 || submitting}
            onClick={handleBookTickets}
          >
            {submitting
              ? 'Đang xử lý đặt vé...'
              : isAuthenticated
                ? 'Thanh toán'
                : 'Đăng nhập để đặt vé'}
          </button>
        </aside>
      </div>

      {/* Popup thông báo đặt vé thành công kèm mã vé */}
      {bookingResult && (
        <div className="cg-modal-backdrop" onClick={() => setBookingResult(null)}>
          <div className="cg-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cg-modal-icon">✓</div>
            <h2>Đặt vé thành công!</h2>
            <p className="cg-modal-sub">
              Tổng thanh toán:{' '}
              <strong>{Number(bookingResult.tong_thanh_toan).toLocaleString('vi-VN')} đ</strong>
            </p>

            <div className="cg-ticket-codes">
              {(bookingResult.data || []).map((ve) => (
                <div key={ve.id} className="cg-ticket-item">
                  <span>Ghế <strong>{ve.ma_ghe}</strong></span>
                  <span className="cg-ticket-code">{ve.ma_ve}</span>
                </div>
              ))}
            </div>

            <div className="cg-modal-actions">
              <button
                type="button"
                className="cg-btn-outline"
                onClick={() => setBookingResult(null)}
              >
                Đóng
              </button>
              <button
                type="button"
                className="cg-btn-primary"
                onClick={() => navigate('/tai-khoan')}
              >
                Xem vé của tôi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ChonGhe