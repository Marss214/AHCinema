import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import './QuanLyDonHang.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

function QuanLyKhachHang() {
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

      const res = await fetch(`${API_URL}/admin/khach-hang?${params.toString()}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không tải được danh sách khách hàng.')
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

  const handleToggleLock = async (kh) => {
    const isLocked = kh.trang_thai === 'bi_khoa'
    const ok = window.confirm(
      isLocked
        ? `Mở khóa tài khoản "${kh.email}"?`
        : `Khóa tài khoản "${kh.email}"? Khách sẽ không thể đăng nhập hoặc gửi đánh giá.`
    )
    if (!ok) return

    setErrorMsg('')
    setSuccessMsg('')
    try {
      const res = await fetch(`${API_URL}/admin/khach-hang/${kh.id}/trang-thai`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không thể cập nhật trạng thái.')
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
          <h1 className="dh-title">Quản lý khách hàng</h1>
          <p className="dh-sub">Theo dõi tài khoản thành viên, lịch sử chi tiêu và khóa tài khoản vi phạm</p>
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
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <select
            className="dh-select"
            value={trangThai}
            onChange={(e) => setTrangThai(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="hoat_dong">Đang hoạt động</option>
            <option value="bi_khoa">Đã khóa</option>
          </select>
        </div>
      </div>

      {errorMsg && <div className="dh-alert dh-alert-error">{errorMsg}</div>}
      {successMsg && <div className="dh-alert dh-alert-success">{successMsg}</div>}

      <div className="dh-panel">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>Đang tải...</div>
        ) : ds.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>Chưa có khách hàng nào.</div>
        ) : (
          <div className="dh-table-wrap">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Số điện thoại</th>
                  <th>Vé đã mua</th>
                  <th>Tổng chi tiêu</th>
                  <th>Đánh giá</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {ds.map((kh) => {
                  const isLocked = kh.trang_thai === 'bi_khoa'
                  return (
                    <tr key={kh.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{kh.ho_ten}</div>
                        <small style={{ color: '#94a3b8' }}>{kh.email}</small>
                      </td>
                      <td style={{ color: '#cbd5e1' }}>{kh.so_dien_thoai || '—'}</td>
                      <td><strong>{kh.so_ve} vé</strong></td>
                      <td style={{ color: '#34d399', fontWeight: 700 }}>
                        {Number(kh.tong_chi || 0).toLocaleString('vi-VN')} đ
                      </td>
                      <td>{kh.so_danh_gia} bài</td>
                      <td>
                        {isLocked ? (
                          <span className="dh-badge dh-badge-red">Đã khóa</span>
                        ) : (
                          <span className="dh-badge dh-badge-green">Hoạt động</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`dh-btn-sm ${isLocked ? '' : 'dh-btn-danger'}`}
                          onClick={() => handleToggleLock(kh)}
                        >
                          {isLocked ? 'Mở khóa' : 'Khóa TK'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default QuanLyKhachHang