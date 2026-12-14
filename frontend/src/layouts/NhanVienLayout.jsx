import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './NhanVienLayout.css'

function NhanVienLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/dang-nhap', { replace: true })
  }

  return (
    <div className="nv-wrapper">
      <aside className="nv-sidebar">
        <div className="nv-brand">
          <Link to="/nhan-vien">
            AH<span>CINEMA</span>
          </Link>
          <span className="nv-badge">STAFF</span>
        </div>

        <div className="nv-user-box">
          <div className="nv-user-name">{user?.ho_ten}</div>
          <div className="nv-user-email">{user?.email}</div>
        </div>

        <nav className="nv-nav">
          <NavLink to="/nhan-vien" end className={({ isActive }) => `nv-link ${isActive ? 'active' : ''}`}>
            Lịch chiếu hôm nay
          </NavLink>
          <NavLink to="/nhan-vien/soat-ve" className={({ isActive }) => `nv-link ${isActive ? 'active' : ''}`}>
            Soát vé / Check-in
          </NavLink>
          <NavLink to="/nhan-vien/ban-ve" className={({ isActive }) => `nv-link ${isActive ? 'active' : ''}`}>
            Bán vé tại quầy
          </NavLink>
          <NavLink to="/nhan-vien/ve-hom-nay" className={({ isActive }) => `nv-link ${isActive ? 'active' : ''}`}>
            Vé bán trong ngày
          </NavLink>
        </nav>

        <div className="nv-sidebar-footer">
          <Link to="/" className="nv-footer-link">
            ← Về trang khách hàng
          </Link>
          <button type="button" onClick={handleLogout} className="nv-btn-logout">
            Đăng xuất
          </button>
        </div>
      </aside>

      <main className="nv-main">
        <Outlet />
      </main>
    </div>
  )
}

export default NhanVienLayout