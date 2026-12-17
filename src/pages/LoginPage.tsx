import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookHeart, Eye, EyeOff, LockKeyhole, Mail, Play, UserRound } from 'lucide-react'
import { supabase, hasSupabase } from '../lib/supabase'
import { enterDemo, enterLocal, isDemo } from '../lib/demo'
import { useAuth } from '../hooks/useAuth'
import { Brand } from '../components/Brand'
import './access.css'

function AccountForm({ register }: { register: boolean }) {
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [role, setRole] = useState('madre')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const credentials = { email: String(form.get('email')).trim(), password: String(form.get('password')) }
    const fullName = String(form.get('name')).trim()
    if (register && !fullName) return setMessage('Escribe tu nombre.')
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = register
        ? await supabase.auth.signUp({ ...credentials, options: { data: { full_name: fullName, role } } })
        : await supabase.auth.signInWithPassword(credentials)
      if (error) {
        if (error.code === 'invalid_credentials') setMessage('Revisa tu correo y contraseña.')
        else if (error.code === 'email_not_confirmed') setMessage('Confirma tu correo antes de entrar.')
        else if (error.status === 429) setMessage('Espera unos minutos antes de intentarlo otra vez.')
        else if (error.status && error.status < 500) setMessage('No pudimos validar tus datos. Revisa los campos e inténtalo otra vez.')
        else throw error
      } else if (register && !data.session) setSent(true)
    } catch {
      setMessage('No pudimos conectar con el servicio de cuentas. Puedes volver al inicio y abrir un diario local independiente.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Link className="lc-text" to="/login"><ArrowLeft size={17} /> Volver al inicio</Link>
    <h1>{register ? 'Crea tu cuenta' : 'Inicia sesión'}</h1>
    {sent ? <p role="status">Revisa tu correo para confirmar la cuenta antes de entrar.</p> :
      <form onSubmit={submit}>
        {register && <>
          <label>Tu nombre<span><UserRound /><input required autoComplete="name" name="name" placeholder="Nombre" maxLength={70} /></span></label>
          <fieldset><legend>Parentesco</legend>
            {['madre','padre'].map((option, i) => <label key={option}>
              <input type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} />
              {i ? 'Papá' : 'Mamá'}
            </label>)}
          </fieldset>
        </>}
        <label>Correo electrónico<span><Mail /><input name="email" autoComplete="email" type="email" required placeholder="tu@correo.com" /></span></label>
        <label htmlFor="password">Contraseña</label>
        <div className="lc-password">
          <LockKeyhole /><input id="password" name="password" autoComplete={register ? 'new-password' : 'current-password'}
            type={visible ? 'text' : 'password'} placeholder={register ? 'Mínimo 6 caracteres' : 'Tu contraseña'} required minLength={register ? 6 : undefined} />
          <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{visible ? <EyeOff /> : <Eye />}</button>
        </div>
        {(!hasSupabase || message) && <p role="alert">{hasSupabase ? message : 'El acceso con cuenta no está configurado en este equipo.'}</p>}
        <button className="lc-button" disabled={busy || !hasSupabase}>{busy ? 'Conectando…' : register ? 'Crear cuenta' : 'Entrar'}</button>
      </form>}
    <p className="lc-access-foot">{register ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'} <Link to={register ? '/login?cuenta=1' : '/register'}>{register ? 'Inicia sesión' : 'Regístrate'}</Link></p>
  </>
}

export function LoginPage({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams()
  const { user, isLoading } = useAuth()
  if (isDemo || user) return <Navigate replace to="/" />
  if (isLoading) return <main className="lc-state">Abriendo LunaCare…</main>
  return <main className="lc-auth">
    <div className="lc-welcome">
      <Brand />
      <div>
        <img className="lc-picture" src="/nightlight.svg" alt="" />
        <h2>Cada día con tu bebé</h2>
        <p>Sus tomas, sus siestas y sus cambios de pañal en un solo lugar.</p>
      </div>
    </div>
    <div className="lc-access">
      <div>
        {register || params.has('cuenta') ? <AccountForm key={String(register)} register={register} /> :
          <>
            <h1>Tu diario familiar</h1>
            <p>Registra los cuidados de tu bebé y consulta cómo ha ido el día.</p>
            <button className="lc-button" onClick={enterLocal}><BookHeart size={21} />Abrir mi diario local<ArrowRight size={20} /></button>
            <p className="lc-explain">Los datos se guardan solo en este navegador. Quien use este perfil podrá verlos. Si borras los datos del sitio, se perderán.</p>
            <div className="lc-separator">o</div>
            <button className="lc-button lc-demo" onClick={enterDemo}><Play size={18} />Probar con datos de ejemplo</button>
            <p className="lc-access-foot"><Link to="/login?cuenta=1">Inicia sesión</Link> · <Link to="/register">Crea una cuenta</Link></p>
          </>}
      </div>
    </div>
  </main>
}
