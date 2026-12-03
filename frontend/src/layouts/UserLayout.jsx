import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './UserLayout.css'

function UserLayout() {
 const { user, isAuthenticated, isAdmin, isNhanVien, logout } = useAuth()
  const navigate = useNavigate()
  

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="user-wrapper">
      <header className="user-navbar">
        <div className="user-nav-container">
          <Link to="/" className="user-logo">
            <span className="user-logo-icon">▶</span>
            <span>
              <span className="user-logo-accent">AH</span>CINEMA
            </span>
          </Link>

          <nav className="user-nav-links">
            <NavLink to="/" end className={({ isActive }) => `user-nav-link ${isActive ? 'active' : ''}`}>
              Trang chủ
            </NavLink>
            <NavLink to="/phim" className={({ isActive }) => `user-nav-link ${isActive ? 'active' : ''}`}>
              Khám phá phim
            </NavLink>
            <NavLink to="/tai-khoan" className={({ isActive }) => `user-nav-link ${isActive ? 'active' : ''}`}>
              Vé của tôi
            </NavLink>
          </nav>

          <div className="user-nav-actions">
            {isAuthenticated ? (
              <>
                <span className="user-greeting">
                  Xin chào, <strong>{user.ho_ten}</strong>
                </span>

               {isAdmin && (
                  <Link to="/admin/phim" className="user-btn-outline">
                    Trang Admin
                  </Link>
                )}
                {isNhanVien && (
                  <Link to="/nhan-vien" className="user-btn-outline">
                    Trang Nhân viên
                  </Link>
                )}

                <button type="button" onClick={handleLogout} className="user-btn-logout">
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link to="/dang-ky" className="user-btn-outline">
                  Đăng ký
                </Link>
                <Link to="/dang-nhap" className="user-btn-primary">
                  Đăng nhập
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="user-main">
        <Outlet />
      </main>

      <footer className="user-footer">
        <div className="user-footer-container">
          <div>
            <strong style={{ color: '#f8fafc' }}>AHCINEMA</strong> — Hệ thống đặt vé xem phim trực tuyến
          </div>
          <div>© 2026 AHCinema. All rights reserved.</div>
        </div>
      </footer>
    </div>
  )
}

export default UserLayout