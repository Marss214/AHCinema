import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './NhanVien.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const getTodayStr = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function BanVeTaiQuay() {
  const { token } = useAuth()
  const [searchParams] = useSearchParams()

  const [ngay, setNgay] = useState(searchParams.get('ngay') || getTodayStr())
  const [dsSuat, setDsSuat] = useState([])
  const [selectedSuatId, setSelectedSuatId] = useState(searchParams.get('suatChieuId') || '')

  const [suatDetail, setSuatDetail] = useState(null)
  const [dsGhe, setDsGhe] = useState([])
  const [selectedIds, setSelectedIds] = useState([])

  const [loadingSeats, setLoadingSeats] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [issuedTickets, setIssuedTickets] = useState(null)

  // Tải danh sách suất chiếu theo ngày
  useEffect(() => {
    const fetchSuat = async () => {
      try {
        const res = await fetch(`${API_URL}/nhan-vien/lich-chieu-hom-nay?ngay=${ngay}`, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        })
        const data = await res.json().catch(() => ({}))
        const list = data.data || []
        setDsSuat(list)
        if (list.length > 0 && !list.some((s) => String(s.id) === String(selectedSuatId))) {
          setSelectedSuatId(String(list[0].id))
        } else if (list.length === 0) {
          setSelectedSuatId('')
          setSuatDetail(null)
          setDsGhe([])
        }
      } catch {
        setErrorMsg('Không tải được danh sách suất chiếu.')
      }
    }
    if (token) fetchSuat()
  }, [ngay, token])

  // Tải sơ đồ ghế khi đổi suất chiếu
  const fetchSoDoGhe = useCallback(async () => {
    if (!selectedSuatId || !token) return
    setLoadingSeats(true)
    setErrorMsg('')
    setSelectedIds([])

    try {
      const res = await fetch(`${API_URL}/nhan-vien/so-do-ghe/${selectedSuatId}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không tải được sơ đồ ghế.')
        return
      }
      setSuatDetail(data.suat_chieu)
      setDsGhe(data.danh_sach_ghe || [])
    } catch {
      setErrorMsg('Lỗi kết nối khi tải sơ đồ ghế.')
    } finally {
      setLoadingSeats(false)
    }
  }, [selectedSuatId, token])

  useEffect(() => {
    fetchSoDoGhe()
  }, [fetchSoDoGhe])

  const seatsByRow = useMemo(() => {
    const map = {}
    dsGhe.forEach((g) => {
      if (!map[g.hang_ghe]) map[g.hang_ghe] = []
      map[g.hang_ghe].push(g)
    })
    return Object.entries(map)
  }, [dsGhe])

  const selectedSeats = useMemo(
    () => dsGhe.filter((g) => selectedIds.includes(g.id)),
    [dsGhe, selectedIds]
  )

  const tongTien = useMemo(
    () => selectedSeats.reduce((sum, g) => sum + Number(g.gia_ghe), 0),
    [selectedSeats]
  )

  const toggleSeat = (ghe) => {
    if (ghe.da_dat) return
    setSelectedIds((prev) => {
      if (prev.includes(ghe.id)) return prev.filter((id) => id !== ghe.id)
      if (prev.length >= 8) {
        setErrorMsg('Mỗi giao dịch chỉ xuất tối đa 8 ghế.')
        return prev
      }
      setErrorMsg('')
      return [...prev, ghe.id]
    })
  }

  const handleIssueTickets = async () => {
    if (!selectedSuatId || selectedIds.length === 0) return
    setSubmitting(true)
    setErrorMsg('')

    try {
      const res = await fetch(`${API_URL}/ve_ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          suat_chieu_id: Number(selectedSuatId),
          ghe_ids: selectedIds,
          che_do: 'thanh_toan_ngay',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(data.message || 'Không thể xuất vé tại quầy.')
        fetchSoDoGhe()
        return
      }

      setIssuedTickets({
        suat: suatDetail,
        tickets: data.data || [],
        tongTien: data.tong_thanh_toan,
      })
      fetchSoDoGhe()
    } catch {
      setErrorMsg('Lỗi kết nối khi xuất vé.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="nv-page">
      <div className="nv-header">
        <div>
          <h1 className="nv-title">Bán vé tại quầy (POS)</h1>
          <p className="nv-subtitle">Chọn suất chiếu, chọn ghế và xuất vé trực tiếp cho khách tại rạp</p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            type="date"
            className="nv-date-input"
            value={ngay}
            onChange={(e) => setNgay(e.target.value)}
          />
          <select
            className="nv-select"
            value={selectedSuatId}
            onChange={(e) => setSelectedSuatId(e.target.value)}
            disabled={dsSuat.length === 0}
          >
            {dsSuat.length === 0 ? (
              <option value="">Không có suất chiếu</option>
            ) : (
              dsSuat.map((s) => (
                <option key={s.id} value={s.id}>
                  {(s.gio_bat_dau || '').slice(0, 5)} • {s.tieu_de} ({s.ten_phong})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {errorMsg && <div className="nv-alert nv-alert-error" style={{ marginBottom: 16 }}>{errorMsg}</div>}

      {!selectedSuatId ? (
        <div className="nv-empty">Chưa có suất chiếu nào để bán vé trong ngày {ngay}.</div>
      ) : (
        <div className="nv-pos-layout">
          {/* Cột trái: Sơ đồ ghế */}
          <div className="nv-pos-left nv-card">
            <div className="nv-screen">MÀN HÌNH</div>

            {loadingSeats ? (
              <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>Đang tải sơ đồ ghế...</div>
            ) : (
              <div className="nv-seat-rows">
                {seatsByRow.map(([hang, gheTrongHang]) => (
                  <div key={hang} className="nv-seat-row">
                    <span className="nv-row-label">{hang}</span>
                    {gheTrongHang.map((ghe) => {
                      const isSelected = selectedIds.includes(ghe.id)
                      const cls = [
                        'nv-seat',
                        ghe.loai_ghe === 'vip' ? 'is-vip' : '',
                        isSelected ? 'is-selected' : '',
                        ghe.da_dat ? 'is-booked' : '',
                      ].join(' ')
                      return (
                        <button
                          key={ghe.id}
                          type="button"
                          className={cls}
                          disabled={ghe.da_dat}
                          onClick={() => toggleSeat(ghe)}
                          title={`${ghe.ma_ghe} (${ghe.loai_ghe === 'vip' ? 'VIP' : 'Thường'}) - ${Number(ghe.gia_ghe).toLocaleString('vi-VN')} đ`}
                        >
                          {ghe.da_dat ? '✕' : ghe.ma_ghe}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}

            <div className="nv-legend">
              <span><i className="nv-dot" /> Thường</span>
              <span><i className="nv-dot vip" /> VIP (+20k)</span>
              <span><i className="nv-dot selected" /> Đang chọn</span>
              <span><i className="nv-dot booked" /> Đã bán / Đang giữ</span>
            </div>
          </div>

          {/* Cột phải: Tóm tắt & Xuất vé */}
          <aside className="nv-pos-right">
            <h3 style={{ margin: '0 0 14px 0', fontSize: 17 }}>
              {suatDetail?.tieu_de || 'Thông tin suất chiếu'}
            </h3>

            <div className="nv-summary-row">
              <span>Phòng chiếu</span>
              <strong>{suatDetail?.ten_phong} ({suatDetail?.loai_phong})</strong>
            </div>
            <div className="nv-summary-row">
              <span>Suất chiếu</span>
              <strong>
                {(suatDetail?.gio_bat_dau || '').slice(0, 5)} – {(suatDetail?.gio_ket_thuc || '').slice(0, 5)}
              </strong>
            </div>
            <div className="nv-summary-row">
              <span>Ghế đang chọn ({selectedSeats.length})</span>
              <strong style={{ color: '#fb7185' }}>
                {selectedSeats.length > 0 ? selectedSeats.map((g) => g.ma_ghe).join(', ') : 'Chưa chọn'}
              </strong>
            </div>

            <div className="nv-total">
              <span>Thu khách</span>
              <strong>{tongTien.toLocaleString('vi-VN')} đ</strong>
            </div>

            <button
              type="button"
              className="nv-btn-primary"
              style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
              disabled={submitting || selectedIds.length === 0}
              onClick={handleIssueTickets}
            >
              {submitting ? 'Đang xuất vé...' : 'Thu tiền & Xuất vé ngay'}
            </button>
          </aside>
        </div>
      )}

      {/* Khối hiển thị vé vừa xuất kèm QR */}
      {issuedTickets && (
        <div className="nv-card" style={{ marginTop: 20, borderColor: '#10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, color: '#34d399' }}>
              ✓ Xuất thành công {issuedTickets.tickets.length} vé ({Number(issuedTickets.tongTien).toLocaleString('vi-VN')} đ)
            </h3>
            <button type="button" className="nv-btn-outline" onClick={() => setIssuedTickets(null)}>
              Đóng
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
            {issuedTickets.tickets.map((ve) => (
              <div
                key={ve.id}
                style={{
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: 12,
                  padding: 14,
                  textAlign: 'center',
                }}
              >
                <div style={{ background: '#fff', display: 'inline-block', padding: 8, borderRadius: 8, marginBottom: 10 }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(ve.ma_ve)}`}
                    alt={ve.ma_ve}
                    width={130}
                    height={130}
                  />
                </div>
                <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#38bdf8', marginBottom: 4 }}>
                  {ve.ma_ve}
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                  Ghế <strong>{ve.ma_ghe}</strong> • {Number(ve.tong_tien).toLocaleString('vi-VN')} đ
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default BanVeTaiQuay