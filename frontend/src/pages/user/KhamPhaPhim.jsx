import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import './KhamPhaPhim.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'
const ITEMS_PER_PAGE = 10 // 2 hàng x 5 phim mỗi trang

function KhamPhaPhim() {
  const [dsPhim, setDsPhim] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('dang_chieu') // 'dang_chieu' | 'sap_chieu'
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    const fetchPhim = async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API_URL}/phim`)
        const data = await res.json().catch(() => [])
        const list = Array.isArray(data) ? data : data.data || []
        setDsPhim(list)
      } catch (err) {
        console.error('Lỗi tải danh sách phim:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchPhim()
  }, [])

  // Đưa về trang 1 khi đổi tab hoặc gõ tìm kiếm
  useEffect(() => {
    setCurrentPage(1)
  }, [activeTab, search])

  // Lọc theo trạng thái (Đang chiếu / Sắp chiếu) và từ khóa tìm kiếm
  const filteredMovies = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return dsPhim.filter((phim) => {
      if (phim.trang_thai !== activeTab) return false
      if (!keyword) return true
      return (
        phim.tieu_de?.toLowerCase().includes(keyword) ||
        phim.the_loai?.toLowerCase().includes(keyword)
      )
    })
  }, [dsPhim, activeTab, search])

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / ITEMS_PER_PAGE))

  const paginatedMovies = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredMovies.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredMovies, currentPage])

  return (
    <div className="kpp-container">
      {/* Tiêu đề trang */}
      <div className="kpp-header">
        <div>
          <h1 className="kpp-title">Khám phá phim</h1>
          <p className="kpp-subtitle">Lựa chọn bộ phim yêu thích của bạn</p>
        </div>
      </div>

      {/* Thanh công cụ: Tab lọc bên trái + Tìm kiếm bên phải */}
      <div className="kpp-toolbar">
        <div className="kpp-tabs">
          <button
            type="button"
            className={`kpp-tab-btn ${activeTab === 'dang_chieu' ? 'active' : ''}`}
            onClick={() => setActiveTab('dang_chieu')}
          >
            Đang chiếu
          </button>
          <button
            type="button"
            className={`kpp-tab-btn ${activeTab === 'sap_chieu' ? 'active' : ''}`}
            onClick={() => setActiveTab('sap_chieu')}
          >
            Sắp chiếu
          </button>
        </div>

        <div className="kpp-search-box">
          <label htmlFor="kpp-search-input">Tìm kiếm</label>
          <input
            id="kpp-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tên phim..."
          />
        </div>
      </div>

      {/* Lưới phim 5 cột */}
      {loading ? (
        <div className="kpp-empty">Đang tải danh sách phim...</div>
      ) : paginatedMovies.length === 0 ? (
        <div className="kpp-empty">
          Không tìm thấy bộ phim nào phù hợp.
        </div>
      ) : (
        <div className="kpp-grid">
          {paginatedMovies.map((phim) => (
            <div key={phim.id} className="kpp-card">
              <Link to={`/phim/${phim.id}`} className="kpp-poster-link">
                <img
                  src={phim.anh_poster || '/images/godzilla.jpg'}
                  alt={phim.tieu_de}
                  className="kpp-poster"
                />
              </Link>

              <div className="kpp-card-body">
                <Link to={`/phim/${phim.id}`} className="kpp-movie-title" title={phim.tieu_de}>
                  {phim.tieu_de}
                </Link>

                <div className="kpp-movie-meta">
                  {phim.the_loai || 'Đang cập nhật'} · {phim.thoi_luong} phút
                </div>

                <div className="kpp-movie-rating">
                  ★ {phim.diem_trung_binh ? `${Number(phim.diem_trung_binh).toFixed(1)}/10` : 'Mới'}
                </div>

                <Link to={`/phim/${phim.id}`} className="kpp-btn-detail">
                  Xem chi tiết
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Phân trang */}
      {!loading && totalPages > 1 && (
        <div className="kpp-pagination">
          <button
            type="button"
            className="kpp-page-arrow"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            ←
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
            <button
              key={page}
              type="button"
              className={`kpp-page-num ${currentPage === page ? 'active' : ''}`}
              onClick={() => setCurrentPage(page)}
            >
              {page}
            </button>
          ))}

          <button
            type="button"
            className="kpp-page-arrow"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            →
          </button>
        </div>
      )}
    </div>
  )
}

export default KhamPhaPhim