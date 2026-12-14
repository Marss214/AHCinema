import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import DanhGiaPhim from '../../components/DanhGiaPhim'
import './ChiTietPhim.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

// Bắt được mọi dạng link YouTube: watch?v=, youtu.be/, shorts/, embed/, live/
const getYoutubeEmbedUrl = (url, autoplay = false) => {
  if (!url) return null
  try {
    const parsed = new URL(url.trim())
    let videoId = ''

    if (parsed.hostname.includes('youtu.be')) {
      videoId = parsed.pathname.slice(1).split('/')[0]
    } else if (parsed.pathname.includes('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1].split('/')[0]
    } else if (parsed.pathname.includes('/shorts/')) {
      videoId = parsed.pathname.split('/shorts/')[1].split('/')[0]
    } else if (parsed.pathname.includes('/live/')) {
      videoId = parsed.pathname.split('/live/')[1].split('/')[0]
    } else {
      videoId = parsed.searchParams.get('v') || ''
    }

    if (!videoId) return null
    return `https://www.youtube.com/embed/${videoId}?rel=0${autoplay ? '&autoplay=1' : ''}`
  } catch {
    return null
  }
}

const formatDateVN = (dateStr) => {
  if (!dateStr) return 'Đang cập nhật'
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

const TRANG_THAI_LABEL = {
  dang_chieu: 'Đang chiếu',
  sap_chieu: 'Sắp chiếu',
  ngung_chieu: 'Ngừng chiếu',
}

function ChiTietPhim() {
  const { id } = useParams()
  const navigate = useNavigate()
  const trailerRef = useRef(null)

  const [phim, setPhim] = useState(null)
  const [loading, setLoading] = useState(true)
  const [autoPlayTrailer, setAutoPlayTrailer] = useState(false)

  useEffect(() => {
    const fetchPhim = async () => {
      setLoading(true)
      setAutoPlayTrailer(false)
      try {
        const res = await fetch(`${API_URL}/phim/${id}`)
        if (res.ok) {
          const data = await res.json()
          setPhim(data)
        } else {
          setPhim(null)
        }
      } catch (err) {
        console.error('Lỗi tải chi tiết phim:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchPhim()
  }, [id])

  if (loading) {
    return <div className="ctp-state">Đang tải thông tin phim...</div>
  }

  if (!phim) {
    return (
      <div className="ctp-state">
        <p>Không tìm thấy thông tin phim này.</p>
        <Link to="/phim" className="ctp-btn-secondary">← Quay lại danh sách phim</Link>
      </div>
    )
  }

  const posterUrl = phim.anh_poster || '/images/godzilla.jpg'
  const embedTrailer = getYoutubeEmbedUrl(phim.link_trailer, autoPlayTrailer)

  const handleScrollToTrailer = () => {
    if (!embedTrailer) {
      alert('Phim này chưa có link trailer YouTube hợp lệ.')
      return
    }
    setAutoPlayTrailer(true)
    trailerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="ctp-container">
      {/* Banner nền lớn */}
      <div className="ctp-banner">
        <img src={posterUrl} alt={phim.tieu_de} className="ctp-banner-img" />
        <div className="ctp-banner-overlay" />
      </div>

      {/* Poster đè banner + Thông tin chính */}
      <div className="ctp-hero-content">
        <div className="ctp-poster-wrap">
          <img src={posterUrl} alt={phim.tieu_de} className="ctp-poster" />
        </div>

        <div className="ctp-info">
          <div className="ctp-badges">
            <span className={`ctp-status-badge status-${phim.trang_thai}`}>
              {TRANG_THAI_LABEL[phim.trang_thai] || phim.trang_thai}
            </span>
            {phim.the_loai && <span className="ctp-meta-pill">{phim.the_loai}</span>}
          </div>

          <h1 className="ctp-title">{phim.tieu_de}</h1>

          <div className="ctp-meta-row">
            <span>⏱ {phim.thoi_luong} phút</span>
            <span>•</span>
            <span> Khởi chiếu: {formatDateVN(phim.ngay_cong_chieu)}</span>
          </div>

          <div className="ctp-actions">
            <button type="button" className="ctp-btn-secondary" onClick={handleScrollToTrailer}>
              ▶ Xem Trailer
            </button>

            {phim.trang_thai !== 'ngung_chieu' ? (
              <button
                type="button"
                className="ctp-btn-primary"
                onClick={() => navigate(`/phim/${phim.id}/suat-chieu`)}
              >
                Đặt vé ngay
              </button>
            ) : (
              <button type="button" className="ctp-btn-disabled" disabled>
                Phim đã ngừng chiếu
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Nội dung phim */}
      <section className="ctp-section">
        <h2 className="ctp-section-title">Nội dung phim</h2>
        <p className="ctp-description">
          {phim.mo_ta || 'Nội dung chi tiết của bộ phim đang được cập nhật.'}
        </p>
      </section>

      {/* Trailer nhúng trực tiếp trong trang */}
      {embedTrailer && (
        <section ref={trailerRef} className="ctp-section">
          <h2 className="ctp-section-title">Trailer chính thức</h2>
          <div className="ctp-trailer-box">
            <iframe
              src={embedTrailer}
              title={`Trailer ${phim.tieu_de}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </section>
      )}
      <DanhGiaPhim phimId={phim.id} />
    </div>
  )
}

export default ChiTietPhim