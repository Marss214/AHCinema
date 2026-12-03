import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './Auth.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

function Register() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [formData, setFormData] = useState({
    ho_ten: '',
    email: '',
    so_dien_thoai: '',
    mat_khau: '',
    xac_nhan_mat_khau: '',
  })
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (formData.mat_khau.length < 6) {
      setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự.')
      return
    }

    if (formData.mat_khau !== formData.xac_nhan_mat_khau) {
      setErrorMsg('Mật khẩu xác nhận không khớp.')
      return
    }

    setSubmitting(true)

    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ho_ten: formData.ho_ten,
          email: formData.email,
          so_dien_thoai: formData.so_dien_thoai || null,
          mat_khau: formData.mat_khau,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const firstError = data.errors
          ? Object.values(data.errors)[0][0]
          : data.message || 'Đăng ký thất bại.'
        setErrorMsg(firstError)
        return
      }

      // Đăng ký xong tự đăng nhập luôn
      login(data.token, data.user)
      navigate('/', { replace: true })
    } catch (err) {
      setErrorMsg('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <Link to="/">
            AH<span>CINEMA</span>
          </Link>
        </div>

        <h1 className="auth-title">Tạo tài khoản</h1>
        <p className="auth-subtitle">Trở thành thành viên AHCinema chỉ trong 30 giây</p>

        {errorMsg && <div className="auth-error">{errorMsg}</div>}

        <form onSubmit={handleSubmit}>
          <div className="auth-group">
            <label>Họ và tên *</label>
            <input
              type="text"
              name="ho_ten"
              required
              value={formData.ho_ten}
              onChange={handleChange}
              placeholder="VD: Nguyễn Văn A"
            />
          </div>

          <div className="auth-group">
            <label>Email *</label>
            <input
              type="email"
              name="email"
              required
              value={formData.email}
              onChange={handleChange}
              placeholder="name@example.com"
            />
          </div>

          <div className="auth-group">
            <label>Số điện thoại</label>
            <input
              type="tel"
              name="so_dien_thoai"
              value={formData.so_dien_thoai}
              onChange={handleChange}
              placeholder="VD: 0901234567"
            />
          </div>

          <div className="auth-group">
            <label>Mật khẩu *</label>
            <input
              type="password"
              name="mat_khau"
              required
              value={formData.mat_khau}
              onChange={handleChange}
              placeholder="Ít nhất 6 ký tự"
            />
          </div>

          <div className="auth-group">
            <label>Xác nhận mật khẩu *</label>
            <input
              type="password"
              name="xac_nhan_mat_khau"
              required
              value={formData.xac_nhan_mat_khau}
              onChange={handleChange}
              placeholder="Nhập lại mật khẩu"
            />
          </div>

          <button type="submit" className="auth-btn-submit" disabled={submitting}>
            {submitting ? 'Đang xử lý...' : 'Đăng ký tài khoản'}
          </button>
        </form>

        <div className="auth-footer">
          Đã có tài khoản? <Link to="/dang-nhap">Đăng nhập</Link>
        </div>
      </div>
    </div>
  )
}

export default Register