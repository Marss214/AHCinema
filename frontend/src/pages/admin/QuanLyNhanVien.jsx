import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import './QuanLySuatChieu.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

function QuanLyNhanVien() {
  const { token } = useAuth()
  const [dsNhanVien, setDsNhanVien] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const [formData, setFormData] = useState({
    ho_ten: '',
    email: '',
    so_dien_thoai: '',
    mat_khau: '',
  })

  const fetchNhanVien = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/nhan_vien`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setDsNhanVien(data.data || [])
      }
    } catch (err) {
      console.error('Lỗi tải danh sách nhân viên:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) fetchNhanVien()
  }, [token])

  const openAddModal = () => {
    setEditingId(null)
    setFormData({ ho_ten: '', email: '', so_dien_thoai: '', mat_khau: '' })
    setErrorMsg('')
    setShowModal(true)
  }

  const openEditModal = (nv) => {
    setEditingId(nv.id)
    setFormData({
      ho_ten: nv.ho_ten || '',
      email: nv.email || '',
      so_dien_thoai: nv.so_dien_thoai || '',
      mat_khau: '',
    })
    setErrorMsg('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)

    const method = editingId ? 'PUT' : 'POST'
    const url = editingId ? `${API_URL}/nhan_vien/${editingId}` : `${API_URL}/nhan_vien`

    const payload = {
      ho_ten: formData.ho_ten,
      email: formData.email,
      so_dien_thoai: formData.so_dien_thoai || null,
    }
    if (!editingId || formData.mat_khau.trim()) {
      payload.mat_khau = formData.mat_khau
    }

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const firstError = data.errors
          ? Object.values(data.errors)[0][0]
          : data.message || 'Không thể lưu tài khoản nhân viên.'
        setErrorMsg(firstError)
        return
      }

      setShowModal(false)
      fetchNhanVien()
    } catch (err) {
      setErrorMsg('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (nv) => {
    if (!window.confirm(`Xóa tài khoản nhân viên "${nv.ho_ten}" (${nv.email})?`)) return

    try {
      const res = await fetch(`${API_URL}/nhan_vien/${nv.id}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        alert(data.message || 'Không thể xóa nhân viên này.')
        return
      }
      setDsNhanVien((prev) => prev.filter((item) => item.id !== nv.id))
    } catch (err) {
      alert('Lỗi kết nối khi xóa nhân viên!')
    }
  }

  const filtered = dsNhanVien.filter((nv) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      nv.ho_ten?.toLowerCase().includes(q) ||
      nv.email?.toLowerCase().includes(q) ||
      nv.so_dien_thoai?.includes(q)
    )
  })

  return (
    <div className="qlsc-container">
      <div className="qlsc-header">
        <div>
          <h1 className="qlsc-title">Quản lý nhân viên</h1>
          <p className="qlsc-subtitle">
            Cấp và quản lý tài khoản nhân viên quầy vé (chỉ có quyền vận hành, không vào được trang Admin)
          </p>
        </div>
        <button className="qlsc-btn-add" onClick={openAddModal}>
          + Tạo tài khoản nhân viên
        </button>
      </div>

      <div className="qlsc-toolbar">
        <input
          type="text"
          className="qlsc-filter"
          style={{ minWidth: '280px' }}
          placeholder="Tìm theo tên, email hoặc SĐT..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="qlsc-table-wrap">
        <table className="qlsc-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Họ và tên</th>
              <th>Email đăng nhập</th>
              <th>Số điện thoại</th>
              <th>Vai trò</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="qlsc-empty">Đang tải danh sách nhân viên...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="qlsc-empty">Chưa có tài khoản nhân viên nào.</td>
              </tr>
            ) : (
              filtered.map((nv) => (
                <tr key={nv.id}>
                  <td>#{nv.id}</td>
                  <td style={{ fontWeight: 600, color: '#f8fafc' }}>{nv.ho_ten}</td>
                  <td>{nv.email}</td>
                  <td>{nv.so_dien_thoai || '—'}</td>
                  <td>
                    <span className="qlsc-room-badge">Nhân viên</span>
                  </td>
                  <td>
                    <div className="qlsc-actions">
                      <button className="qlsc-btn-edit" onClick={() => openEditModal(nv)}>
                        Sửa
                      </button>
                      <button className="qlsc-btn-delete" onClick={() => handleDelete(nv)}>
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="qlsc-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="qlsc-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="qlsc-modal-title">
              {editingId ? 'Cập nhật nhân viên' : 'Tạo tài khoản nhân viên'}
            </h2>

            {errorMsg && <div className="qlsc-error">{errorMsg}</div>}

            <form onSubmit={handleSubmit}>
              <div className="qlsc-form-group">
                <label>Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={formData.ho_ten}
                  onChange={(e) => setFormData({ ...formData, ho_ten: e.target.value })}
                  placeholder="VD: Trần Thị B"
                />
              </div>

              <div className="qlsc-form-group">
                <label>Email đăng nhập *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="nhanvien@ahcinema.click"
                />
              </div>

              <div className="qlsc-form-group">
                <label>Số điện thoại</label>
                <input
                  type="tel"
                  value={formData.so_dien_thoai}
                  onChange={(e) => setFormData({ ...formData, so_dien_thoai: e.target.value })}
                  placeholder="VD: 0901234567"
                />
              </div>

              <div className="qlsc-form-group">
                <label>
                  {editingId ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu *'}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  value={formData.mat_khau}
                  onChange={(e) => setFormData({ ...formData, mat_khau: e.target.value })}
                  placeholder="Ít nhất 6 ký tự"
                />
              </div>

              <div className="qlsc-modal-footer">
                <button type="button" className="qlsc-btn-cancel" onClick={() => setShowModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="qlsc-btn-save" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default QuanLyNhanVien