import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import './NhanVien.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const getTodayStr = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const renderStatusBadge = (trangThai) => {
  if (trangThai === 'hop_le') return <span className="nv-badge nv-badge-green">Hợp lệ • Chưa soát</span>
  if (trangThai === 'da_su_dung') return <span className="nv-badge nv-badge-blue">Đã soát</span>
  if (trangThai === 'het_han') return <span className="nv-badge nv-badge-amber">Hết hạn (Qua giờ)</span>
  return <span className="nv-badge nv-badge-red">Đã hủy</span>
}

function VeBanTrongNgay() {
  const { token } = useAuth()
  const [ngay, setNgay] = useState(getTodayStr())
  const [data, setData] = useState(null)
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchReport = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`${API_URL}/nhan-vien/thong-ke-ngay?ngay=${ngay}`, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) {
          setError(json.message || 'Không tải được thống kê trong ngày.')
          return
        }
        setData(json)
      } catch {
        setError('Lỗi kết nối tới máy chủ.')
      } finally {
        setLoading(false)
      }
    }
    if (token) fetchReport()
  }, [ngay, token])

  const filteredTickets = useMemo(() => {
    const list = data?.danh_sach_ve || []
    const q = keyword.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (v) =>
        (v.ma_ve || '').toLowerCase().includes(q) ||
        (v.tieu_de || '').toLowerCase().includes(q) ||
        `${v.hang_ghe}${v.so_ghe}`.toLowerCase().includes(q)
    )
  }, [data, keyword])

  const stats = data?.thong_ke || {
    tong_ve: 0,
    tong_doanh_thu: 0,
    da_soat: 0,
    chua_soat: 0,
    ban_tai_quay: 0,
    ban_online: 0,
  }

  return (
    <div className="nv-page">
      <div className="nv-header">
        <div>
          <h1 className="nv-title">Vé bán trong ngày</h1>
          <p className="nv-subtitle">Theo dõi nhanh sản lượng vé, doanh thu ca và tỷ lệ lấp đầy phòng chiếu</p>
        </div>
        <input
          type="date"
          className="nv-date-input"
          value={ngay}
          onChange={(e) => setNgay(e.target.value)}
        />
      </div>

      {error && <div className="nv-alert nv-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <div className="nv-empty">Đang tải số liệu ngày {ngay}...</div>
      ) : (
        <>
          {/* 4 thẻ KPI trực quan */}
          <div className="nv-kpi-grid">
            <div className="nv-kpi-card">
              <span>Tổng vé đã bán</span>
              <strong style={{ color: '#38bdf8' }}>{stats.tong_ve} vé</strong>
              <small>Online: {stats.ban_online} • Tại quầy: {stats.ban_tai_quay}</small>
            </div>
            <div className="nv-kpi-card">
              <span>Doanh thu trong ngày</span>
              <strong style={{ color: '#34d399' }}>
                {Number(stats.tong_doanh_thu).toLocaleString('vi-VN')} đ
              </strong>
              <small>Chỉ tính vé đã thanh toán</small>
            </div>
            <div className="nv-kpi-card">
              <span>Đã soát (Check-in)</span>
              <strong style={{ color: '#a78bfa' }}>{stats.da_soat} vé</strong>
              <small>Khách đã vào phòng chiếu</small>
            </div>
            <div className="nv-kpi-card">
              <span>Hợp lệ chưa soát</span>
              <strong style={{ color: '#fbbf24' }}>{stats.chua_soat} vé</strong>
              <small>Chờ khách đến quầy soát vé</small>
            </div>
          </div>

          {/* Tỷ lệ lấp đầy từng suất chiếu trong ngày */}
          <div className="nv-card">
            <h3 style={{ margin: '0 0 14px 0', fontSize: 16 }}>Tỷ lệ lấp đầy suất chiếu ngày {ngay}</h3>
            {(data?.suat_chieu || []).length === 0 ? (
              <p className="nv-subtitle">Không có suất chiếu nào trong ngày này.</p>
            ) : (
              <div className="nv-progress-list">
                {data.suat_chieu.map((s) => (
                  <div key={s.id} className="nv-progress-item">
                    <div className="nv-progress-head">
                      <span>
                        <strong>{(s.gio_bat_dau || '').slice(0, 5)}</strong> — {s.tieu_de}{' '}
                        <span style={{ color: '#94a3b8' }}>({s.ten_phong})</span>
                      </span>
                      <span>
                        <strong>{s.da_ban}/{s.tong_ghe}</strong> ghế ({s.ty_le}%)
                      </span>
                    </div>
                    <div className="nv-progress-track">
                      <div className="nv-progress-fill" style={{ width: `${s.ty_le}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bảng danh sách vé đã bán trong ngày */}
          <div className="nv-card">
            <div className="nv-header" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Chi tiết vé bán ra ({filteredTickets.length})</h3>
              <input
                type="text"
                className="nv-input"
                placeholder="Tìm mã vé, tên phim, ghế..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                style={{ minWidth: 240 }}
              />
            </div>

            {filteredTickets.length === 0 ? (
              <p className="nv-subtitle">Chưa có vé nào được bán trong ngày {ngay}.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="nv-table">
                  <thead>
                    <tr>
                      <th>Mã vé</th>
                      <th>Phim & Suất chiếu</th>
                      <th>Ghế</th>
                      <th>Kênh bán</th>
                      <th>Giá vé</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTickets.map((v) => {
                      const isPos = ['nhan_vien', 'admin'].includes(v.vai_tro_nguoi_dat)
                      return (
                        <tr key={v.id}>
                          <td style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: 700 }}>
                            {v.ma_ve}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{v.tieu_de}</div>
                            <small style={{ color: '#94a3b8' }}>
                              {v.ngay_chieu} • {(v.gio_bat_dau || '').slice(0, 5)} • {v.ten_phong}
                            </small>
                          </td>
                          <td>
                            <strong>{v.hang_ghe}{v.so_ghe}</strong>
                          </td>
                          <td>
                            <span className={`nv-badge ${isPos ? 'nv-badge-amber' : 'nv-badge-blue'}`}>
                              {isPos ? 'Tại quầy' : 'Online'}
                            </span>
                          </td>
                          <td>{Number(v.tong_tien).toLocaleString('vi-VN')} đ</td>
                          <td>{renderStatusBadge(v.trang_thai_ve)}</td>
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

export default VeBanTrongNgay