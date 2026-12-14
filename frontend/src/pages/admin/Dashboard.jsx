import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './Dashboard.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatShortMoney = (num) => {
  const n = Number(num || 0)
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return `${n}`
}

const formatDateTime = (str) => {
  if (!str) return ''
  const d = new Date(str)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const renderStatus = (trangThai) => {
  if (trangThai === 'hop_le') return <span className="dash-badge dash-badge-green">Hợp lệ</span>
  if (trangThai === 'da_su_dung') return <span className="dash-badge dash-badge-blue">Đã soát</span>
  if (trangThai === 'het_han') return <span className="dash-badge dash-badge-amber">Hết hạn</span>
  return <span className="dash-badge dash-badge-red">Đã hủy</span>
}

function Dashboard() {
  const { token } = useAuth()
  const [days, setDays] = useState(7)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchDashboard = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_URL}/admin/dashboard?days=${days}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.message || 'Không tải được dữ liệu Dashboard.')
        return
      }
      setData(json)
    } catch {
      setError('Lỗi kết nối tới máy chủ Backend.')
    } finally {
      setLoading(false)
    }
  }, [token, days])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const kpi = data?.kpi || {}
  const kenh = data?.kenh_ban || {
    online: { so_ve: 0, doanh_thu: 0 },
    tai_quay: { so_ve: 0, doanh_thu: 0 },
  }
  const stCount = data?.trang_thai_ve || { hop_le: 0, da_su_dung: 0, het_han: 0, da_huy: 0 }
  const chartData = data?.doanh_thu_theo_ngay || []
  const topPhim = data?.top_phim || []
  const suatHomNay = data?.suat_chieu_hom_nay || []
  const recentTickets = data?.giao_dich_gan_day || []

  const maxDayRev = Math.max(...chartData.map((d) => Number(d.doanh_thu || 0)), 1)
  const totalPeriodRev = chartData.reduce((s, d) => s + Number(d.doanh_thu || 0), 0)
  const totalPeriodTickets = chartData.reduce((s, d) => s + Number(d.so_ve || 0), 0)
  const maxMovieRev = Math.max(...topPhim.map((m) => Number(m.doanh_thu || 0)), 1)

  const totalChannelTickets = (kenh.online?.so_ve || 0) + (kenh.tai_quay?.so_ve || 0)
  const onlinePct = totalChannelTickets > 0 ? Math.round((kenh.online.so_ve / totalChannelTickets) * 100) : 0
  const posPct = totalChannelTickets > 0 ? 100 - onlinePct : 0

  const homNay = Number(kpi.doanh_thu_hom_nay || 0)
  const homQua = Number(kpi.doanh_thu_hom_qua || 0)
  const deltaPct = homQua > 0 ? Math.round(((homNay - homQua) / homQua) * 100) : homNay > 0 ? 100 : 0

  return (
    <div className="dash-dash">
      <div className="dash-dash-header">
        <div>
          <h1 className="dash-dash-title">Tổng quan kinh doanh</h1>
          <p className="dash-dash-sub">Theo dõi doanh thu, sản lượng vé, tỷ lệ lấp đầy và hiệu quả khai thác phim</p>
        </div>

        <div className="dash-dash-actions">
          <div className="dash-range-group">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                className={`dash-range-btn ${days === d ? 'active' : ''}`}
                onClick={() => setDays(d)}
              >
                {d} ngày
              </button>
            ))}
          </div>
          <button type="button" className="dash-dash-refresh" onClick={fetchDashboard} disabled={loading}>
            {loading ? 'Đang tải...' : '↻ Làm mới'}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: 10, background: 'rgba(244,63,94,0.14)', color: '#fda4af', marginBottom: 18 }}>
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="dash-panel" style={{ textAlign: 'center', color: '#94a3b8' }}>
          Đang tổng hợp dữ liệu...
        </div>
      ) : (
        <>
          {/* Hàng 1: 4 thẻ KPI */}
          <div className="dash-kpi-grid">
            <div className="dash-kpi-card">
              <div className="dash-kpi-top">
                <span className="dash-kpi-label">Doanh thu hôm nay</span>
                <span className={`dash-kpi-delta ${deltaPct >= 0 ? 'up' : 'down'}`}>
                  {deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs hôm qua
                </span>
              </div>
              <strong className="dash-kpi-value" style={{ color: '#34d399' }}>
                {homNay.toLocaleString('vi-VN')} đ
              </strong>
              <span className="dash-kpi-note">
                {kpi.ve_ban_hom_nay || 0} vé hôm nay • Hôm qua: {homQua.toLocaleString('vi-VN')} đ
              </span>
            </div>

            <div className="dash-kpi-card">
              <span className="dash-kpi-label">Doanh thu tháng này</span>
              <strong className="dash-kpi-value" style={{ color: '#38bdf8' }}>
                {Number(kpi.doanh_thu_thang_nay || 0).toLocaleString('vi-VN')} đ
              </strong>
              <span className="dash-kpi-note">
                {kpi.ve_thang_nay || 0} vé • TB: {Number(kpi.gia_ve_trung_binh || 0).toLocaleString('vi-VN')} đ/vé
              </span>
            </div>

            <div className="dash-kpi-card">
              <span className="dash-kpi-label">Tổng vé đã phát hành</span>
              <strong className="dash-kpi-value" style={{ color: '#fb7185' }}>
                {kpi.tong_ve_da_ban || 0} vé
              </strong>
              <span className="dash-kpi-note">
                Tổng lũy kế: {Number(kpi.tong_doanh_thu || 0).toLocaleString('vi-VN')} đ
              </span>
            </div>

            <div className="dash-kpi-card">
              <span className="dash-kpi-label">Quy mô hệ thống</span>
              <strong className="dash-kpi-value" style={{ color: '#a78bfa' }}>
                {kpi.tong_khach_hang || 0} KH
              </strong>
              <span className="dash-kpi-note">
                {kpi.tong_phim || 0} phim • {kpi.tong_phong || 0} phòng • {kpi.tong_suat_hom_nay || 0} suất hôm nay
              </span>
            </div>
          </div>

          {/* Hàng 2: Biểu đồ doanh thu + Kênh bán & Trạng thái vé */}
          <div className="dash-main-grid">
            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2 className="dash-panel-title">Doanh thu {days} ngày gần nhất</h2>
                <span className="dash-panel-meta">
                  Tổng kỳ: <strong style={{ color: '#f8fafc' }}>{totalPeriodRev.toLocaleString('vi-VN')} đ</strong> ({totalPeriodTickets} vé)
                </span>
              </div>

              <div className="dash-chart-scroll">
                <div className="dash-chart-wrap">
                  {chartData.map((d) => {
                    const pct = Math.round((Number(d.doanh_thu || 0) / maxDayRev) * 100)
                    return (
                      <div
                        key={d.ngay}
                        className="dash-bar-col"
                        title={`${d.ngay}: ${Number(d.doanh_thu).toLocaleString('vi-VN')} đ (${d.so_ve} vé)`}
                      >
                        <span className="dash-bar-amount">
                          {d.doanh_thu > 0 ? formatShortMoney(d.doanh_thu) : '0'}
                        </span>
                        <div className="dash-bar-track">
                          <div
                            className="dash-bar-fill"
                            style={{ height: `${d.doanh_thu > 0 ? Math.max(pct, 6) : 2}%` }}
                          />
                        </div>
                        <span className="dash-bar-label">{d.nhan}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2 className="dash-panel-title">Kênh bán & Trạng thái vé</h2>
              </div>

              <div className="dash-split-block">
                <div className="dash-split-legend">
                  <span>
                    <strong style={{ color: '#38bdf8' }}>● Online:</strong> {kenh.online?.so_ve || 0} vé ({onlinePct}%)
                  </span>
                  <span>
                    <strong style={{ color: '#f59e0b' }}>● Tại quầy:</strong> {kenh.tai_quay?.so_ve || 0} vé ({posPct}%)
                  </span>
                </div>
                <div className="dash-split-bar">
                  <div className="dash-split-online" style={{ width: `${onlinePct}%` }} />
                  <div className="dash-split-pos" style={{ width: `${posPct}%` }} />
                </div>
                <div className="dash-split-legend" style={{ color: '#94a3b8' }}>
                  <span>{Number(kenh.online?.doanh_thu || 0).toLocaleString('vi-VN')} đ</span>
                  <span>{Number(kenh.tai_quay?.doanh_thu || 0).toLocaleString('vi-VN')} đ</span>
                </div>
              </div>

              <div className="dash-status-grid">
                <div className="dash-status-box">
                  <span>Hợp lệ (Chờ xem)</span>
                  <strong style={{ color: '#34d399' }}>{stCount.hop_le}</strong>
                </div>
                <div className="dash-status-box">
                  <span>Đã soát (Check-in)</span>
                  <strong style={{ color: '#38bdf8' }}>{stCount.da_su_dung}</strong>
                </div>
                <div className="dash-status-box">
                  <span>Hết hạn (Qua giờ)</span>
                  <strong style={{ color: '#fbbf24' }}>{stCount.het_han}</strong>
                </div>
                <div className="dash-status-box">
                  <span>Đã hủy / Hết giữ chỗ</span>
                  <strong style={{ color: '#fb7185' }}>{stCount.da_huy}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Hàng 3: Top 5 phim + Tỷ lệ lấp đầy suất chiếu hôm nay */}
          <div className="dash-two-col">
            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2 className="dash-panel-title">Top 5 phim doanh thu cao nhất</h2>
              </div>
              {topPhim.length === 0 ? (
                <p className="dash-dash-sub">Chưa có dữ liệu doanh thu phim.</p>
              ) : (
                <div className="dash-top-list">
                  {topPhim.map((phim) => {
                    const pct = Math.round((Number(phim.doanh_thu || 0) / maxMovieRev) * 100)
                    return (
                      <div key={phim.id} className="dash-top-item">
                        <img
                          src={phim.anh_poster || '/images/godzilla.jpg'}
                          alt={phim.tieu_de}
                          className="dash-top-poster"
                        />
                        <div className="dash-top-info">
                          <div className="dash-top-head">
                            <span className="dash-top-name">{phim.tieu_de}</span>
                            <span className="dash-top-rev">
                              {Number(phim.doanh_thu).toLocaleString('vi-VN')} đ
                            </span>
                          </div>
                          <div className="dash-top-bar">
                            <div className="dash-top-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                            {phim.so_ve} vé • Chiếm {phim.ty_le_doanh_thu}% tổng doanh thu
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2 className="dash-panel-title">Tỷ lệ lấp đầy suất chiếu hôm nay</h2>
                <Link to="/admin/suat-chieu" className="dash-link-btn">Quản lý suất →</Link>
              </div>
              {suatHomNay.length === 0 ? (
                <p className="dash-dash-sub">Hôm nay chưa có suất chiếu nào được lên lịch.</p>
              ) : (
                <div className="dash-top-list">
                  {suatHomNay.map((s) => (
                    <div key={s.id}>
                      <div className="dash-top-head">
                        <span className="dash-top-name">
                          <strong>{(s.gio_bat_dau || '').slice(0, 5)}</strong> — {s.tieu_de}{' '}
                          <span style={{ color: '#94a3b8', fontWeight: 400 }}>({s.ten_phong})</span>
                        </span>
                        <span style={{ color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                          {s.da_ban}/{s.tong_ghe} ghế ({s.ty_le}%)
                        </span>
                      </div>
                      <div className="dash-top-bar">
                        <div className="dash-top-fill pink" style={{ width: `${s.ty_le}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Hàng 4: Bảng giao dịch đặt vé gần đây */}
          <div className="dash-panel">
            <div className="dash-panel-head">
              <h2 className="dash-panel-title">10 giao dịch đặt vé gần nhất</h2>
              <Link to="/admin/don-hang" className="dash-link-btn">Xem tất cả đơn vé →</Link>
            </div>
            {recentTickets.length === 0 ? (
              <p className="dash-dash-sub">Chưa có giao dịch thanh toán nào.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Mã vé</th>
                      <th>Phim & Suất chiếu</th>
                      <th>Ghế</th>
                      <th>Người đặt / Kênh</th>
                      <th>Thời gian đặt</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTickets.map((ve) => {
                      const isPos = ['nhan_vien', 'admin'].includes(ve.vai_tro_nguoi_dat)
                      return (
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
                            <small style={{ color: '#94a3b8' }}>
                              {isPos ? 'Bán tại quầy' : 'Đặt Online'}
                            </small>
                          </td>
                          <td style={{ color: '#94a3b8' }}>{formatDateTime(ve.created_at)}</td>
                          <td style={{ fontWeight: 700 }}>
                            {Number(ve.tong_tien).toLocaleString('vi-VN')} đ
                          </td>
                          <td>{renderStatus(ve.trang_thai_ve)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default Dashboard