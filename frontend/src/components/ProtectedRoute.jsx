import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#0b0f19', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Đang kiểm tra quyền truy cập...
      </div>
    )
  }

  // Chưa đăng nhập -> đá về trang đăng nhập
  if (!isAuthenticated) {
    return <Navigate to="/dang-nhap" state={{ from: location.pathname }} replace />
  }

  // Đã đăng nhập nhưng sai vai trò -> đẩy về đúng trang của vai trò đó
  if (allowedRoles && !allowedRoles.includes(user.vai_tro)) {
    if (user.vai_tro === 'admin') return <Navigate to="/admin/phim" replace />
    if (user.vai_tro === 'nhan_vien') return <Navigate to="/nhan-vien" replace />
    return <Navigate to="/" replace />
  }

  return children
}

export default ProtectedRoute