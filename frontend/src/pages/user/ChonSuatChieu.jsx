import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import './ChonSuatChieu.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const formatTabDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dateObj = new Date(y, m - 1, d)
  return {
    thu: WEEKDAYS[dateObj.getDay()],
    ngay: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
  }
}

const getNowDateTimeStr = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}:00`
}

function ChonSuatChieu() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [phim, setPhim] = useState(null)
  const [dsSuat, setDsSuat] = useState([])
  const [selectedDate, setSelectedDate] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const [resPhim, resSuat] = await Promise.all([
          fetch(`${API_URL}/phim/${id}`),
          fetch(`${API_URL}/suat_chieu?phim_id=${id}`),
        ])

        if (resPhim.ok) {
          setPhim(await resPhim.json())
        }

        if (resSuat.ok) {
          const raw = await resSuat.json()
          const list = Array.isArray(raw) ? raw : raw.data || []
          const nowStr = getNowDateTimeStr()

          // Chỉ giữ suất của đúng phim này và chưa bắt đầu chiếu
          const validList = list
            .filter((s) => Number(s.phim_id) === Number(id))
            .filter((s) => `${s.ngay_chieu} ${s.gio_bat_dau}` > nowStr)
            .sort((a, b) =>
              `${a.ngay_chieu} ${a.gio_bat_dau}`.localeCompare(`${b.ngay_chieu} ${b.gio_bat_dau}`)
            )

          setDsSuat(validList)
          if (validList.length > 0) {
            setSelectedDate(validList[0].ngay_chieu)
          }
        }
      } catch (err) {
        console.error('Lỗi tải suất chiếu:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [id])

  // Danh sách các ngày có suất chiếu (tối đa 7 ngày gần nhất)
  const availableDates = useMemo(() => {
    const unique = [...new Set(dsSuat.map((s) => s.ngay_chieu))]
    return unique.slice(0, 7)
  }, [dsSuat])

  // Gom các suất chiếu trong ngày đang chọn theo Phòng chiếu
  const groupedByRoom = useMemo(() => {
    const map = {}
    dsSuat
      .filter((s) => s.ngay_chieu === selectedDate)
      .forEach((suat) => {
        const roomKey = suat.phong_chieu_id
        if (!map[roomKey]) {
          map[roomKey] = {
            ten_phong: suat.phong_chieu?.ten_phong || `Phòng #${roomKey}`,
            loai_phong: suat.phong_chieu?.loai_phong || '2D',
            suats: [],
          }
        }
        map[roomKey].suats.push(suat)
      })
    return Object.values(map)
  }, [dsSuat, selectedDate])

  if (loading) {
    return <div className="csc-state">Đang tải lịch chiếu...</div>
  }

  return (
    <div className="csc-container">
      <div className="csc-breadcrumb">
        <Link to={`/phim/${id}`}>← Quay lại chi tiết phim</Link>
      </div>

      <div className="csc-layout">
        {/* Cột trái: Poster phim */}
        <aside className="csc-left">
          <div className="csc-poster-card">
            <img
              src={phim?.anh_poster || '/images/godzilla.jpg'}
              alt={phim?.tieu_de || 'Phim'}
              className="csc-poster"
            />
          </div>
          {phim && (
            <div className="csc-movie-brief">
              <h2>{phim.tieu_de}</h2>
              <p>{phim.the_loai} • {phim.thoi_luong} phút</p>
            </div>
          )}
        </aside>

        {/* Cột phải: Tab ngày + Khung suất chiếu theo phòng */}
        <section className="csc-right">
          <h1 className="csc-heading">Chọn suất chiếu</h1>

          {availableDates.length === 0 ? (
            <div className="csc-empty-box">
              Hiện chưa có lịch chiếu sắp tới cho bộ phim này. Vui lòng quay lại sau!
            </div>
          ) : (
            <>
              <div className="csc-date-tabs">
                {availableDates.map((dateStr) => {
                  const { thu, ngay } = formatTabDate(dateStr)
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      className={`csc-date-pill ${selectedDate === dateStr ? 'active' : ''}`}
                      onClick={() => setSelectedDate(dateStr)}
                    >
                      <span className="csc-date-day">{thu}</span>
                      <span className="csc-date-num">{ngay}</span>
                    </button>
                  )
                })}
              </div>

              <div className="csc-room-list">
                {groupedByRoom.map((room, idx) => (
                  <div key={idx} className="csc-room-card">
                    <div className="csc-room-header">
                      <span className="csc-room-name">{room.ten_phong}</span>
                      <span className="csc-room-type">{room.loai_phong}</span>
                    </div>

                    <div className="csc-time-grid">
                      {room.suats.map((suat) => (
                        <button
                          key={suat.id}
                          type="button"
                          className="csc-time-btn"
                          onClick={() => navigate(`/dat-ve/${suat.id}`)}
                        >
                          <span className="csc-time-start">
                            {(suat.gio_bat_dau || '').slice(0, 5)}
                          </span>
                          <span className="csc-time-price">
                            {Number(suat.gia_ve || 0).toLocaleString('vi-VN')}đ
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export default ChonSuatChieu