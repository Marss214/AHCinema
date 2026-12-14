import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import './Dashboard.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatShortMoney = (num) => {
  const n = Number(num || 0)
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return `${n}`
}

const renderStatus = (trangThai) => {
  if (trangThai === 'hop_le') return <span className="ad-badge ad-badge-green">Hợp lệ</span>
  if (trangThai === 'da_su_dung') return <span className="ad-badge ad-badge-blue">Đã soát</span>
  if (trangThai === 'het_han') return <span className="ad-badge ad-badge-amber">Hết hạn</span>
  return <span className="ad-badge ad-badge-red">Đã hủy</span>
}

function Dashboard() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchDashboard = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_URL}/admin/dashboard`, {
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
  }, [token])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const kpi = data?.kpi || {}
  const chartData = data?.doanh_thu_7_ngay || []
  const topPhim = data?.top_phim || []
  const recentTickets = data?.giao_dich_gan_day || []

  const maxDayRev = Math.max(...chartData.map((d) => Number(d.doanh_thu || 0)), 1)
  const maxMovieRev = Math.max(...topPhim.map((m) => Number(m.doanh_thu || 0)), 1)

  return (
    <div className="ad-dash">
      <div className="ad-dash-header">
        <div>
          <h1 className="ad-dash-title">Tổng quan hệ thống</h1>
          <p className="ad-dash-sub">Theo dõi doanh thu, sản lượng vé và hiệu quả khai thác phim theo thời gian thực</p>
        </div>

        <button type="button" className="ad-dash-refresh" onClick={fetchDashboard} disabled={loading}>
          {loading ? 'Đang làm mới...' : '↻ Làm mới số liệu'}
        </button>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: 10, background: 'rgba(244,63,94,0.14)', color: '#fda4af', marginBottom: 18 }}>
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="ad-panel" style={{ textAlign: 'center', color: '#94a3b8' }}>
          Đang tổng hợp dữ liệu...
        </div>
      ) : (
        <>
          {/* 4 thẻ KPI */}
          <div className="ad-kpi-grid">
            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Doanh thu hôm nay</span>
              <strong className="ad-kpi-value" style={{ color: '#34d399' }}>
                {Number(kpi.doanh_thu_hom_nay || 0).toLocaleString('vi-VN')} đ
              </strong>
              <span className="ad-kpi-note">{kpi.ve_ban_hom_nay || 0} vé bán trong ngày</span>
            </div>

            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Doanh thu tháng này</span>
              <strong className="ad-kpi-value" style={{ color: '#38bdf8' }}>
                {Number(kpi.doanh_thu_thang_nay || 0).toLocaleString('vi-VN')} đ
              </strong>
              <span className="ad-kpi-note">
                Tổng lũy kế: {Number(kpi.tong_doanh_thu || 0).toLocaleString('vi-VN')} đ
              </span>
            </div>

            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Tổng vé đã phát hành</span>
              <strong className="ad-kpi-value" style={{ color: '#fb7185' }}>
                {kpi.tong_ve_da_ban || 0} vé
              </strong>
              <span className="ad-kpi-note">{kpi.tong_suat_hom_nay || 0} suất chiếu hôm nay</span>
            </div>

            <div className="ad-kpi-card">
              <span className="ad-kpi-label">Khách hàng & Kho phim</span>
              <strong className="ad-kpi-value" style={{ color: '#a78bfa' }}>
                {kpi.tong_khach_hang || 0} KH
              </strong>
              <span className="ad-kpi-note">Đang quản lý {kpi.tong_phim || 0} bộ phim</span>
            </div>
          </div>

          {/* Biểu đồ 7 ngày & Top 5 phim */}
          <div className="ad-main-grid">
            <div className="ad-panel">
              <h2 className="ad-panel-title">Doanh thu 7 ngày gần nhất</h2>
              <div className="ad-chart-wrap">
                {chartData.map((d) => {
                  const pct = Math.round((Number(d.doanh_thu || 0) / maxDayRev) * 100)
                  return (
                    <div
                      key={d.ngay}
                      className="ad-bar-col"
                      title={`${d.ngay}: ${Number(d.doanh_thu).toLocaleString('vi-VN')} đ (${d.so_ve} vé)`}
                    >
                      <span className="ad-bar-amount">
                        {d.doanh_thu > 0 ? formatShortMoney(d.doanh_thu) : '0'}
                      </span>
                      <div className="ad-bar-track">
                        <div className="ad-bar-fill" style={{ height: `${d.doanh_thu > 0 ? Math.max(pct, 6) : 2}%` }} />
                      </div>
                      <span className="ad-bar-label">{d.nhan}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="ad-panel">
              <h2 className="ad-panel-title">Top 5 phim doanh thu cao nhất</h2>
              {topPhim.length === 0 ? (
                <p className="ad-dash-sub">Chưa có dữ liệu doanh thu phim.</p>
              ) : (
                <div className="ad-top-list">
                  {topPhim.map((phim) => {
                    const pct = Math.round((Number(phim.doanh_thu || 0) / maxMovieRev) * 100)
                    return (
                      <div key={phim.id} className="ad-top-item">
                        <img
                          src={phim.anh_poster || '/images/godzilla.jpg'}
                          alt={phim.tieu_de}
                          className="ad-top-poster"
                        />
                        <div className="ad-top-info">
                          <div className="ad-top-head">
                            <span className="ad-top-name">{phim.tieu_de}</span>
                            <span className="ad-top-rev">
                              {Number(phim.doanh_thu).toLocaleString('vi-VN')} đ
                            </span>
                          </div>
                          <div className="ad-top-bar">
                            <div className="ad-top-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                            {phim.so_ve} vé đã bán
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bảng giao dịch gần đây */}
          <div className="ad-panel">
            <h2 className="ad-panel-title">Giao dịch đặt vé gần đây</h2>
            {recentTickets.length === 0 ? (
              <p className="ad-dash-sub">Chưa có giao dịch thanh toán nào.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Mã vé</th>
                      <th>Phim & Suất chiếu</th>
                      <th>Ghế</th>
                      <th>Người đặt / Kênh</th>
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