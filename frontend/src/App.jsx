import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Login from './pages/user/Login'
import Register from './pages/user/Register'
import UserLayout from './layouts/UserLayout'
import AdminLayout from './layouts/AdminLayout'
import Home from './pages/user/Home'
import PhongChieu from './pages/admin/PhongChieu'
import QuanLyPhim from './pages/admin/QuanLyPhim'
import QuanLySuatChieu from './pages/admin/QuanLySuatChieu'
import ProtectedRoute from './components/ProtectedRoute'
import QuanLyNhanVien from './pages/admin/QuanLyNhanVien'
import NhanVienLayout from './layouts/NhanVienLayout'
import LichChieuHomNay from './pages/nhanvien/LichChieuHomNay'
import SoatVe from './pages/nhanvien/SoatVe'
import BanVeTaiQuay from './pages/nhanvien/BanVeTaiQuay'
import ChiTietPhim from './pages/user/ChiTietPhim'
import ChonSuatChieu from './pages/user/ChonSuatChieu'
import ChonGhe from './pages/user/ChonGhe'
import KhamPhaPhim from './pages/user/KhamPhaPhim'
import TaiKhoan from './pages/user/TaiKhoan'
import ThanhToan from './pages/user/ThanhToan'
import VeBanTrongNgay from './pages/nhanvien/VeBanTrongNgay'
import Dashboard from './pages/admin/Dashboard'
import QuanLyDonHang from './pages/admin/QuanLyDonHang'
import QuanLyDanhGia from './pages/admin/QuanLyDanhGia'
import QuanLyKhachHang from './pages/admin/QuanLyKhachHang'
import QuenMatKhau from './pages/user/QuenMatKhau'

const Placeholder = ({ title }) => (
  <div style={{ padding: '40px', color: '#94a3b8', maxWidth: '1200px', margin: '0 auto' }}>
    <h2 style={{ color: '#fff', marginBottom: '8px' }}>{title}</h2>
    <p>Tính năng đang được phát triển...</p>
  </div>
)

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Luồng User (Khách hàng) */}
          <Route path="/" element={<UserLayout />}>
            <Route index element={<Home />} />
            <Route path="phim" element={<KhamPhaPhim />} />
            <Route path="phim/:id" element={<ChiTietPhim />} />
            <Route path="phim/:id/suat-chieu" element={<ChonSuatChieu />} />
            <Route path="dat-ve/:suatChieuId" element={<ChonGhe />} />
            <Route path="dang-nhap" element={<Login />} />
            <Route path="dang-ky" element={<Register />} />
            <Route path="quen-mat-khau" element={<QuenMatKhau />} />
            <Route
              path="tai-khoan"
              element={
                <ProtectedRoute allowedRoles={['khach_hang', 'nhan_vien', 'admin']}>
                  <TaiKhoan />
                </ProtectedRoute>
              }
            />
            <Route
              path="thanh-toan"
              element={
                <ProtectedRoute allowedRoles={['khach_hang', 'nhan_vien', 'admin']}>
                  <ThanhToan />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Luồng Admin (Quản trị viên) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
           <Route index element={<Dashboard />} />
            <Route path="phim" element={<QuanLyPhim />} />
            <Route path="phong-chieu" element={<PhongChieu />} />
            <Route path="suat-chieu" element={<QuanLySuatChieu />} />
            <Route path="nhan-vien" element={<QuanLyNhanVien />} />
            <Route path="don-hang" element={<QuanLyDonHang />} />
            <Route path="danh-gia" element={<QuanLyDanhGia />} />
            <Route path="khach-hang" element={<QuanLyKhachHang />} />
          </Route>

          {/* Khóa toàn bộ nhóm /nhan-vien chỉ cho vai_tro === 'nhan_vien' */}
          <Route
            path="/nhan-vien"
            element={
              <ProtectedRoute allowedRoles={['nhan_vien']}>
                <NhanVienLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<LichChieuHomNay />} />
            <Route path="soat-ve" element={<SoatVe />} />
            <Route path="ban-ve" element={<BanVeTaiQuay />} />
            <Route path="ve-hom-nay" element={<VeBanTrongNgay/>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App