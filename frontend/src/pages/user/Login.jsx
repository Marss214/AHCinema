import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import { useAuth } from '../../context/AuthContext'
import './Auth.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const redirectAfterLogin = (user) => {
    const from = location.state?.from
    if (from) {
      navigate(from, { replace: true })
    } else if (user?.vai_tro === 'admin') {
      navigate('/admin/phim', { replace: true })
    } else if (user?.vai_tro === 'nhan_vien') {
      navigate('/nhan-vien', { replace: true })
    } else {
      navigate('/', { replace: true })
    }
  }

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setErrorMsg('Không nhận được mã xác thực từ Google.')
      return
    }

    setErrorMsg('')
    setSubmitting(true)

    try {
      const res = await fetch(`${API_URL}/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ credential: credentialResponse.credential }),
      })

      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Đăng nhập bằng Google thất bại.')
        return
      }

      // Đúng thứ tự của AuthContext: (token, user)
      login(json.token, json.user)
      redirectAfterLogin(json.user)
    } catch {
      setErrorMsg('Không thể kết nối tới máy chủ Backend.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email,
          mat_khau: matKhau,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const firstError = data.errors
          ? Object.values(data.errors)[0][0]
          : data.message || 'Đăng nhập thất bại.'
        setErrorMsg(firstError)
        return
      }

      login(data.token, data.user)
      redirectAfterLogin(data.user)
    } catch {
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

        <h1 className="auth-title">Đăng nhập</h1>
        <p className="auth-subtitle">Đăng nhập để đặt vé và xem lịch sử giao dịch</p>

        {errorMsg && <div className="auth-error">{errorMsg}</div>}

        <form onSubmit={handleSubmit}>
          <div className="auth-group">
            <label>Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <div className="auth-group">
            <label>Mật khẩu</label>
            <input
              type="password"
              required
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              placeholder="Nhập mật khẩu..."
            />
          </div>

          <button type="submit" className="auth-btn-submit" disabled={submitting}>
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>

          <div style={{ textAlign: 'right', marginTop: 8 }}>
            <Link to="/quen-mat-khau" style={{ color: '#38bdf8', fontSize: 13 }}>
              Quên mật khẩu?
            </Link>
          </div>
        </form>

        <div style={{ margin: '18px 0 12px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
          — Đăng nhập bằng Google —
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => setErrorMsg('Không mở được cửa sổ đăng nhập Google.')}
            text="signin_with"
            shape="rectangular"
            width="300"
          />
        </div>

        <div className="auth-footer">
          Chưa có tài khoản? <Link to="/dang-ky">Đăng ký ngay</Link>
        </div>
      </div>
    </div>
  )
}

export default Login