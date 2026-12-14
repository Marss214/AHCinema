import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import './NhanVien.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const renderTicketStatus = (ve) => {
  if (ve.trang_thai_ve === 'hop_le' && ve.trang_thai_thanh_toan === 'da_thanh_toan') {
    return { label: 'Hợp lệ • Chưa sử dụng', cls: 'nv-badge-green', canCheckIn: true }
  }
  if (ve.trang_thai_ve === 'da_su_dung') {
    return { label: 'Đã sử dụng (Đã soát)', cls: 'nv-badge-amber', canCheckIn: false }
  }
  if (ve.trang_thai_thanh_toan === 'cho_thanh_toan') {
    return { label: 'Chưa thanh toán', cls: 'nv-badge-red', canCheckIn: false }
  }
  return { label: 'Vé đã hủy / Hết hạn', cls: 'nv-badge-red', canCheckIn: false }
}

function SoatVe() {
  const { token } = useAuth()

  const [maVeInput, setMaVeInput] = useState('')
  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [history, setHistory] = useState([])

  const handleLookup = async (e) => {
    e.preventDefault()
    const code = maVeInput.trim().toUpperCase()
    if (!code) return

    setLoading(true)
    setErrorMsg('')
    setSuccessMsg('')
    setTicket(null)

    try {
      const res = await fetch(`${API_URL}/nhan-vien/soat-ve/${encodeURIComponent(code)}`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không tìm thấy vé.')
        return
      }
      setTicket(data.data)
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmCheckIn = async () => {
    if (!ticket) return
    setConfirming(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await fetch(`${API_URL}/nhan-vien/soat-ve/${encodeURIComponent(ticket.ma_ve)}/xac-nhan`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không thể xác nhận soát vé.')
        return
      }

      const updated = { ...ticket, trang_thai_ve: 'da_su_dung' }
      setTicket(updated)
      setSuccessMsg(data.message || 'Soát vé thành công!')
      setHistory((prev) => [
        {
          ma_ve: updated.ma_ve,
          tieu_de: updated.tieu_de,
          ghe: `${updated.hang_ghe}${updated.so_ghe}`,
          ten_phong: updated.ten_phong,
          gio_soat: new Date().toLocaleTimeString('vi-VN'),
        },
        ...prev.slice(0, 9),
      ])
      setMaVeInput('')
    } catch {
      setErrorMsg('Lỗi kết nối khi xác nhận soát vé.')
    } finally {
      setConfirming(false)
    }
  }

  const statusInfo = ticket ? renderTicketStatus(ticket) : null

  return (
    <div className="nv-page">
      <div className="nv-header">
        <div>
          <h1 className="nv-title">Soát vé vào rạp</h1>
          <p className="nv-subtitle">Nhập hoặc quét mã QR trên vé điện tử của khách hàng (VD: AH261203-DBWMGT)</p>
        </div>
      </div>

      <div className="nv-card">
        <form className="nv-search-form" onSubmit={handleLookup}>
          <input
            type="text"
            className="nv-input"
            placeholder="Nhập hoặc quét mã vé..."
            value={maVeInput}
            onChange={(e) => setMaVeInput(e.target.value)}
            autoFocus
          />
          <button type="submit" className="nv-btn-primary" disabled={loading || !maVeInput.trim()}>
            {loading ? 'Đang tra cứu...' : 'Kiểm tra vé'}
          </button>
        </form>

        {errorMsg && <div className="nv-alert nv-alert-error">{errorMsg}</div>}
        {successMsg && <div className="nv-alert nv-alert-success">{successMsg}</div>}
      </div>

      {ticket && statusInfo && (
        <div className="nv-card">
          <div className="nv-ticket-detail">
            <img
              src={ticket.anh_poster || '/images/godzilla.jpg'}
              alt={ticket.tieu_de}
              className="nv-poster"
              style={{ width: 95, height: 135 }}
            />

            <div className="nv-ticket-info">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>{ticket.tieu_de}</h2>
                <span className={`nv-badge ${statusInfo.cls}`}>{statusInfo.label}</span>
              </div>

              <div className="nv-info-grid">
                <div className="nv-info-box">
                  <span>Mã vé</span>
                  <strong style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{ticket.ma_ve}</strong>
                </div>
                <div className="nv-info-box">
                  <span>Ghế ngồi</span>
                  <strong style={{ color: '#fb7185' }}>
                    {ticket.hang_ghe}{ticket.so_ghe} ({ticket.loai_ghe === 'vip' ? 'VIP' : 'Thường'})
                  </strong>
                </div>
                <div className="nv-info-box">
                  <span>Phòng chiếu</span>
                  <strong>{ticket.ten_phong} ({ticket.loai_phong})</strong>
                </div>
                <div className="nv-info-box">
                  <span>Suất chiếu</span>
                  <strong>
                    {ticket.ngay_chieu} • {(ticket.gio_bat_dau || '').slice(0, 5)}
                  </strong>
                </div>
                <div className="nv-info-box">
                  <span>Khách hàng</span>
                  <strong>{ticket.ten_khach || 'Khách tại quầy'}</strong>
                </div>
                <div className="nv-info-box">
                  <span>Giá vé</span>
                  <strong>{Number(ticket.tong_tien).toLocaleString('vi-VN')} đ</strong>
                </div>
              </div>

              {statusInfo.canCheckIn ? (
                <button
                  type="button"
                  className="nv-btn-success"
                  disabled={confirming}
                  onClick={handleConfirmCheckIn}
                >
                  {confirming ? 'Đang xác nhận...' : '✓ Xác nhận cho khách vào rạp'}
                </button>
              ) : (
                <div className="nv-alert nv-alert-error" style={{ marginTop: 0 }}>
                  Không thể soát vé này ({statusInfo.label}).
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="nv-card">
          <h3 style={{ marginTop: 0, fontSize: 16 }}>Vé vừa soát trong ca ({history.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.map((item, idx) => (
              <div
                key={`${item.ma_ve}-${idx}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '10px 14px',
                  background: '#0f172a',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <span>
                  <strong style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{item.ma_ve}</strong> — {item.tieu_de}
                </span>
                <span style={{ color: '#94a3b8' }}>
                  Ghế <strong style={{ color: '#f8fafc' }}>{item.ghe}</strong> • {item.ten_phong} • {item.gio_soat}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default SoatVe