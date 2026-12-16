import { FormEvent, useState } from 'react'
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldAlert, UserRoundCheck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Brand } from '../components/Brand'
import { signIn, signUpStudent } from '../services/auth'

export function AuthPage() {
  const { portal, mode } = useParams()
  const navigate = useNavigate()
  const isCommittee = portal === 'committee'
  const isSignup = mode === 'signup' && !isCommittee
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string>()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(undefined)
    const values = new FormData(event.currentTarget)
    try {
      if (isSignup) await signUpStudent({ fullName: String(values.get('fullName')), email: String(values.get('email')), registerNumber: String(values.get('registerNumber')), department: String(values.get('department')), yearOfStudy: String(values.get('yearOfStudy')), password: String(values.get('password')) })
      else await signIn(String(values.get('email')), String(values.get('password')))
      setMessage(isSignup ? 'Check your college email to confirm your account.' : 'Signed in successfully. Dashboard access is being connected in the next phase.')
      if (!isSignup) navigate(isCommittee ? '/committee' : '/student')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Something went wrong. Please try again.') } finally { setBusy(false) }
  }
  const title = isSignup ? 'Create your secure account.' : isCommittee ? 'Committee official access.' : 'Welcome back.'
  return <main className="auth-shell"><Link className="back-link" to="/"><ArrowLeft size={16} /> Back to CampusCare</Link><div className="auth-layout"><section className="auth-intro"><Brand /><div><span className={isCommittee ? 'portal-label committee' : 'portal-label'}>{isCommittee ? <UserRoundCheck /> : <LockKeyhole />} {isCommittee ? 'Authorized committee portal' : 'Student portal'}</span><h1>{isCommittee ? 'A private workspace for meaningful action.' : 'A safer campus starts with being heard.'}</h1><p>{isCommittee ? 'Access is limited to administrator-approved officials. Committee accounts cannot be created from this page.' : 'Your safety matters. Choose confidential or anonymous reporting after signing in.'}</p></div><div className="auth-safety"><ShieldAlert size={19} /><p><strong>Emergency?</strong> If you are in immediate danger, call India’s emergency number <a href="tel:112">112</a>.</p></div></section><section className="auth-card"><h2>{title}</h2><p>{isSignup ? 'Use your official college email to register.' : 'Enter your authorized credentials to continue.'}</p><form onSubmit={submit}>{isSignup && <><label>Full name<input required name="fullName" autoComplete="name" /></label><label>Register number<input required name="registerNumber" /></label><div className="form-row"><label>Department<input required name="department" /></label><label>Year<select required name="yearOfStudy" defaultValue=""><option value="" disabled>Select</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></label></div></>}<label>College email<input required type="email" name="email" autoComplete="email" /></label><label>Password<input required minLength={8} type="password" name="password" autoComplete={isSignup ? 'new-password' : 'current-password'} /></label>{message && <p className="form-message" role="status">{message}</p>}<button className={isCommittee ? 'button button-committee' : 'button button-primary'} disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create student account' : 'Continue securely'} <ArrowRight size={17} /></button></form>{!isCommittee && <p className="auth-switch">{isSignup ? 'Already registered?' : 'New to CampusCare?'} <Link to={isSignup ? '/auth/student/login' : '/auth/student/signup'}>{isSignup ? 'Sign in' : 'Create an account'}</Link></p>}{isCommittee && <p className="auth-switch">Need official access? Contact your platform administrator.</p>}<p className="terms">By continuing, you agree to use CampusCare responsibly. Your personal information is handled under campus safety policy.</p></section></div></main>
}
