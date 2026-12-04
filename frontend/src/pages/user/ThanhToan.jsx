import { useState, useEffect, useMemo } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './ThanhToan.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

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

const PAYMENT_METHODS = [
  {
    id: 'vietqr',
    name: 'Chuyển khoản ngân hàng (VietQR)',
    desc: 'Quét mã QR bằng ứng dụng ngân hàng bất kỳ',
    badge: 'Khuyên dùng',
  },
  {
    id: 'momo',
    name: 'Ví điện tử MoMo',
    desc: 'Quét mã QR bằng ứng dụng MoMo',
    badge: 'Nhanh',
  },
  {
    id: 'vnpay',
    name: 'VNPay / Thẻ ATM nội địa',
    desc: 'Thanh toán qua cổng VNPay QR hoặc thẻ ngân hàng',
    badge: 'Phổ biến',
  },
]

function ThanhToan() {
  const location = useLocation()
  const navigate = useNavigate()
  const { token, user } = useAuth()

  const orderState = location.state || null
  const suat = orderState?.suat || null
  const tickets = orderState?.tickets || []
  const tongThanhToan = Number(orderState?.tongThanhToan || 0)

  const [method, setMethod] = useState('vietqr')
  const [secondsLeft, setSecondsLeft] = useState(orderState?.giuGheGiay || 600)
  const [processing, setProcessing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successData, setSuccessData] = useState(null)

  const veIds = useMemo(() => tickets.map((t) => t.id), [tickets])
  const maDonHang = tickets[0]?.ma_ve || 'AHCINEMA'

  // Đếm ngược thời gian giữ ghế
  useEffect(() => {
    if (!orderState || successData) return

    if (secondsLeft <= 0) {
      setErrorMsg('Hết thời gian giữ ghế (10 phút). Ghế đã được mở lại, vui lòng đặt lại.')
      return
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => clearInterval(timer)
  }, [secondsLeft, orderState, successData])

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

  const qrContent = `AHCINEMA|${method.toUpperCase()}|${maDonHang}|${tongThanhToan}`

  const handleConfirmPayment = async () => {
    if (secondsLeft <= 0) return
    setProcessing(true)
    setErrorMsg('')

    try {
      const res = await fetch(`${API_URL}/ve_ban/xac-nhan-thanh-toan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ve_ids: veIds }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không thể xác nhận thanh toán.')
        return
      }

      setSuccessData(data)
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ Backend.')
    } finally {
      setProcessing(false)
    }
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
      // Bỏ qua lỗi mạng khi hủy, vẫn điều hướng về trang chọn ghế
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
          <h1 className="tt-title">Thanh toán đặt vé</h1>
          <p className="tt-subtitle">Hoàn tất thanh toán trong thời gian giữ ghế để nhận vé điện tử</p>
        </div>

        <div className={`tt-timer-box ${secondsLeft <= 120 ? 'is-urgent' : ''}`}>
          <span>Thời gian giữ ghế</span>
          <strong>{formatCountdown(secondsLeft)}</strong>
        </div>
      </div>

      <div className="tt-layout">
        {/* Cột trái: Chọn phương thức & Khung QR thanh toán */}
        <section className="tt-left">
          <div className="tt-card">
            <h2 className="tt-section-title">1. Chọn phương thức thanh toán</h2>

            <div className="tt-method-list">
              {PAYMENT_METHODS.map((item) => (
                <label
                  key={item.id}
                  className={`tt-method-item ${method === item.id ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={item.id}
                    checked={method === item.id}
                    onChange={() => setMethod(item.id)}
                  />
                  <div className="tt-method-info">
                    <div className="tt-method-name">
                      <span>{item.name}</span>
                      <span className="tt-method-badge">{item.badge}</span>
                    </div>
                    <p>{item.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="tt-card">
            <h2 className="tt-section-title">2. Quét mã thanh toán</h2>

            <div className="tt-qr-panel">
              <div className="tt-qr-frame">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrContent)}`}
                  alt="Mã QR thanh toán"
                />
              </div>

              <div className="tt-bank-info">
                <div className="tt-bank-row">
                  <span>Đơn vị thụ hưởng</span>
                  <strong>CÔNG TY TNHH AHCINEMA</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Phương thức</span>
                  <strong>
                    {PAYMENT_METHODS.find((m) => m.id === method)?.name}
                  </strong>
                </div>
                <div className="tt-bank-row">
                  <span>Nội dung chuyển khoản</span>
                  <strong className="tt-code-highlight">{maDonHang}</strong>
                </div>
                <div className="tt-bank-row">
                  <span>Số tiền cần thanh toán</span>
                  <strong className="tt-price-highlight">
                    {tongThanhToan.toLocaleString('vi-VN')} đ
                  </strong>
                </div>
                <p className="tt-demo-note">
                  Chế độ thanh toán mô phỏng: Sau khi kiểm tra đúng thông tin đơn hàng, bấm
                  <strong> Xác nhận đã thanh toán</strong> để hệ thống xuất vé ngay.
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
            disabled={processing || secondsLeft <= 0}
            onClick={handleConfirmPayment}
          >
            {processing ? 'Đang xác nhận...' : 'Xác nhận đã thanh toán'}
          </button>

          <button
            type="button"
            className="tt-btn-cancel"
            disabled={processing || cancelling}
            onClick={handleCancelOrder}
          >
            {cancelling ? 'Đang hủy...' : 'Hủy giao dịch & chọn lại ghế'}
          </button>
        </aside>
      </div>

      {/* Modal Thanh toán thành công */}
      {successData && (
        <div className="tt-modal-backdrop">
          <div className="tt-modal">
            <div className="tt-modal-icon">✓</div>
            <h2>Thanh toán thành công!</h2>
            <p className="tt-modal-sub">
              Vé điện tử của bạn đã được kích hoạt và lưu trong mục <strong>Vé của tôi</strong>.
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