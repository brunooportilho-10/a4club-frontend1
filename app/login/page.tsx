'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import { presenca } from '@/lib/api'

export default function LoginPage() {
  const router = useRouter()
  const { user, login, esqueciSenha, isLoading, error } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [localError, setLocalError] = useState('')
  const [onlineAgora, setOnlineAgora] = useState<number | null>(null)

  const [mostrarEsqueciSenha, setMostrarEsqueciSenha] = useState(false)
  const [emailReset, setEmailReset] = useState('')
  const [enviandoReset, setEnviandoReset] = useState(false)
  const [mensagemReset, setMensagemReset] = useState('')
  const [erroReset, setErroReset] = useState('')

  useEffect(() => {
    useAuth.getState().hydrate()
    if (user) {
      router.push('/')
    }
  }, [user, router])

  useEffect(() => {
    let ativo = true
    async function buscarOnline() {
      try {
        const r = await presenca.publico()
        if (ativo) setOnlineAgora(r.data.online)
      } catch (e) {
        /* silencioso */
      }
    }
    buscarOnline()
    const intervalo = setInterval(buscarOnline, 30000)
    return () => {
      ativo = false
      clearInterval(intervalo)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')
    try {
      await login(email, password)
      router.push('/')
    } catch (err: any) {
      setLocalError(err.message || 'Erro ao fazer login')
    }
  }

  function abrirEsqueciSenha() {
    setEmailReset(email)
    setMensagemReset('')
    setErroReset('')
    setMostrarEsqueciSenha(true)
  }

  async function enviarReset(e: React.FormEvent) {
    e.preventDefault()
    setErroReset('')
    setMensagemReset('')
    setEnviandoReset(true)
    try {
      await esqueciSenha(emailReset)
      setMensagemReset('Enviamos um link de redefinição de senha para o seu e-mail.')
    } catch (err: any) {
      setErroReset(err.message || 'Erro ao enviar o e-mail de redefinição')
    } finally {
      setEnviandoReset(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Left side - Brand */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-sidebar via-sidebar-2 to-primary text-white flex-col justify-between p-12">
        <div>
          <div className="flex items-center gap-3 mb-16">
            <img src="/marca/a4club-clara.png" alt="A4 Club" className="w-12 h-12 object-contain flex-shrink-0" />
            <div>
              <div className="font-bold text-2xl">A4 <span className="text-primary-2">Club</span></div>
              <div className="text-xs text-white/60 font-semibold">Arquivos premium</div>
            </div>
          </div>

          <h1 className="text-5xl font-bold leading-tight mb-6">
            Acesso ilimitado a arquivos <span className="text-primary-2">criativos</span> e <span className="text-pink">exclusivos</span>
          </h1>
          <p className="text-lg text-white/80 mb-12 leading-relaxed">
            Kits, papéis digitais, fontes, artes e muito mais para facilitar o seu trabalho.
          </p>

          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center text-xl flex-shrink-0">
                ⬇️
              </div>
              <div>
                <div className="font-bold">Downloads ilimitados</div>
                <div className="text-sm text-white/70">Baixe quantos arquivos precisar</div>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center text-xl flex-shrink-0">
                📁
              </div>
              <div>
                <div className="font-bold">Novos conteúdos toda semana</div>
                <div className="text-sm text-white/70">Sempre materiais atualizados</div>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center text-xl flex-shrink-0">
                🔒
              </div>
              <div>
                <div className="font-bold">Acesso seguro</div>
                <div className="text-sm text-white/70">Seus arquivos sempre protegidos</div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber to-pink flex items-center justify-center text-xl">
              ⭐
            </div>
            <div>
              <div className="font-bold">+ de 10.000 membros</div>
              <div className="text-sm text-white/70">já fazem parte do clube!</div>
            </div>
          </div>
          <div className="flex -space-x-3">
            <div className="w-10 h-10 rounded-full bg-pink border-2 border-sidebar flex items-center justify-center text-white font-bold text-xs">
              C
            </div>
            <div className="w-10 h-10 rounded-full bg-primary border-2 border-sidebar flex items-center justify-center text-white font-bold text-xs">
              R
            </div>
            <div className="w-10 h-10 rounded-full bg-green border-2 border-sidebar flex items-center justify-center text-white font-bold text-xs">
              M
            </div>
            <div className="w-10 h-10 rounded-full bg-sidebar-2 border-2 border-sidebar flex items-center justify-center text-white font-bold text-xs">
              +9K
            </div>
          </div>
          {onlineAgora !== null && onlineAgora > 0 && (
            <div className="mt-4 pt-4 border-t border-white/20 flex items-center gap-2 text-sm">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green"></span>
              </span>
              <span className="text-white/90">
                <strong>{onlineAgora}</strong> {onlineAgora === 1 ? 'pessoa usando' : 'pessoas usando'} agora
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right side - Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-6 sm:px-12 py-12">
        <div className="max-w-md w-full mx-auto">
          {onlineAgora !== null && onlineAgora > 0 && (
            <div className="lg:hidden flex items-center gap-2 text-sm text-muted mb-6 bg-green/10 border border-green/30 rounded-full px-4 py-2 w-fit">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green"></span>
              </span>
              <span>
                <strong>{onlineAgora}</strong> {onlineAgora === 1 ? 'pessoa usando' : 'pessoas usando'} o A4 Club agora
              </span>
            </div>
          )}
          {!mostrarEsqueciSenha ? (
            <>
              <h2 className="text-4xl font-bold mb-2">
                Bem-vindo de <span className="text-primary">volta!</span>
              </h2>
              <p className="text-muted mb-8">Faça login para acessar sua conta</p>

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="flex justify-between text-sm font-semibold mb-2">
                    <span>E-mail</span>
                  </label>
                  <div className="flex items-center gap-3 border border-border rounded-lg px-4 py-3 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition">
                    <span className="text-lg">✉️</span>
                    <input
                      type="email"
                      placeholder="seu@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="flex-1 outline-none bg-transparent text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="flex justify-between text-sm font-semibold mb-2">
                    <span>Senha</span>
                    <button
                      type="button"
                      onClick={abrirEsqueciSenha}
                      className="text-primary font-semibold"
                    >
                      Esqueceu sua senha?
                    </button>
                  </label>
                  <div className="flex items-center gap-3 border border-border rounded-lg px-4 py-3 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition">
                    <span className="text-lg">🔒</span>
                    <input
                      type="password"
                      placeholder="Sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="flex-1 outline-none bg-transparent text-sm"
                      required
                    />
                  </div>
                </div>

                {(error || localError) && (
                  <div className="bg-pink/10 border border-pink text-pink px-4 py-3 rounded-lg text-sm">
                    {error || localError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full grad-btn text-white font-bold py-3 rounded-lg transition hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Conectando...' : 'Entrar'}
                </button>
              </form>

              <p className="text-center text-sm text-muted mt-8">
                Ainda não tem uma conta?{' '}
                <a href="/cadastro" className="text-primary font-bold hover:underline">
                  Assine agora
                </a>
              </p>
            </>
          ) : (
            <>
              <h2 className="text-4xl font-bold mb-2">
                Redefinir <span className="text-primary">senha</span>
              </h2>
              <p className="text-muted mb-8">
                Informe seu e-mail e enviaremos um link para você criar uma nova senha
              </p>

              <form onSubmit={enviarReset} className="space-y-5">
                <div>
                  <label className="flex justify-between text-sm font-semibold mb-2">
                    <span>E-mail</span>
                  </label>
                  <div className="flex items-center gap-3 border border-border rounded-lg px-4 py-3 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition">
                    <span className="text-lg">✉️</span>
                    <input
                      type="email"
                      placeholder="seu@email.com"
                      value={emailReset}
                      onChange={(e) => setEmailReset(e.target.value)}
                      className="flex-1 outline-none bg-transparent text-sm"
                      required
                    />
                  </div>
                </div>

                {mensagemReset && (
                  <div className="bg-primary/10 border border-primary text-primary px-4 py-3 rounded-lg text-sm">
                    {mensagemReset}
                  </div>
                )}
                {erroReset && (
                  <div className="bg-pink/10 border border-pink text-pink px-4 py-3 rounded-lg text-sm">
                    {erroReset}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={enviandoReset}
                  className="w-full grad-btn text-white font-bold py-3 rounded-lg transition hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {enviandoReset ? 'Enviando...' : 'Enviar link de redefinição'}
                </button>

                <button
                  type="button"
                  onClick={() => setMostrarEsqueciSenha(false)}
                  className="w-full text-center text-sm text-muted hover:text-primary font-semibold"
                >
                  ← Voltar para o login
                </button>
              </form>
            </>
          )}
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-wrap justify-center gap-6 text-xs text-muted">
          <span className="flex items-center gap-2">
            <span>🛍️</span> Pagamento seguro
          </span>
          <span className="flex items-center gap-2">
            <span>↩️</span> Cancelamento fácil
          </span>
          <span className="flex items-center gap-2">
            <span>🎧</span> Suporte dedicado
          </span>
          <span className="flex items-center gap-2">
            <span>⭐</span> Conteúdo exclusivo
          </span>
        </div>

        <div className="mt-8 flex flex-col items-center gap-2 text-[11px] text-muted">
          <span>Desenvolvido por</span>
          <img src="/marca/bpvertice-baseops-claro.png" alt="BP Vértice | BaseOps" className="h-8 w-auto object-contain" />
        </div>
      </div>
    </div>
  )
}
