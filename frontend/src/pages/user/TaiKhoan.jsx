import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './TaiKhoan.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const formatDateVN = (dateStr) => {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

const getInitials = (name) => {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts[parts.length - 1].charAt(0).toUpperCase()
}

const VAI_TRO_LABEL = {
  admin: 'Quản trị viên',
  nhan_vien: 'Nhân viên',
  khach_hang: 'Thành viên',
}

const TRANG_THAI_VE_MAP = {
 hop_le: { label: 'Hợp lệ • Chưa sử dụng', className: 'badge-valid' },
  da_su_dung: { label: 'Đã check-in', className: 'badge-used' },
  het_han: { label: 'Hết hạn • Qua suất chiếu', className: 'badge-expired' },
  da_huy: { label: 'Đã hủy', className: 'badge-cancelled' },
}

function TaiKhoan() {
  const { user, token, login, logout } = useAuth()
  const navigate = useNavigate()

  const [dsVe, setDsVe] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('all')
  const [selectedTicket, setSelectedTicket] = useState(null)

  // Modal chỉnh sửa hồ sơ
  const [showEditModal, setShowEditModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [editSuccess, setEditSuccess] = useState('')
  const [formData, setFormData] = useState({
    ho_ten: '',
    so_dien_thoai: '',
    mat_khau_cu: '',
    mat_khau_moi: '',
  })

  useEffect(() => {
    const fetchVeCuaToi = async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API_URL}/ve_ban/cua-toi`, {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok) {
          setDsVe(data.data || [])
        }
      } catch (err) {
        console.error('Lỗi tải danh sách vé:', err)
      } finally {
        setLoading(false)
      }
    }

    if (token) fetchVeCuaToi()
  }, [token])

  const filteredTickets = useMemo(() => {
    if (filterStatus === 'all') return dsVe
    return dsVe.filter((ve) => ve.trang_thai_ve === filterStatus)
  }, [dsVe, filterStatus])

  const openEditModal = () => {
    setFormData({
      ho_ten: user?.ho_ten || '',
      so_dien_thoai: user?.so_dien_thoai || '',
      mat_khau_cu: '',
      mat_khau_moi: '',
    })
    setEditError('')
    setEditSuccess('')
    setShowEditModal(true)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setEditError('')
    setEditSuccess('')

    try {
      const payload = {
        ho_ten: formData.ho_ten,
        so_dien_thoai: formData.so_dien_thoai || null,
      }
      if (formData.mat_khau_moi.trim()) {
        payload.mat_khau_cu = formData.mat_khau_cu
        payload.mat_khau_moi = formData.mat_khau_moi
      }

      const res = await fetch(`${API_URL}/me`, {
        method: 'PUT',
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
          : data.message || 'Không thể cập nhật thông tin.'
        setEditError(firstError)
        return
      }

      // Đồng bộ lại thông tin user mới vào AuthContext & localStorage
      if (data.user) {
        login(token, data.user)
      }

      setEditSuccess('Đã lưu thay đổi thành công!')
      setTimeout(() => setShowEditModal(false), 700)
    } catch (err) {
      setEditError('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/dang-nhap', { replace: true })
  }

  return (
    <div className="tk-container">
      <div className="tk-layout">
        {/* Cột trái: Thẻ thông tin cá nhân */}
        <aside className="tk-profile-card">
          <div className="tk-avatar">{getInitials(user?.ho_ten)}</div>

          <h2 className="tk-name">{user?.ho_ten}</h2>
          <span className="tk-role-badge">
            {VAI_TRO_LABEL[user?.vai_tro] || 'Thành viên'}
          </span>

          <div className="tk-info-list">
            <div className="tk-info-item">
              <span>Email</span>
              <strong>{user?.email}</strong>
            </div>
            <div className="tk-info-item">
              <span>Số điện thoại</span>
              <strong>{user?.so_dien_thoai || 'Chưa cập nhật'}</strong>
            </div>
            <div className="tk-info-item">
              <span>Tổng vé đã đặt</span>
              <strong>{dsVe.length} vé</strong>
            </div>
          </div>

          <button type="button" className="tk-btn-edit" onClick={openEditModal}>
            Chỉnh sửa thông tin
          </button>

          <button type="button" className="tk-btn-logout" onClick={handleLogout}>
            Đăng xuất
          </button>
        </aside>

        {/* Cột phải: Danh sách Vé của tôi */}
        <section className="tk-tickets-card">
          <div className="tk-tickets-header">
            <h1 className="tk-section-title">Vé của tôi</h1>

            <div className="tk-filter-tabs">
              <button
                type="button"
                className={`tk-filter-btn ${filterStatus === 'all' ? 'active' : ''}`}
                onClick={() => setFilterStatus('all')}
              >
                Tất cả ({dsVe.length})
              </button>
              <button
                type="button"
                className={`tk-filter-btn ${filterStatus === 'hop_le' ? 'active' : ''}`}
                onClick={() => setFilterStatus('hop_le')}
              >
                Hợp lệ
              </button>
              <button
                type="button"
                className={`tk-filter-btn ${filterStatus === 'da_su_dung' ? 'active' : ''}`}
                onClick={() => setFilterStatus('da_su_dung')}
              >
                Đã sử dụng
              </button>
              <button
                type="button"
                className={`tk-filter-btn ${filterStatus === 'het_han' ? 'active' : ''}`}
                onClick={() => setFilterStatus('het_han')}
              >
                Hết hạn
              </button>
            </div>
          </div>

          {loading ? (
            <div className="tk-empty">Đang tải lịch sử đặt vé...</div>
          ) : filteredTickets.length === 0 ? (
            <div className="tk-empty">
              <p>Bạn chưa có vé nào trong mục này.</p>
              <Link to="/phim" className="tk-btn-explore">
                Khám phá phim đang chiếu
              </Link>
            </div>
          ) : (
            <div className="tk-ticket-list">
              {filteredTickets.map((ve) => {
                const statusInfo = TRANG_THAI_VE_MAP[ve.trang_thai_ve] || {
                  label: ve.trang_thai_ve,
                  className: 'badge-used',
                }
                const maGhe = `${ve.hang_ghe}${ve.so_ghe}`

                return (
                  <div key={ve.id} className="tk-ticket-item">
                    <div className="tk-ticket-left">
                      <img
                        src={ve.anh_poster || '/images/godzilla.jpg'}
                        alt={ve.tieu_de}
                        className="tk-ticket-poster"
                      />

                      <div className="tk-ticket-meta">
                        <h3 className="tk-ticket-title">{ve.tieu_de}</h3>
                        <p className="tk-ticket-line">
                          {formatDateVN(ve.ngay_chieu)} · {(ve.gio_bat_dau || '').slice(0, 5)} –{' '}
                          {(ve.gio_ket_thuc || '').slice(0, 5)} · {ve.ten_phong} ({ve.loai_phong})
                        </p>
                        <p className="tk-ticket-line">
                          Ghế <strong>{maGhe}</strong> (
                          {String(ve.loai_ghe).toLowerCase() === 'vip' ? 'VIP' : 'Thường'}) ·{' '}
                          <span className="tk-ticket-price">
                            {Number(ve.tong_tien || 0).toLocaleString('vi-VN')} đ
                          </span>
                        </p>

                        <div className="tk-ticket-badges">
                          <span className={`tk-status-pill ${statusInfo.className}`}>
                            {statusInfo.label}
                          </span>
                          <span className="tk-code-tag">{ve.ma_ve}</span>
                        </div>
                      </div>
                    </div>

                    <div className="tk-ticket-right">
                      <button
                        type="button"
                        className="tk-btn-view-ticket"
                        disabled={ve.trang_thai_ve === 'da_huy' || ve.trang_thai_ve === 'het_han'}
                        onClick={() => setSelectedTicket(ve)}
                      >
                        {ve.trang_thai_ve === 'da_huy' || ve.trang_thai_ve === 'het_han'
                          ? 'Không khả dụng'
                          : 'Xem mã vé'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal chi tiết vé điện tử + mã QR để đưa nhân viên soát vé */}
      {selectedTicket && (
        <div className="tk-modal-backdrop" onClick={() => setSelectedTicket(null)}>
          <div className="tk-modal tk-modal-ticket" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="tk-modal-close"
              onClick={() => setSelectedTicket(null)}
            >
              ✕
            </button>

            <span className="tk-e-ticket-label">VÉ ĐIỆN TỬ AHCINEMA</span>
            <h2 className="tk-e-ticket-movie">{selectedTicket.tieu_de}</h2>

            <div className="tk-qr-wrap">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                  selectedTicket.ma_ve
                )}`}
                alt={`QR ${selectedTicket.ma_ve}`}
                className="tk-qr-img"
              />
            </div>

            <div className="tk-e-ticket-code">{selectedTicket.ma_ve}</div>

            <div className="tk-e-ticket-grid">
              <div>
                <span>Ngày chiếu</span>
                <strong>{formatDateVN(selectedTicket.ngay_chieu)}</strong>
              </div>
              <div>
                <span>Giờ chiếu</span>
                <strong>{(selectedTicket.gio_bat_dau || '').slice(0, 5)}</strong>
              </div>
              <div>
                <span>Phòng</span>
                <strong>{selectedTicket.ten_phong}</strong>
              </div>
              <div>
                <span>Ghế</span>
                <strong>
                  {selectedTicket.hang_ghe}
                  {selectedTicket.so_ghe}
                </strong>
              </div>
            </div>

            <p className="tk-e-ticket-note">
              Vui lòng xuất trình mã vé này cho nhân viên tại cửa phòng chiếu để check-in.
            </p>
          </div>
        </div>
      )}

      {/* Modal chỉnh sửa thông tin cá nhân */}
      {showEditModal && (
        <div className="tk-modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div className="tk-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="tk-modal-title">Cập nhật thông tin cá nhân</h2>

            {editError && <div className="tk-alert-error">{editError}</div>}
            {editSuccess && <div className="tk-alert-success">{editSuccess}</div>}

            <form onSubmit={handleSaveProfile}>
              <div className="tk-form-group">
                <label>Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={formData.ho_ten}
                  onChange={(e) => setFormData({ ...formData, ho_ten: e.target.value })}
                />
              </div>

              <div className="tk-form-group">
                <label>Số điện thoại</label>
                <input
                  type="tel"
                  value={formData.so_dien_thoai}
                  onChange={(e) => setFormData({ ...formData, so_dien_thoai: e.target.value })}
                  placeholder="VD: 0901234567"
                />
              </div>

              <div className="tk-form-divider">Đổi mật khẩu (bỏ trống nếu giữ nguyên)</div>

              <div className="tk-form-group">
                <label>Mật khẩu hiện tại</label>
                <input
                  type="password"
                  value={formData.mat_khau_cu}
                  onChange={(e) => setFormData({ ...formData, mat_khau_cu: e.target.value })}
                  placeholder="Nhập mật khẩu cũ"
                />
              </div>

              <div className="tk-form-group">
                <label>Mật khẩu mới</label>
                <input
                  type="password"
                  value={formData.mat_khau_moi}
                  onChange={(e) => setFormData({ ...formData, mat_khau_moi: e.target.value })}
                  placeholder="Ít nhất 6 ký tự"
                />
              </div>

              <div className="tk-modal-actions">
                <button
                  type="button"
                  className="tk-btn-cancel"
                  onClick={() => setShowEditModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="tk-btn-save" disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default TaiKhoan