import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './Auth.css'

const API_URL = import.meta.env.VITE_API_URL || 'https://ahcinema.click/public/api'

function QuenMatKhau() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1) // 1: Nhập email, 2: Nhập OTP & mật khẩu mới
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [matKhauMoi, setMatKhauMoi] = useState('')
  const [xacNhanMatKhau, setXacNhanMatKhau] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const handleSendOtp = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await fetch(`${API_URL}/quen-mat-khau`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Không gửi được mã OTP.')
        return
      }
      setSuccessMsg(json.message)
      setStep(2)
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await fetch(`${API_URL}/dat-lai-mat-khau`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email,
          otp,
          mat_khau_moi: matKhauMoi,
          mat_khau_moi_confirmation: xacNhanMatKhau,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(json.message || 'Đặt lại mật khẩu thất bại.')
        return
      }
      setSuccessMsg(json.message)
      setTimeout(() => navigate('/dang-nhap'), 1800)
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2 className="auth-title">Quên mật khẩu</h2>
        <p className="auth-subtitle">
          {step === 1
            ? 'Nhập email đã đăng ký để nhận mã xác thực 6 số'
            : `Nhập mã OTP đã gửi tới ${email} và mật khẩu mới`}
        </p>

        {errorMsg && <div className="auth-error">{errorMsg}</div>}
        {successMsg && (
          <div style={{ padding: 12, borderRadius: 8, background: 'rgba(16,185,129,0.15)', color: '#6ee7b7', marginBottom: 14, fontSize: 13 }}>
            {successMsg}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleSendOtp} className="auth-form">
            <div className="auth-group">
              <label>Email tài khoản</label>
              <input
                type="email"
                required
                placeholder="example@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button type="submit" className="auth-btn" disabled={loading}>
              {loading ? 'Đang gửi mã...' : 'Gửi mã xác thực'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="auth-form">
            <div className="auth-group">
              <label>Mã OTP (6 chữ số)</label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="Nhập 6 số từ email"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="auth-group">
              <label>Mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Tối thiểu 6 ký tự"
                value={matKhauMoi}
                onChange={(e) => setMatKhauMoi(e.target.value)}
              />
            </div>

            <div className="auth-group">
              <label>Xác nhận mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Nhập lại mật khẩu mới"
                value={xacNhanMatKhau}
                onChange={(e) => setXacNhanMatKhau(e.target.value)}
              />
            </div>

            <button type="submit" className="auth-btn" disabled={loading}>
              {loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
            </button>

            <button
              type="button"
              onClick={() => setStep(1)}
              style={{ marginTop: 10, background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 13 }}
            >
              ← Dùng email khác / Gửi lại mã
            </button>
          </form>
        )}

        <div className="auth-footer">
          <Link to="/dang-nhap">← Quay lại đăng nhập</Link>
        </div>
      </div>
    </div>
  )
}

export default QuenMatKhau