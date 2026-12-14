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

function QuanLyDanhGia() {
  const { token } = useAuth()
  const [ds, setDs] = useState([])
  const [keyword, setKeyword] = useState('')
  const [trangThai, setTrangThai] = useState('all')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fetchList = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg('')
    try {
      const params = new URLSearchParams()
      if (keyword.trim()) params.append('keyword', keyword.trim())
      if (trangThai !== 'all') params.append('trang_thai', trangThai)

      const res = await fetch(`${API_URL}/admin/danh-gia?${params.toString()}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không tải được danh sách đánh giá.')
        return
      }
      setDs(json.data || [])
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ.')
    } finally {
      setLoading(false)
    }
  }, [token, keyword, trangThai])

  useEffect(() => {
    fetchList()
  }, [fetchList])

  const handleToggle = async (item) => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const res = await fetch(`${API_URL}/admin/danh-gia/${item.id}/trang-thai`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Thao tác thất bại.')
        return
      }
      setSuccessMsg(json.message)
      fetchList()
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ.')
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Xóa vĩnh viễn đánh giá của "${item.ho_ten}" cho phim "${item.ten_phim}"?`)) return
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const res = await fetch(`${API_URL}/admin/danh-gia/${item.id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không thể xóa đánh giá.')
        return
      }
      setSuccessMsg(json.message)
      fetchList()
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ.')
    }
  }

  return (
    <div className="dh-page">
      <div className="dh-header">
        <div>
          <h1 className="dh-title">Quản lý đánh giá phim</h1>
          <p className="dh-sub">Kiểm duyệt bình luận, theo dõi IP bất thường và ẩn/xóa đánh giá spam</p>
        </div>
        <button type="button" className="dh-btn-outline" onClick={fetchList} disabled={loading}>
          {loading ? 'Đang tải...' : '↻ Làm mới'}
        </button>
      </div>

      <div className="dh-panel">
        <div className="dh-filter-bar">
          <input
            type="text"
            className="dh-input dh-search"
            placeholder="Tìm theo tên phim, người đánh giá, nội dung hoặc IP..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <select
            className="dh-select"
            value={trangThai}
            onChange={(e) => setTrangThai(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="hien_thi">Đang hiển thị</option>
            <option value="bi_an">Đã ẩn</option>
          </select>
        </div>
      </div>

      {errorMsg && <div className="dh-alert dh-alert-error">{errorMsg}</div>}
      {successMsg && <div className="dh-alert dh-alert-success">{successMsg}</div>}

      <div className="dh-panel">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>Đang tải...</div>
        ) : ds.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>Chưa có đánh giá nào.</div>
        ) : (
          <div className="dh-table-wrap">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Phim</th>
                  <th>Người đánh giá</th>
                  <th>Điểm</th>
                  <th>Nội dung</th>
                  <th>IP / Thời gian</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {ds.map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 600 }}>{item.ten_phim}</td>
                    <td>
                      <div>{item.ho_ten}</div>
                      <small style={{ color: '#94a3b8' }}>{item.email}</small>
                      {Boolean(item.da_mua_ve) && (
                        <div>
                          <span className="dh-badge dh-badge-green" style={{ marginTop: 4 }}>
                            ✓ Đã mua vé
                          </span>
                        </div>
                      )}
                    </td>
                    <td style={{ color: '#fbbf24', whiteSpace: 'nowrap', fontWeight: 700 }}>
                      {item.diem_so} ★
                    </td>
                    <td style={{ maxWidth: 280, color: '#cbd5e1' }}>
                      {item.noi_dung || <em style={{ color: '#64748b' }}>(Chỉ chấm điểm)</em>}
                    </td>
                    <td style={{ color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      <div style={{ fontFamily: 'monospace', fontSize: 12 }}>{item.ip_address || '—'}</div>
                      <small>{formatDateTime(item.updated_at || item.created_at)}</small>
                    </td>
                    <td>
                      {item.trang_thai === 'hien_thi' ? (
                        <span className="dh-badge dh-badge-green">Hiển thị</span>
                      ) : (
                        <span className="dh-badge dh-badge-red">Đã ẩn</span>
                      )}
                    </td>
                    <td>
                      <div className="dh-actions">
                        <button type="button" className="dh-btn-sm" onClick={() => handleToggle(item)}>
                          {item.trang_thai === 'hien_thi' ? 'Ẩn' : 'Hiện lại'}
                        </button>
                        <button
                          type="button"
                          className="dh-btn-sm dh-btn-danger"
                          onClick={() => handleDelete(item)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default QuanLyDanhGia