import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import './QuanLyDonHang.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatDateTime = (str) => {
  if (!str) return ''
  const d = new Date(str)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const renderStatus = (trangThai) => {
  if (trangThai === 'hop_le') return <span className="dh-badge dh-badge-green">Hợp lệ</span>
  if (trangThai === 'da_su_dung') return <span className="dh-badge dh-badge-blue">Đã soát</span>
  if (trangThai === 'het_han') return <span className="dh-badge dh-badge-amber">Hết hạn</span>
  if (trangThai === 'cho_thanh_toan') return <span className="dh-badge dh-badge-gray">Chờ thanh toán</span>
  return <span className="dh-badge dh-badge-red">Đã hủy</span>
}

function QuanLyDonHang() {
  const { token } = useAuth()

  const [dsVe, setDsVe] = useState([])
  const [stats, setStats] = useState({
    tong_ve: 0,
    tong_doanh_thu: 0,
    hop_le: 0,
    da_su_dung: 0,
    het_han: 0,
    da_huy: 0,
  })

  // Bộ lọc
  const [keyword, setKeyword] = useState('')
  const [trangThai, setTrangThai] = useState('all')
  const [kenh, setKenh] = useState('all')
  const [tuNgay, setTuNgay] = useState('')
  const [denNgay, setDenNgay] = useState('')

  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState(null)
  const [selectedVe, setSelectedVe] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fetchOrders = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg('')

    try {
      const params = new URLSearchParams()
      if (keyword.trim()) params.append('keyword', keyword.trim())
      if (trangThai !== 'all') params.append('trang_thai', trangThai)
      if (kenh !== 'all') params.append('kenh', kenh)
      if (tuNgay) params.append('tu_ngay', tuNgay)
      if (denNgay) params.append('den_ngay', denNgay)

      const res = await fetch(`${API_URL}/admin/ve-ban?${params.toString()}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không tải được danh sách vé.')
        return
      }
      setDsVe(json.data || [])
      if (json.thong_ke) setStats(json.thong_ke)
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ Backend.')
    } finally {
      setLoading(false)
    }
  }, [token, keyword, trangThai, kenh, tuNgay, denNgay])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const handleResetFilters = () => {
    setKeyword('')
    setTrangThai('all')
    setKenh('all')
    setTuNgay('')
    setDenNgay('')
  }

  const handleCancelTicket = async (ve) => {
    const ok = window.confirm(
      `Xác nhận hủy vé ${ve.ma_ve} (Ghế ${ve.hang_ghe}${ve.so_ghe} - ${ve.tieu_de})?\nGhế sẽ được giải phóng ngay để khách khác đặt.`
    )
    if (!ok) return

    setCancellingId(ve.id)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await fetch(`${API_URL}/admin/ve-ban/${ve.id}/huy`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không thể hủy vé.')
        return
      }
      setSuccessMsg(json.message || 'Đã hủy vé thành công.')
      if (selectedVe?.id === ve.id) setSelectedVe(null)
      fetchOrders()
    } catch {
      setErrorMsg('Lỗi kết nối khi hủy vé.')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="dh-page">
      <div className="dh-header">
        <div>
          <h1 className="dh-title">Quản lý vé & đơn hàng</h1>
          <p className="dh-sub">Tra cứu toàn bộ giao dịch Online và Tại quầy, kiểm tra mã vé và xử lý hủy vé</p>
        </div>

        <button type="button" className="dh-btn-outline" onClick={fetchOrders} disabled={loading}>
          {loading ? 'Đang tải...' : '↻ Làm mới'}
        </button>
      </div>

      {/* 5 thẻ thống kê nhanh theo bộ lọc */}
      <div className="dh-stats-grid">
        <div className="dh-stat-card">
          <span>Tổng vé đang hiển thị</span>
          <strong style={{ color: '#f8fafc' }}>{stats.tong_ve} vé</strong>
        </div>
        <div className="dh-stat-card">
          <span>Doanh thu hợp lệ</span>
          <strong style={{ color: '#34d399' }}>
            {Number(stats.tong_doanh_thu || 0).toLocaleString('vi-VN')} đ
          </strong>
        </div>
        <div className="dh-stat-card">
          <span>Hợp lệ (Chờ xem)</span>
          <strong style={{ color: '#38bdf8' }}>{stats.hop_le}</strong>
        </div>
        <div className="dh-stat-card">
          <span>Đã soát (Check-in)</span>
          <strong style={{ color: '#a78bfa' }}>{stats.da_su_dung}</strong>
        </div>
        <div className="dh-stat-card">
          <span>Đã hủy</span>
          <strong style={{ color: '#fb7185' }}>{stats.da_huy}</strong>
        </div>
      </div>

      {/* Thanh bộ lọc */}
      <div className="dh-panel">
        <div className="dh-filter-bar">
          <input
            type="text"
            className="dh-input dh-search"
            placeholder="Tìm mã vé, tên phim, tên hoặc email người đặt..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />

          <select
            className="dh-select"
            value={trangThai}
            onChange={(e) => setTrangThai(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="hop_le">Hợp lệ</option>
            <option value="da_su_dung">Đã soát</option>
            <option value="het_han">Hết hạn</option>
            <option value="cho_thanh_toan">Chờ thanh toán</option>
            <option value="da_huy">Đã hủy</option>
          </select>

          <select
            className="dh-select"
            value={kenh}
            onChange={(e) => setKenh(e.target.value)}
          >
            <option value="all">Tất cả kênh bán</option>
            <option value="online">Đặt Online</option>
            <option value="tai_quay">Bán tại quầy</option>
          </select>

          <input
            type="date"
            className="dh-input"
            title="Từ ngày"
            value={tuNgay}
            onChange={(e) => setTuNgay(e.target.value)}
          />
          <input
            type="date"
            className="dh-input"
            title="Đến ngày"
            value={denNgay}
            onChange={(e) => setDenNgay(e.target.value)}
          />

          <button type="button" className="dh-btn-outline" onClick={handleResetFilters}>
            Xóa lọc
          </button>
        </div>
      </div>

      {errorMsg && <div className="dh-alert dh-alert-error">{errorMsg}</div>}
      {successMsg && <div className="dh-alert dh-alert-success">{successMsg}</div>}

      {/* Bảng danh sách vé */}
      <div className="dh-panel">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#94a3b8' }}>
            Đang tải danh sách vé...
          </div>
        ) : dsVe.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#94a3b8' }}>
            Không tìm thấy vé nào phù hợp với bộ lọc.
          </div>
        ) : (
          <div className="dh-table-wrap">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Mã vé</th>
                  <th>Phim & Suất chiếu</th>
                  <th>Ghế</th>
                  <th>Người đặt / Kênh</th>
                  <th>Thời gian đặt</th>
                  <th>Số tiền</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {dsVe.map((ve) => (
                  <tr key={ve.id}>
                    <td style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: 700 }}>
                      {ve.ma_ve}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ve.tieu_de}</div>
                      <small style={{ color: '#94a3b8' }}>
                        {ve.ngay_chieu} • {(ve.gio_bat_dau || '').slice(0, 5)} • {ve.ten_phong}
                      </small>
                    </td>
                    <td>
                      <strong>{ve.hang_ghe}{ve.so_ghe}</strong>
                    </td>
                    <td>
                      <div>{ve.ten_nguoi_dat || 'Khách vãng lai'}</div>
                      <small style={{ color: ve.kenh_ban === 'tai_quay' ? '#fbbf24' : '#38bdf8' }}>
                        {ve.kenh_ban === 'tai_quay' ? 'Bán tại quầy' : 'Đặt Online'}
                      </small>
                    </td>
                    <td style={{ color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {formatDateTime(ve.created_at)}
                    </td>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {Number(ve.tong_tien).toLocaleString('vi-VN')} đ
                    </td>
                    <td>{renderStatus(ve.trang_thai_hien_thi)}</td>
                    <td>
                      <div className="dh-actions">
                        <button
                          type="button"
                          className="dh-btn-sm"
                          onClick={() => setSelectedVe(ve)}
                        >
                          Chi tiết
                        </button>
                        {ve.co_the_huy && (
                          <button
                            type="button"
                            className="dh-btn-sm dh-btn-danger"
                            disabled={cancellingId === ve.id}
                            onClick={() => handleCancelTicket(ve)}
                          >
                            {cancellingId === ve.id ? 'Đang hủy...' : 'Hủy vé'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal chi tiết vé */}
      {selectedVe && (
        <div className="dh-modal-backdrop" onClick={() => setSelectedVe(null)}>
          <div className="dh-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="dh-modal-close" onClick={() => setSelectedVe(null)}>
              ✕
            </button>

            <h2 style={{ margin: '0 0 4px 0', fontSize: 19 }}>{selectedVe.tieu_de}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: 700 }}>
                {selectedVe.ma_ve}
              </span>
              {renderStatus(selectedVe.trang_thai_hien_thi)}
            </div>

            <div className="dh-qr-box">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                  selectedVe.ma_ve
                )}`}
                alt={selectedVe.ma_ve}
                width={150}
                height={150}
              />
            </div>

            <div className="dh-detail-grid">
              <div className="dh-detail-item">
                <span>Suất chiếu</span>
                <strong>
                  {selectedVe.ngay_chieu} • {(selectedVe.gio_bat_dau || '').slice(0, 5)}
                </strong>
              </div>
              <div className="dh-detail-item">
                <span>Phòng & Ghế</span>
                <strong>
                  {selectedVe.ten_phong} • Ghế {selectedVe.hang_ghe}{selectedVe.so_ghe}
                </strong>
              </div>
              <div className="dh-detail-item">
                <span>Người đặt</span>
                <strong>{selectedVe.ten_nguoi_dat || 'Khách vãng lai'}</strong>
              </div>
              <div className="dh-detail-item">
                <span>Email / Kênh</span>
                <strong>
                  {selectedVe.email_nguoi_dat || '—'} ({selectedVe.kenh_ban === 'tai_quay' ? 'Tại quầy' : 'Online'})
                </strong>
              </div>
              <div className="dh-detail-item">
                <span>Thanh toán</span>
                <strong>
                  {selectedVe.trang_thai_thanh_toan === 'da_thanh_toan' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                </strong>
              </div>
              <div className="dh-detail-item">
                <span>Số tiền</span>
                <strong style={{ color: '#34d399' }}>
                  {Number(selectedVe.tong_tien).toLocaleString('vi-VN')} đ
                </strong>
              </div>
            </div>

            {selectedVe.co_the_huy && (
              <div style={{ marginTop: 16, textAlign: 'right' }}>
                <button
                  type="button"
                  className="dh-btn-primary"
                  disabled={cancellingId === selectedVe.id}
                  onClick={() => handleCancelTicket(selectedVe)}
                >
                  {cancellingId === selectedVe.id ? 'Đang xử lý...' : 'Hủy vé & Giải phóng ghế'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default QuanLyDonHang