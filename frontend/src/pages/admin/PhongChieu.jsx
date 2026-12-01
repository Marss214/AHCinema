import { useState, useEffect } from 'react'
import './PhongChieu.css'

function PhongChieu() {
  const [danhSach, setDanhSach] = useState([])
  const [selectedPhong, setSelectedPhong] = useState(null)
  const [dsGhe, setDsGhe] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingSeats, setLoadingSeats] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({ ten_phong: '', suc_chua: '', loai_phong: '2D' })
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')

  const apiUrl = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

  const fetchPhongChieu = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/phong_chieu`)
      const data = await res.json()
      const list = Array.isArray(data) ? data : data.data || []
      setDanhSach(list)

      if (list.length > 0) {
        setSelectedPhong((prev) => {
          const found = prev ? list.find((p) => p.id === prev.id) : null
          return found || list[0]
        })
      } else {
        setSelectedPhong(null)
        setDsGhe([])
      }
    } catch (err) {
      console.error('Lỗi lấy dữ liệu:', err)
    } finally {
      setLoading(false)
    }
  }

  // Lấy sơ đồ ghế thật từ bảng ghe_ngoi mỗi khi chọn phòng
  const fetchGheCuaPhong = async (phongId) => {
    if (!phongId) return
    setLoadingSeats(true)
    try {
      const res = await fetch(`${apiUrl}/phong_chieu/${phongId}`)
      const data = await res.json()
      const phongChiTiet = data.data || data
      setDsGhe(phongChiTiet.ghe_ngoi || [])
    } catch (err) {
      console.error('Lỗi tải sơ đồ ghế:', err)
      setDsGhe([])
    } finally {
      setLoadingSeats(false)
    }
  }

  useEffect(() => {
    fetchPhongChieu()
  }, [])

  useEffect(() => {
    if (selectedPhong?.id) {
      fetchGheCuaPhong(selectedPhong.id)
    }
  }, [selectedPhong?.id])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }

  const validateForm = () => {
    if (!formData.ten_phong.trim()) return 'Tên phòng không được để trống'
    if (!formData.suc_chua || formData.suc_chua <= 0) return 'Sức chứa phải là số lớn hơn 0'
    if (!formData.loai_phong) return 'Vui lòng chọn loại phòng'
    return null
  }

  const resetForm = () => {
    setFormData({ ten_phong: '', suc_chua: '', loai_phong: '2D' })
    setEditId(null)
    setError('')
  }

  const handleOpenAdd = () => {
    resetForm()
    setShowForm(true)
  }

  const handleOpenEdit = (e, phong) => {
    e.stopPropagation()
    setEditId(phong.id)
    setFormData({
      ten_phong: phong.ten_phong,
      suc_chua: phong.suc_chua,
      loai_phong: phong.loai_phong,
    })
    setError('')
    setShowForm(true)
  }

  const handleCancel = () => {
    setShowForm(false)
    resetForm()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }
    setError('')

    const method = editId ? 'PUT' : 'POST'
    const url = editId ? `${apiUrl}/phong_chieu/${editId}` : `${apiUrl}/phong_chieu`

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ten_phong: formData.ten_phong,
          suc_chua: parseInt(formData.suc_chua),
          loai_phong: formData.loai_phong,
        }),
      })

      const responseData = await res.json()

      if (!res.ok) {
        if (res.status === 422 && responseData.errors) {
          const thongBaoLoi = Object.values(responseData.errors)[0][0]
          throw new Error(thongBaoLoi)
        }
        throw new Error(responseData.message || 'Thao tác thất bại. Vui lòng kiểm tra lại.')
      }

      const savedId = editId || responseData.data?.id
      await fetchPhongChieu()
      if (savedId) {
        await fetchGheCuaPhong(savedId)
      }
      setShowForm(false)
      resetForm()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    if (!window.confirm('Bạn có chắc chắn muốn xóa phòng chiếu này?')) return

    try {
      const res = await fetch(`${apiUrl}/phong_chieu/${id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Lỗi hệ thống khi xóa')
      fetchPhongChieu()
    } catch (err) {
      alert(err.message)
    }
  }

  // Bấm vào 1 ghế để đổi Thường <-> VIP
  const handleToggleSeat = async (ghe) => {
    const newType = ghe.loai_ghe === 'vip' ? 'thuong' : 'vip'

    // Cập nhật giao diện trước cho mượt
    setDsGhe((prev) =>
      prev.map((item) => (item.id === ghe.id ? { ...item, loai_ghe: newType } : item))
    )

    try {
      const res = await fetch(`${apiUrl}/ghe_ngoi/${ghe.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ loai_ghe: newType }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Không thể cập nhật loại ghế')
    } catch (err) {
      alert(err.message)
      fetchGheCuaPhong(selectedPhong.id)
    }
  }

  // Bấm vào chữ cái đầu hàng (A, B, C...) để đổi nhanh cả hàng
  const handleToggleRow = async (hangGhe, seatsInRow) => {
    const allVip = seatsInRow.every((s) => s.loai_ghe === 'vip')
    const newType = allVip ? 'thuong' : 'vip'

    setDsGhe((prev) =>
      prev.map((item) => (item.hang_ghe === hangGhe ? { ...item, loai_ghe: newType } : item))
    )

    try {
      const res = await fetch(`${apiUrl}/phong_chieu/${selectedPhong.id}/hang_ghe`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ hang_ghe: hangGhe, loai_ghe: newType }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Không thể cập nhật hàng ghế')
    } catch (err) {
      alert(err.message)
      fetchGheCuaPhong(selectedPhong.id)
    }
  }

  // Gom danh sách ghế thật theo từng hàng A, B, C...
  const seatsByRow = dsGhe.reduce((acc, ghe) => {
    if (!acc[ghe.hang_ghe]) acc[ghe.hang_ghe] = []
    acc[ghe.hang_ghe].push(ghe)
    return acc
  }, {})

  return (
    <div className="pc-container">
      <div className="pc-header">
        <div>
          <h2 className="pc-title">Thiết lập phòng & ghế</h2>
          <p className="pc-subtitle">
            Chọn phòng để xem sơ đồ thật • Bấm vào ghế hoặc chữ cái đầu hàng để đổi Thường / VIP
          </p>
        </div>
        <button onClick={handleOpenAdd} className="pc-btn-primary">
          + Thêm phòng chiếu
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8' }}>Đang tải dữ liệu...</p>
      ) : danhSach.length === 0 ? (
        <div className="pc-empty-box">Chưa có phòng chiếu nào. Hãy bấm "+ Thêm phòng chiếu".</div>
      ) : (
        <div className="pc-card-grid">
          {danhSach.map((phong) => {
            const isSelected = selectedPhong?.id === phong.id
            return (
              <div
                key={phong.id}
                onClick={() => setSelectedPhong(phong)}
                className={`pc-room-card ${isSelected ? 'selected' : ''}`}
              >
                <div className="pc-card-top">
                  <div>
                    <h3 className="pc-room-name">{phong.ten_phong}</h3>
                    <span className="pc-room-meta">
                      #{phong.id} • {phong.suc_chua} ghế
                      {typeof phong.ghe_ngoi_count === 'number'
                        ? ` (DB: ${phong.ghe_ngoi_count})`
                        : ''}
                    </span>
                  </div>
                  <span className="pc-type-badge">{phong.loai_phong}</span>
                </div>

                <div className="pc-card-actions">
                  <button onClick={(e) => handleOpenEdit(e, phong)} className="pc-btn-action">
                    Sửa
                  </button>
                  <button
                    onClick={(e) => handleDelete(e, phong.id)}
                    className="pc-btn-action delete"
                  >
                    Xóa
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {selectedPhong && (
        <div className="pc-seat-preview">
          <div className="pc-preview-header">
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', color: '#f8fafc' }}>
                Sơ đồ ghế: {selectedPhong.ten_phong} ({selectedPhong.loai_phong})
              </h3>
              <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                Tổng sức chứa: {selectedPhong.suc_chua} ghế • Đã đồng bộ: {dsGhe.length} ghế
              </span>
            </div>

            <div className="pc-legend">
              <div className="pc-legend-item">
                <span className="pc-legend-dot regular"></span>
                Ghế thường
              </div>
              <div className="pc-legend-item">
                <span className="pc-legend-dot vip"></span>
                Ghế VIP
              </div>
            </div>
          </div>

          <div className="pc-screen">MÀN HÌNH CHIẾU</div>

          {loadingSeats ? (
            <p style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
              Đang tải sơ đồ ghế...
            </p>
          ) : dsGhe.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#f59e0b', padding: '24px 0' }}>
              Phòng này chưa có ghế trong Database. Hãy bấm nút "Sửa" → "Lưu cập nhật" để tự động
              sinh ghế.
            </p>
          ) : (
            <div className="pc-seat-rows">
              {Object.entries(seatsByRow).map(([hangGhe, seatsInRow]) => (
                <div key={hangGhe} className="pc-seat-row">
                  <button
                    type="button"
                    onClick={() => handleToggleRow(hangGhe, seatsInRow)}
                    className="pc-row-label"
                    title={`Bấm để đổi nhanh cả hàng ${hangGhe} giữa Thường và VIP`}
                  >
                    {hangGhe}
                  </button>

                  <div className="pc-row-seats">
                    {seatsInRow.map((seat) => {
                      const isVip = seat.loai_ghe === 'vip'
                      return (
                        <button
                          type="button"
                          key={seat.id}
                          onClick={() => handleToggleSeat(seat)}
                          title={`Ghế ${seat.hang_ghe}${seat.so_ghe} (${isVip ? 'VIP' : 'Thường'}) - Bấm để đổi`}
                          className={`pc-seat ${isVip ? 'vip' : ''}`}
                        >
                          {seat.hang_ghe}
                          {seat.so_ghe}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <div className="pc-modal-overlay">
          <div className="pc-modal-card">
            <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', color: '#f8fafc' }}>
              {editId ? 'Cập nhật phòng chiếu' : 'Thêm phòng chiếu mới'}
            </h3>

            {error && <div className="pc-error-box">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="pc-form-group">
                <label className="pc-label">Tên phòng</label>
                <input
                  type="text"
                  name="ten_phong"
                  value={formData.ten_phong}
                  onChange={handleInputChange}
                  placeholder="VD: Phòng 01, Phòng IMAX..."
                  className="pc-input"
                />
              </div>

              <div className="pc-form-group">
                <label className="pc-label">Sức chứa (số ghế)</label>
                <input
                  type="number"
                  name="suc_chua"
                  value={formData.suc_chua}
                  onChange={handleInputChange}
                  placeholder="3D: 30-100 | 2D: 40-150 | IMAX: 80-150"
                  className="pc-input"
                />
              </div>

              <div className="pc-form-group">
                <label className="pc-label">Loại phòng</label>
                <select
                  name="loai_phong"
                  value={formData.loai_phong}
                  onChange={handleInputChange}
                  className="pc-input"
                >
                  <option value="2D">2D</option>
                  <option value="3D">3D</option>
                  <option value="IMAX">IMAX</option>
                </select>
              </div>

              <div className="pc-modal-actions">
                <button type="submit" className="pc-btn-primary" style={{ flex: 1 }}>
                  {editId ? 'Lưu cập nhật' : 'Thêm mới'}
                </button>
                <button type="button" onClick={handleCancel} className="pc-btn-secondary">
                  Hủy bỏ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default PhongChieu