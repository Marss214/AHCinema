import { useState, useEffect, useMemo, useCallback } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './ThanhToan.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

// Thông tin tài khoản VietinBank đã liên kết SePay
const SEPAY_BANK = 'VietinBank'
const SEPAY_ACC = '106885932284'
const SEPAY_ACC_NAME = 'DINH QUOC AN'

const formatDateVN = (dateStr) => {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

const formatCountdown = (seconds) => {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function ThanhToan() {
  const location = useLocation()
  const navigate = useNavigate()
  const { token, user } = useAuth()

  const orderState = location.state || null
  const suat = orderState?.suat || null
  const tickets = orderState?.tickets || []
  const tongThanhToan = Number(orderState?.tongThanhToan || 0)

  const [secondsLeft, setSecondsLeft] = useState(orderState?.giuGheGiay || 600)
  const [checking, setChecking] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [isPaid, setIsPaid] = useState(false)

  const veIds = useMemo(() => tickets.map((t) => t.id), [tickets])
  const maDonHang = tickets[0]?.ma_ve || 'AHCINEMA'

  // Nội dung chuyển khoản bắt buộc bắt đầu bằng SEVQR cho VietinBank (bỏ dấu gạch ngang)
  const noiDungCK = `SEVQR ${maDonHang.replace(/-/g, '')}`

  // Link ảnh QR chính thức từ SePay
  const qrUrl = `https://qr.sepay.vn/img?acc=${SEPAY_ACC}&bank=${SEPAY_BANK}&amount=${tongThanhToan}&des=${encodeURIComponent(noiDungCK)}`

  const checkPaymentStatus = useCallback(async (isManual = false) => {
    if (!token || veIds.length === 0) return
    if (isManual) {
      setChecking(true)
      setErrorMsg('')
    }

    try {
      const res = await fetch(`${API_URL}/ve_ban/kiem-tra-trang-thai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ve_ids: veIds }),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        if (data.da_thanh_toan) {
          setIsPaid(true)
        } else if (data.da_huy) {
          setSecondsLeft(0)
          setErrorMsg('Phiên giữ ghế đã hết hạn hoặc bị hủy. Vui lòng chọn ghế lại.')
        } else if (isManual) {
          setErrorMsg('Hệ thống chưa ghi nhận giao dịch. Vui lòng đợi vài giây rồi thử lại.')
        }
      }
    } catch {
      if (isManual) setErrorMsg('Lỗi kết nối tới máy chủ.')
    } finally {
      if (isManual) setChecking(false)
    }
  }, [token, veIds])

  // Đếm ngược thời gian giữ ghế
  useEffect(() => {
    if (!orderState || isPaid) return

    if (secondsLeft <= 0) {
      setErrorMsg('Hết thời gian giữ ghế (10 phút). Ghế đã được mở lại, vui lòng đặt lại.')
      return
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => clearInterval(timer)
  }, [secondsLeft, orderState, isPaid])

  // Tự động kiểm tra trạng thái thanh toán mỗi 3 giây
  useEffect(() => {
    if (!orderState || isPaid || secondsLeft <= 0) return

    const poll = setInterval(() => {
      checkPaymentStatus(false)
    }, 3000)

    return () => clearInterval(poll)
  }, [orderState, isPaid, secondsLeft, checkPaymentStatus])

  if (!orderState || !suat || tickets.length === 0) {
    return (
      <div className="tt-empty-state">
        <h2>Không có phiên thanh toán đang hoạt động</h2>
        <p>Vui lòng chọn suất chiếu và ghế ngồi trước khi thanh toán.</p>
        <div className="tt-empty-actions">
          <Link to="/phim" className="tt-btn-primary">Khám phá phim</Link>
          <Link to="/tai-khoan" className="tt-btn-outline">Xem vé của tôi</Link>
        </div>
      </div>
    )
  }

  const handleCancelOrder = async () => {
    if (!window.confirm('Bạn muốn hủy giao dịch và nhả các ghế đang giữ?')) return
    setCancelling(true)
    try {
      await fetch(`${API_URL}/ve_ban/huy-thanh-toan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ve_ids: veIds }),
      })
    } catch {
      // Bỏ qua lỗi mạng khi hủy
    } finally {
      setCancelling(false)
      navigate(`/dat-ve/${suat.id}`, { replace: true })
    }
  }

  return (
    <div className="tt-container">
      {/* Thanh tiêu đề + Đồng hồ giữ ghế */}
      <div className="tt-header">
        <div>
          <h1 className="tt-title">Thanh toán chuyển khoản VietQR</h1>
          <p className="tt-subtitle">Quét mã QR bên dưới — hệ thống tự động xuất vé sau 1–3 giây</p>
        </div>

        <div className={`tt-timer-box ${secondsLeft <= 120 ? 'is-urgent' : ''}`}>
          <span>Thời gian giữ ghế</span>
          <strong>{formatCountdown(secondsLeft)}</strong>
        </div>
      </div>

      <div className="tt-layout">
        {/* Cột trái: Khung QR thanh toán thật */}
        <section className="tt-left">
          <div className="tt-card">
            <h2 className="tt-section-title">Quét mã QR bằng ứng dụng ngân hàng</h2>

            <div className="tt-qr-panel">
              <div className="tt-qr-frame">
                <img src={qrUrl} alt="Mã VietQR thanh toán AHCinema" />
              </div>

              <div className="tt-bank-info">
                <div className="tt-bank-row">
                  <span>Ngân hàng</span>
                  <strong>VietinBank</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Số tài khoản</span>
                  <strong>{SEPAY_ACC}</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Chủ tài khoản</span>
                  <strong>{SEPAY_ACC_NAME}</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Nội dung chuyển khoản</span>
                  <strong className="tt-code-highlight">{noiDungCK}</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Số tiền cần thanh toán</span>
                  <strong className="tt-price-highlight">
                    {tongThanhToan.toLocaleString('vi-VN')} đ
                  </strong>
                </div>

                <p className="tt-demo-note">
                  Vui lòng giữ nguyên <strong>nội dung chuyển khoản</strong> (bắt đầu bằng
                  <strong> SEVQR</strong>) và đúng số tiền để hệ thống tự động kích hoạt vé.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Cột phải: Tóm tắt đơn hàng */}
        <aside className="tt-summary-card">
          <div className="tt-summary-movie">
            <img
              src={suat.anh_poster || '/images/godzilla.jpg'}
              alt={suat.tieu_de}
              className="tt-summary-poster"
            />
            <div>
              <h3>{suat.tieu_de}</h3>
              <p>{suat.the_loai}</p>
              <span className="tt-room-tag">{suat.loai_phong}</span>
            </div>
          </div>

          <div className="tt-divider" />

          <div className="tt-summary-rows">
            <div className="tt-summary-row">
              <span>Khách hàng</span>
              <strong>{user?.ho_ten}</strong>
            </div>
            <div className="tt-summary-row">
              <span>Phòng chiếu</span>
              <strong>{suat.ten_phong}</strong>
            </div>
            <div className="tt-summary-row">
              <span>Ngày chiếu</span>
              <strong>{formatDateVN(suat.ngay_chieu)}</strong>
            </div>
            <div className="tt-summary-row">
              <span>Suất chiếu</span>
              <strong>
                {(suat.gio_bat_dau || '').slice(0, 5)} – {(suat.gio_ket_thuc || '').slice(0, 5)}
              </strong>
            </div>
            <div className="tt-summary-row">
              <span>Ghế đã giữ ({tickets.length})</span>
              <strong className="tt-seats-highlight">
                {tickets.map((t) => t.ma_ghe).join(', ')}
              </strong>
            </div>
          </div>

          <div className="tt-divider" />

          <div className="tt-total-row">
            <span>Tổng thanh toán</span>
            <strong>{tongThanhToan.toLocaleString('vi-VN')} đ</strong>
          </div>

          {errorMsg && <div className="tt-error">{errorMsg}</div>}

          <button
            type="button"
            className="tt-btn-confirm"
            disabled={checking || secondsLeft <= 0}
            onClick={() => checkPaymentStatus(true)}
          >
            {checking ? 'Đang kiểm tra giao dịch...' : 'Tôi đã chuyển khoản — Kiểm tra ngay'}
          </button>

          <button
            type="button"
            className="tt-btn-cancel"
            disabled={checking || cancelling}
            onClick={handleCancelOrder}
          >
            {cancelling ? 'Đang hủy...' : 'Hủy giao dịch & chọn lại ghế'}
          </button>
        </aside>
      </div>

      {/* Modal Thanh toán thành công (Tự bật khi Webhook xác nhận) */}
      {isPaid && (
        <div className="tt-modal-backdrop">
          <div className="tt-modal">
            <div className="tt-modal-icon">✓</div>
            <h2>Thanh toán thành công!</h2>
            <p className="tt-modal-sub">
              Hệ thống đã nhận chuyển khoản. Vé điện tử đã sẵn sàng trong mục <strong>Vé của tôi</strong>.
            </p>

            <div className="tt-ticket-list">
              {tickets.map((ve) => (
                <div key={ve.id} className="tt-ticket-row">
                  <span>Ghế <strong>{ve.ma_ghe}</strong></span>
                  <span className="tt-ticket-code">{ve.ma_ve}</span>
                </div>
              ))}
            </div>

            <div className="tt-modal-actions">
              <button
                type="button"
                className="tt-btn-outline"
                onClick={() => navigate('/phim', { replace: true })}
              >
                Về trang phim
              </button>
              <button
                type="button"
                className="tt-btn-primary"
                onClick={() => navigate('/tai-khoan', { replace: true })}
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

export default ThanhToan