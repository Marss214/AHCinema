import { useState, useEffect, useMemo } from 'react'
import './QuanLySuatChieu.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'
const THOI_GIAN_DON_PHONG = 15

const getTodayString = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const formatDateVN = (dateStr) => {
  if (!dateStr) return '—'
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

const formatVND = (amount) => {
  return Number(amount || 0).toLocaleString('vi-VN') + ' đ'
}

// Tính giờ kết thúc dự kiến (thời lượng phim + 15p dọn phòng) để Admin dễ căn lịch
const tinhGioKetThucDuKien = (gioBatDau, thoiLuongPhim) => {
  if (!gioBatDau || !thoiLuongPhim) return null
  const [h, m] = gioBatDau.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null

  const tongPhut = h * 60 + m + Number(thoiLuongPhim) + THOI_GIAN_DON_PHONG
  const quaNgay = tongPhut >= 24 * 60
  const gio = Math.floor((tongPhut % (24 * 60)) / 60)
  const phut = tongPhut % 60
  const text = `${String(gio).padStart(2, '0')}:${String(phut).padStart(2, '0')}`

  return { text, quaNgay }
}

// Xác định trạng thái suất chiếu theo thời gian hiện tại
const getTrangThaiSuat = (suat) => {
  const now = new Date()
  const start = new Date(`${suat.ngay_chieu}T${suat.gio_bat_dau}`)
  const end = new Date(`${suat.ngay_chieu}T${suat.gio_ket_thuc}`)

  if (now < start) return { key: 'sap_chieu', label: 'Sắp chiếu' }
  if (now >= start && now <= end) return { key: 'dang_chieu', label: 'Đang chiếu' }
  return { key: 'da_chieu', label: 'Đã chiếu' }
}

function QuanLySuatChieu() {
  const [dsSuat, setDsSuat] = useState([])
  const [dsPhim, setDsPhim] = useState([])
  const [dsPhong, setDsPhong] = useState([])
  const [loading, setLoading] = useState(true)

  // Bộ lọc
  const [filterDate, setFilterDate] = useState('')
  const [filterPhong, setFilterPhong] = useState('')
  const [filterPhim, setFilterPhim] = useState('')

  // Modal thêm / sửa
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const today = getTodayString()

  const INITIAL_FORM = {
    phim_id: '',
    phong_chieu_id: '',
    ngay_chieu: today,
    gio_bat_dau: '19:00',
    gia_ve: 75000,
  }

  const [formData, setFormData] = useState(INITIAL_FORM)

  const fetchAllData = async () => {
    setLoading(true)
    try {
      const [resSuat, resPhim, resPhong] = await Promise.all([
        fetch(`${API_URL}/suat_chieu`),
        fetch(`${API_URL}/phim`),
        fetch(`${API_URL}/phong_chieu`),
      ])

      const [dataSuat, dataPhim, dataPhong] = await Promise.all([
        resSuat.json(),
        resPhim.json(),
        resPhong.json(),
      ])

      setDsSuat(Array.isArray(dataSuat) ? dataSuat : dataSuat.data || [])
      setDsPhim(Array.isArray(dataPhim) ? dataPhim : dataPhim.data || [])
      setDsPhong(Array.isArray(dataPhong) ? dataPhong : dataPhong.data || [])
    } catch (err) {
      console.error('Lỗi tải dữ liệu suất chiếu:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAllData()
  }, [])

  // Chỉ cho chọn phim chưa ngừng chiếu trong form thêm mới
  const phimKhaDung = useMemo(
    () => dsPhim.filter((p) => p.trang_thai !== 'ngung_chieu'),
    [dsPhim]
  )

  const selectedPhimInForm = useMemo(
    () => dsPhim.find((p) => String(p.id) === String(formData.phim_id)),
    [dsPhim, formData.phim_id]
  )

  const gioKetThucPreview = useMemo(
    () => tinhGioKetThucDuKien(formData.gio_bat_dau, selectedPhimInForm?.thoi_luong),
    [formData.gio_bat_dau, selectedPhimInForm]
  )

  const openAddModal = () => {
    setEditingId(null)
    setFormData({
      phim_id: phimKhaDung[0]?.id ? String(phimKhaDung[0].id) : '',
      phong_chieu_id: dsPhong[0]?.id ? String(dsPhong[0].id) : '',
      ngay_chieu: filterDate || today,
      gio_bat_dau: '19:00',
      gia_ve: 75000,
    })
    setErrorMsg('')
    setShowModal(true)
  }

  const openEditModal = (suat) => {
    setEditingId(suat.id)
    setFormData({
      phim_id: String(suat.phim_id),
      phong_chieu_id: String(suat.phong_chieu_id),
      ngay_chieu: suat.ngay_chieu,
      gio_bat_dau: (suat.gio_bat_dau || '').slice(0, 5),
      gia_ve: suat.gia_ve,
    })
    setErrorMsg('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)

    const method = editingId ? 'PUT' : 'POST'
    const url = editingId ? `${API_URL}/suat_chieu/${editingId}` : `${API_URL}/suat_chieu`

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          phim_id: Number(formData.phim_id),
          phong_chieu_id: Number(formData.phong_chieu_id),
          ngay_chieu: formData.ngay_chieu,
          gio_bat_dau: formData.gio_bat_dau,
          gia_ve: Number(formData.gia_ve),
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const firstError = data.errors
          ? Object.values(data.errors)[0][0]
          : data.message || 'Không thể lưu suất chiếu.'
        setErrorMsg(firstError)
        return
      }

      setShowModal(false)
      fetchAllData()
    } catch (err) {
      setErrorMsg('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (suat) => {
    const tenPhim = suat.phim?.tieu_de || `Suất #${suat.id}`
    const khungGio = `${suat.gio_bat_dau?.slice(0, 5)} ngày ${formatDateVN(suat.ngay_chieu)}`
    if (!window.confirm(`Xóa suất chiếu "${tenPhim}" lúc ${khungGio}?`)) return

    try {
      const res = await fetch(`${API_URL}/suat_chieu/${suat.id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        alert(data.message || 'Không thể xóa suất chiếu này.')
        return
      }
      setDsSuat((prev) => prev.filter((item) => item.id !== suat.id))
    } catch (err) {
      alert('Lỗi kết nối khi xóa suất chiếu!')
    }
  }

  const filteredSuat = useMemo(() => {
    return dsSuat.filter((s) => {
      const matchDate = filterDate ? s.ngay_chieu === filterDate : true
      const matchPhong = filterPhong ? String(s.phong_chieu_id) === String(filterPhong) : true
      const matchPhim = filterPhim ? String(s.phim_id) === String(filterPhim) : true
      return matchDate && matchPhong && matchPhim
    })
  }, [dsSuat, filterDate, filterPhong, filterPhim])

  return (
    <div className="qlsc-container">
      <div className="qlsc-header">
        <div>
          <h1 className="qlsc-title">Quản lý suất chiếu</h1>
          <p className="qlsc-subtitle">
            Xếp lịch chiếu theo phòng, tự động tính giờ kết thúc (+15 phút dọn phòng) và chống trùng lịch
          </p>
        </div>
        <button className="qlsc-btn-add" onClick={openAddModal}>
          + Tạo suất chiếu
        </button>
      </div>

      <div className="qlsc-toolbar">
        <div className="qlsc-date-group">
          <input
            type="date"
            className="qlsc-filter"
            value={filterDate}
            onClick={(e) => e.target.showPicker?.()}
            onChange={(e) => setFilterDate(e.target.value)}
          />
          {filterDate ? (
            <button type="button" className="qlsc-btn-clear" onClick={() => setFilterDate('')}>
              Tất cả ngày
            </button>
          ) : (
            <button type="button" className="qlsc-btn-clear" onClick={() => setFilterDate(today)}>
              Hôm nay
            </button>
          )}
        </div>

        <select
          className="qlsc-filter"
          value={filterPhong}
          onChange={(e) => setFilterPhong(e.target.value)}
        >
          <option value="">Tất cả phòng chiếu</option>
          {dsPhong.map((phong) => (
            <option key={phong.id} value={phong.id}>
              {phong.ten_phong} ({phong.loai_phong})
            </option>
          ))}
        </select>

        <select
          className="qlsc-filter"
          value={filterPhim}
          onChange={(e) => setFilterPhim(e.target.value)}
        >
          <option value="">Tất cả phim</option>
          {dsPhim.map((phim) => (
            <option key={phim.id} value={phim.id}>
              {phim.tieu_de}
            </option>
          ))}
        </select>
      </div>

      <div className="qlsc-table-wrap">
        <table className="qlsc-table">
          <thead>
            <tr>
              <th>Phim</th>
              <th>Phòng chiếu</th>
              <th>Ngày chiếu</th>
              <th>Khung giờ</th>
              <th>Giá vé cơ bản</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="qlsc-empty">
                  Đang tải danh sách suất chiếu...
                </td>
              </tr>
            ) : filteredSuat.length === 0 ? (
              <tr>
                <td colSpan="7" className="qlsc-empty">
                  Chưa có suất chiếu nào phù hợp.
                </td>
              </tr>
            ) : (
              filteredSuat.map((suat) => {
                const trangThai = getTrangThaiSuat(suat)
                return (
                  <tr key={suat.id}>
                    <td>
                      <div className="qlsc-movie-cell">
                        <img
                          src={suat.phim?.anh_poster || '/images/godzilla.jpg'}
                          alt={suat.phim?.tieu_de || 'Phim'}
                          className="qlsc-poster-thumb"
                        />
                        <div>
                          <div className="qlsc-movie-name">
                            {suat.phim?.tieu_de || `Phim #${suat.phim_id}`}
                          </div>
                          <div className="qlsc-movie-meta">
                            {suat.phim?.thoi_luong ? `${suat.phim.thoi_luong} phút` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="qlsc-room-cell">
                        <span>{suat.phong_chieu?.ten_phong || `Phòng #${suat.phong_chieu_id}`}</span>
                        {suat.phong_chieu?.loai_phong && (
                          <span className="qlsc-room-badge">{suat.phong_chieu.loai_phong}</span>
                        )}
                      </div>
                    </td>
                    <td>{formatDateVN(suat.ngay_chieu)}</td>
                    <td>
                      <span className="qlsc-time-pill">
                        {(suat.gio_bat_dau || '').slice(0, 5)} – {(suat.gio_ket_thuc || '').slice(0, 5)}
                      </span>
                    </td>
                    <td className="qlsc-price">{formatVND(suat.gia_ve)}</td>
                    <td>
                      <span className={`qlsc-status ${trangThai.key}`}>{trangThai.label}</span>
                    </td>
                    <td>
                      <div className="qlsc-actions">
                        <button className="qlsc-btn-edit" onClick={() => openEditModal(suat)}>
                          Sửa
                        </button>
                        <button className="qlsc-btn-delete" onClick={() => handleDelete(suat)}>
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="qlsc-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="qlsc-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="qlsc-modal-title">
              {editingId ? 'Chỉnh sửa suất chiếu' : 'Tạo suất chiếu mới'}
            </h2>

            {errorMsg && <div className="qlsc-error">{errorMsg}</div>}

            <form onSubmit={handleSubmit}>
              <div className="qlsc-form-group">
                <label>Chọn phim *</label>
                <select
                  required
                  value={formData.phim_id}
                  onChange={(e) => setFormData({ ...formData, phim_id: e.target.value })}
                >
                  <option value="">-- Chọn phim --</option>
                  {(editingId ? dsPhim : phimKhaDung).map((phim) => (
                    <option key={phim.id} value={phim.id}>
                      {phim.tieu_de} ({phim.thoi_luong} phút)
                    </option>
                  ))}
                </select>
              </div>

              <div className="qlsc-form-group">
                <label>Chọn phòng chiếu *</label>
                <select
                  required
                  value={formData.phong_chieu_id}
                  onChange={(e) => setFormData({ ...formData, phong_chieu_id: e.target.value })}
                >
                  <option value="">-- Chọn phòng chiếu --</option>
                  {dsPhong.map((phong) => (
                    <option key={phong.id} value={phong.id}>
                      {phong.ten_phong} ({phong.loai_phong} • {phong.suc_chua} ghế)
                    </option>
                  ))}
                </select>
              </div>

              <div className="qlsc-form-grid">
                <div className="qlsc-form-group">
                  <label>Ngày chiếu *</label>
                  <input
                    type="date"
                    required
                    min={today}
                    value={formData.ngay_chieu}
                    onClick={(e) => e.target.showPicker?.()}
                    onChange={(e) => setFormData({ ...formData, ngay_chieu: e.target.value })}
                  />
                </div>

                <div className="qlsc-form-group">
                  <label>Giờ bắt đầu *</label>
                  <input
                    type="time"
                    required
                    value={formData.gio_bat_dau}
                    onClick={(e) => e.target.showPicker?.()}
                    onChange={(e) => setFormData({ ...formData, gio_bat_dau: e.target.value })}
                  />
                </div>
              </div>

              {gioKetThucPreview && (
                <div className={`qlsc-time-preview ${gioKetThucPreview.quaNgay ? 'warning' : ''}`}>
                  {gioKetThucPreview.quaNgay ? (
                    <>
                      ⚠️ Kết thúc dự kiến lúc <strong>{gioKetThucPreview.text}</strong> (lấn qua
                      00:00 hôm sau) — vui lòng chọn giờ bắt đầu sớm hơn.
                    </>
                  ) : (
                    <>
                      Dự kiến kết thúc lúc <strong>{gioKetThucPreview.text}</strong> (gồm{' '}
                      {selectedPhimInForm?.thoi_luong} phút phim + {THOI_GIAN_DON_PHONG} phút dọn
                      phòng)
                    </>
                  )}
                </div>
              )}

              <div className="qlsc-form-group">
                <label>Giá vé cơ bản (VNĐ) *</label>
                <input
                  type="number"
                  required
                  min="10000"
                  max="1000000"
                  step="5000"
                  value={formData.gia_ve}
                  onChange={(e) => setFormData({ ...formData, gia_ve: e.target.value })}
                  placeholder="Ví dụ: 75000"
                />
              </div>

              <div className="qlsc-modal-footer">
                <button
                  type="button"
                  className="qlsc-btn-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="qlsc-btn-save" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Tạo suất chiếu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default QuanLySuatChieu