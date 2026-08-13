'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import api, { catalog, comprovantes, presenca } from '@/lib/api'

interface Arquivo {
  id: string
  nome: string
  categoria?: string
  extensao?: string
  tamanho?: number
  importadoEm?: string
}

interface Categoria {
  nome: string
  total: number
}

interface Stats {
  totalArquivos: number
  totalCategorias: number
  novosSemana: number
  totalDownloads: number
}

interface Subpasta {
  nome: string
  caminho: string
}

const ICONES: Record<string, string> = {
  ttf: '🔤', otf: '🔤',
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', webp: '🖼️', gif: '🖼️',
  pdf: '📄',
  cdr: '🎨', ai: '🎨', eps: '🎨', svg: '🎨',
  studio3: '✂️', studio: '✂️', dxf: '✂️',
  zip: '📦', rar: '📦',
  psd: '🖌️',
}

function icone(ext?: string) {
  return (ext && ICONES[ext.toLowerCase()]) || '📁'
}

const IMG_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif']
const PDF_EXTS = ['pdf']
const CORTE_EXTS = ['studio3', 'studio', 'dxf']

function ehImagem(ext?: string) {
  return !!ext && IMG_EXTS.includes(ext.toLowerCase())
}
function ehPdf(ext?: string) {
  return !!ext && PDF_EXTS.includes(ext.toLowerCase())
}
function ehCorte(ext?: string) {
  return !!ext && CORTE_EXTS.includes(ext.toLowerCase())
}

type FiltroTipo = 'todos' | 'pdf' | 'imagem' | 'corte'

const FILTROS: { valor: FiltroTipo; label: string }[] = [
  { valor: 'todos', label: 'Todos' },
  { valor: 'pdf', label: '📄 PDF' },
  { valor: 'imagem', label: '🖼️ Imagens' },
  { valor: 'corte', label: '✂️ Corte' },
]

function passaNoFiltro(ext: string | undefined, filtro: FiltroTipo) {
  if (filtro === 'todos') return true
  if (filtro === 'pdf') return ehPdf(ext)
  if (filtro === 'imagem') return ehImagem(ext)
  if (filtro === 'corte') return ehCorte(ext)
  return true
}

function tamanhoLegivel(bytes?: number) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function numeroFormatado(n?: number) {
  return (n || 0).toLocaleString('pt-BR')
}

export default function HomePage() {
  const router = useRouter()
  const { user, token, logout } = useAuth()

  const [arquivosRecentes, setArquivosRecentes] = useState<Arquivo[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [onlineAgora, setOnlineAgora] = useState<number | null>(null)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [ehAdmin, setEhAdmin] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [baixando, setBaixando] = useState<string>('')

  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('')
  const [caminhoAtual, setCaminhoAtual] = useState<string>('')
  const [subpastas, setSubpastas] = useState<Subpasta[]>([])
  const [arquivosPasta, setArquivosPasta] = useState<Arquivo[]>([])
  const [carregandoPasta, setCarregandoPasta] = useState(false)

  // Navegação/menu novo
  const [bibliotecaAberta, setBibliotecaAberta] = useState(true)
  const [menuMobileAberto, setMenuMobileAberto] = useState(false)
  const [mostrandoTodasCategorias, setMostrandoTodasCategorias] = useState(false)
  const [buscaCategorias, setBuscaCategorias] = useState('')
  const [visualizacaoCategorias, setVisualizacaoCategorias] = useState<'grade' | 'lista'>('grade')
  const ITENS_POR_PAGINA = 50
  const [qtdVisivel, setQtdVisivel] = useState(ITENS_POR_PAGINA)

  const [busca, setBusca] = useState('')
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos')
  const [resultadoBusca, setResultadoBusca] = useState<Arquivo[] | null>(null)
  const [buscando, setBuscando] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Previas: mapa id -> url assinada (sem forcar download), e lightbox aberto
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [lightbox, setLightbox] = useState<{ url: string; nome: string; tipo: 'imagem' | 'pdf' } | null>(null)
  const [carregandoPreviewId, setCarregandoPreviewId] = useState<string>('')

  // Status de acesso: null = ainda verificando, 'pago' = liberado, outro = bloqueado
  const [statusAssinatura, setStatusAssinatura] = useState<string | null>(null)
  const [verificandoAcesso, setVerificandoAcesso] = useState(true)
  const [erroVerificacaoAcesso, setErroVerificacaoAcesso] = useState('')
  const [planoAtual, setPlanoAtual] = useState<string | null>(null)
  const [validoAteAtual, setValidoAteAtual] = useState<string | null>(null)

  const [painelAssinaturaAberto, setPainelAssinaturaAberto] = useState(false)
  const [meusComprovantes, setMeusComprovantes] = useState<
    { id: string; nome: string; mime: string; tamanho: number; enviadoEm: string }[]
  >([])
  const [carregandoComprovantes, setCarregandoComprovantes] = useState(false)
  const [enviandoComprovante, setEnviandoComprovante] = useState(false)
  const [erroComprovante, setErroComprovante] = useState('')

  useEffect(() => {
    useAuth.getState().hydrate()
    const t = setTimeout(() => {
      if (!useAuth.getState().token) router.push('/login')
    }, 1500)
    return () => clearTimeout(t)
  }, [router])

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

  const carregarCatalogo = useCallback(async () => {
    setErro('')
    try {
      const r = await catalog.home()
      setArquivosRecentes(r.data.arquivos || [])
      setStats(r.data.stats || null)
      setCategorias(r.data.categorias || [])
    } catch (e: any) {
      setErro(e.response?.data?.erro || 'Erro ao carregar o catálogo')
    } finally {
      setCarregando(false)
    }
  }, [])

  // Verifica o acesso primeiro (leve) - so carrega o catalogo pesado se liberado
  useEffect(() => {
    if (!token) return
    api
      .get('/api/me')
      .then((me) => {
        setEhAdmin(!!me.data.admin)
        setStatusAssinatura(me.data.statusAssinatura || 'pendente')
        setPlanoAtual(me.data.plano || null)
        setValidoAteAtual(me.data.validoAte || null)
        if (me.data.admin || me.data.statusAssinatura === 'pago') {
          carregarCatalogo()
        } else {
          setCarregando(false)
        }
      })
      .catch((e: any) => {
        // So trata como "pendente de aprovacao" quando o servidor de fato respondeu isso.
        // Qualquer outro erro (rede, servidor fora do ar, token invalido etc) mostra o erro real,
        // em vez de esconder tudo atras da mensagem generica de "acesso nao liberado".
        if (e.response) {
          setStatusAssinatura(e.response.data?.status || 'pendente')
        } else {
          setStatusAssinatura('erro')
          setErroVerificacaoAcesso(
            e.message === 'Network Error'
              ? 'Não foi possível conectar ao servidor. Verifique sua internet ou tente novamente em instantes.'
              : e.message || 'Erro desconhecido ao verificar o acesso'
          )
        }
        setCarregando(false)
      })
      .finally(() => setVerificandoAcesso(false))
  }, [token, carregarCatalogo])

  function navegarPara(categoria: string, caminho: string) {
    setBusca('')
    setResultadoBusca(null)
    setMostrandoTodasCategorias(false)
    setMenuMobileAberto(false)
    setQtdVisivel(ITENS_POR_PAGINA)
    setCategoriaAtiva(categoria)
    setCaminhoAtual(caminho)
    setCarregandoPasta(true)
    api
      .get('/api/catalogo/navegar', { params: { categoria, caminho } })
      .then((r) => {
        setSubpastas(r.data.subpastas || [])
        setArquivosPasta(r.data.arquivos || [])
      })
      .catch(() => {
        setSubpastas([])
        setArquivosPasta([])
      })
      .finally(() => setCarregandoPasta(false))
  }

  function voltarInicio() {
    setCategoriaAtiva('')
    setCaminhoAtual('')
    setSubpastas([])
    setArquivosPasta([])
    setBusca('')
    setResultadoBusca(null)
    setMostrandoTodasCategorias(false)
    setMenuMobileAberto(false)
  }

  function abrirTodasCategorias() {
    setCategoriaAtiva('')
    setCaminhoAtual('')
    setBusca('')
    setResultadoBusca(null)
    setMostrandoTodasCategorias(true)
    setMenuMobileAberto(false)
  }

  const segmentosCaminho = caminhoAtual ? caminhoAtual.split('/').filter(Boolean) : []

  function caminhoAteSegmento(indice: number) {
    return segmentosCaminho.slice(0, indice + 1).join('/')
  }

  const [excluindo, setExcluindo] = useState<string>('')

  async function excluirPastaAtual() {
    const nome = segmentosCaminho[segmentosCaminho.length - 1] || categoriaAtiva
    const aviso = caminhoAtual
      ? `Excluir a pasta "${nome}" e TUDO dentro dela? Essa ação não pode ser desfeita.`
      : `Excluir a categoria inteira "${categoriaAtiva}" e TODOS os arquivos dela? Essa ação não pode ser desfeita.`
    if (!window.confirm(aviso)) return

    setExcluindo('pasta')
    try {
      const r = await api.post('/admin/pasta/excluir', {
        categoria: categoriaAtiva,
        caminho: caminhoAtual,
      })
      if (r.data.categoriaRemovida) {
        voltarInicio()
      } else {
        // volta um nivel (para a pasta pai) dentro da mesma categoria
        const pai = segmentosCaminho.slice(0, -1).join('/')
        navegarPara(categoriaAtiva, pai)
      }
      carregarCatalogo()
    } catch (e: any) {
      setErro(e.response?.data?.erro || 'Erro ao excluir a pasta')
    } finally {
      setExcluindo('')
    }
  }

  async function excluirArquivoIndividual(a: Arquivo) {
    if (!window.confirm(`Excluir o arquivo "${a.nome}"? Essa ação não pode ser desfeita.`)) return
    setExcluindo(a.id)
    try {
      await api.post('/admin/arquivo/' + a.id + '/excluir', {})
      setArquivosPasta((prev) => prev.filter((x) => x.id !== a.id))
      setArquivosRecentes((prev) => prev.filter((x) => x.id !== a.id))
      setResultadoBusca((prev) => (prev ? prev.filter((x) => x.id !== a.id) : prev))
    } catch (e: any) {
      setErro(e.response?.data?.erro || 'Erro ao excluir o arquivo')
    } finally {
      setExcluindo('')
    }
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!busca.trim()) {
      setResultadoBusca(null)
      setBuscando(false)
      return
    }
    setCategoriaAtiva('')
    setCaminhoAtual('')
    setBuscando(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const r = await catalog.search(busca.trim().toLowerCase())
        setResultadoBusca(r.data.arquivos || [])
      } catch (e) {
        setResultadoBusca([])
      } finally {
        setBuscando(false)
      }
    }, 400)
  }, [busca])

  async function buscarPreview(id: string): Promise<string | null> {
    if (previews[id]) return previews[id]
    try {
      const r = await api.get('/api/catalogo/arquivo/' + id + '/preview')
      const url = r.data.url
      setPreviews((prev) => ({ ...prev, [id]: url }))
      return url
    } catch (e) {
      return null
    }
  }

  // Carrega miniaturas reais para os arquivos de imagem da lista atual (em paralelo, progressivo)
  function carregarMiniaturas(lista: Arquivo[]) {
    lista
      .filter((a) => ehImagem(a.extensao) && !previews[a.id])
      .forEach((a) => {
        api
          .get('/api/catalogo/arquivo/' + a.id + '/preview')
          .then((r) => setPreviews((prev) => ({ ...prev, [a.id]: r.data.url })))
          .catch(() => {})
      })
  }

  async function abrirPreviaImagem(a: Arquivo) {
    setCarregandoPreviewId(a.id)
    const url = await buscarPreview(a.id)
    setCarregandoPreviewId('')
    if (url) setLightbox({ url, nome: a.nome, tipo: 'imagem' })
  }

  async function abrirPreviaPdf(a: Arquivo) {
    setCarregandoPreviewId(a.id)
    const url = await buscarPreview(a.id)
    setCarregandoPreviewId('')
    if (url) setLightbox({ url, nome: a.nome, tipo: 'pdf' })
  }

  async function baixar(arq: Arquivo) {
    setBaixando(arq.id)
    try {
      const r = await catalog.download(arq.id)
      if (r.data.url) {
        window.open(r.data.url, '_blank')
      }
    } catch (e: any) {
      setErro(e.response?.data?.erro || 'Erro ao gerar o download')
    } finally {
      setBaixando('')
    }
  }

  function abrirPainelAssinatura() {
    setPainelAssinaturaAberto(true)
    setErroComprovante('')
    setCarregandoComprovantes(true)
    comprovantes
      .meus()
      .then((r) => setMeusComprovantes(r.data.comprovantes || []))
      .catch(() => setMeusComprovantes([]))
      .finally(() => setCarregandoComprovantes(false))
  }

  function lerArquivoComoBase64(arquivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader()
      leitor.onload = () => {
        const resultado = leitor.result as string
        // remove o prefixo "data:mime;base64,"
        const base64 = resultado.split(',')[1] || ''
        resolve(base64)
      }
      leitor.onerror = reject
      leitor.readAsDataURL(arquivo)
    })
  }

  async function enviarComprovante(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return

    if (arquivo.size > 8 * 1024 * 1024) {
      setErroComprovante('Arquivo muito grande (máximo 8 MB).')
      return
    }

    setEnviandoComprovante(true)
    setErroComprovante('')
    try {
      const base64 = await lerArquivoComoBase64(arquivo)
      await comprovantes.enviar(arquivo.name, arquivo.type || 'application/octet-stream', base64)
      const r = await comprovantes.meus()
      setMeusComprovantes(r.data.comprovantes || [])
    } catch (e: any) {
      setErroComprovante(e.response?.data?.erro || 'Erro ao enviar o comprovante')
    } finally {
      setEnviandoComprovante(false)
    }
  }

  function sair() {
    logout()
    router.push('/login')
  }

  useEffect(() => {
    setQtdVisivel(ITENS_POR_PAGINA)
  }, [filtroTipo, resultadoBusca, arquivosPasta, arquivosRecentes])

  const nomeUsuario = user?.email ? user.email.split('@')[0] : ''

  const mostrandoBusca = resultadoBusca !== null
  const dentroDeCategoria = !!categoriaAtiva && !mostrandoBusca

  const listaBase = mostrandoBusca ? resultadoBusca : dentroDeCategoria ? arquivosPasta : arquivosRecentes
  const listaArquivos = (listaBase || []).filter((a) => passaNoFiltro(a.extensao, filtroTipo))
  const listaVisivel = listaArquivos.slice(0, qtdVisivel)
  const temMaisParaCarregar = listaArquivos.length > qtdVisivel

  const categoriasFiltradas = categorias.filter((c) =>
    c.nome.toLowerCase().includes(buscaCategorias.trim().toLowerCase())
  )

  useEffect(() => {
    carregarMiniaturas(listaArquivos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listaArquivos])

  // Enquanto verifica o acesso, nao mostra nada pesado
  if (verificandoAcesso) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-muted text-sm">Carregando...</div>
      </div>
    )
  }

  // Erro tecnico de verdade (nao e regra de negocio) - mostra separado, com opcao de tentar de novo
  if (!ehAdmin && statusAssinatura === 'erro') {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-6">
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 rounded-2xl bg-pink/10 flex items-center justify-center text-3xl mx-auto mb-5">
            ⚠️
          </div>
          <h1 className="text-xl font-bold mb-2">Não foi possível verificar seu acesso</h1>
          <p className="text-sm text-muted mb-6">{erroVerificacaoAcesso}</p>
          <div className="flex flex-col gap-2 items-center">
            <button
              onClick={() => window.location.reload()}
              className="grad-btn text-white font-bold py-2.5 px-6 rounded-lg text-sm"
            >
              🔄 Tentar novamente
            </button>
            <button
              onClick={sair}
              className="text-sm text-muted hover:text-primary font-semibold mt-2"
            >
              🚪 Sair
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Acesso bloqueado: nao carrega nem mostra o catalogo
  if (!ehAdmin && statusAssinatura !== 'pago') {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-6">
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-3xl mx-auto mb-5">
            🔒
          </div>
          <h1 className="text-xl font-bold mb-2">Acesso ainda não liberado</h1>
          <p className="text-sm text-muted mb-6">
            Sua conta foi criada, mas o acesso ao A4 CLUB ainda não foi ativado.
            Entre em contato com o administrador para liberar sua assinatura.
          </p>
          <button
            onClick={sair}
            className="text-sm text-muted hover:text-primary font-semibold"
          >
            🚪 Sair
          </button>
        </div>
      </div>
    )
  }

  const conteudoMenu = (
    <>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-primary-2 flex items-center justify-center font-bold flex-shrink-0">
          A
        </div>
        <div>
          <div className="font-bold text-lg">
            A4<span className="text-primary-2">CLUB</span>
          </div>
          <div className="text-[10px] text-white/50 font-semibold tracking-wider">
            ARQUIVOS PREMIUM
          </div>
        </div>
      </div>

      <nav className="space-y-1 flex-1 overflow-y-auto">
        <button
          onClick={voltarInicio}
          className={
            'w-full text-left px-4 py-3 rounded-lg font-semibold text-sm transition ' +
            (!categoriaAtiva && !mostrandoBusca && !mostrandoTodasCategorias
              ? 'bg-primary text-white'
              : 'text-white/70 hover:bg-white/10')
          }
        >
          🏠 Início
        </button>

        <button
          onClick={() => setBibliotecaAberta((v) => !v)}
          className="w-full text-left px-4 py-3 rounded-lg font-semibold text-sm transition text-white/70 hover:bg-white/10 flex items-center justify-between"
        >
          <span>📚 Papelaria Personalizada</span>
          <span className={'transition-transform text-xs ' + (bibliotecaAberta ? 'rotate-90' : '')}>
            ▶
          </span>
        </button>
        {bibliotecaAberta && (
          <div className="pl-2 space-y-0.5">
            {categorias.map((c) => (
              <button
                key={c.nome}
                onClick={() => navegarPara(c.nome, '')}
                className={
                  'w-full text-left pl-4 pr-3 py-2 rounded-lg text-xs transition flex items-center justify-between ' +
                  (categoriaAtiva === c.nome
                    ? 'bg-primary text-white font-semibold'
                    : 'text-white/60 hover:bg-white/10')
                }
              >
                <span className="truncate">📂 {c.nome}</span>
                <span className="opacity-70 flex-shrink-0 ml-2">{c.total}</span>
              </button>
            ))}
          </div>
        )}

        <button
          onClick={abrirTodasCategorias}
          className={
            'w-full text-left px-4 py-3 rounded-lg font-semibold text-sm transition ' +
            (mostrandoTodasCategorias ? 'bg-primary text-white' : 'text-white/70 hover:bg-white/10')
          }
        >
          🗂️ Categorias
        </button>
      </nav>

      <div className="space-y-2 pt-6 border-t border-white/10">
        {!ehAdmin && (
          <button
            onClick={abrirPainelAssinatura}
            className="w-full text-left px-4 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10"
          >
            💳 Minha assinatura
          </button>
        )}
        {ehAdmin && (
          <button
            onClick={() => router.push('/admin')}
            className="w-full text-left px-4 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10"
          >
            ⚙️ Painel Admin
          </button>
        )}
        <button
          onClick={sair}
          className="w-full text-left px-4 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10"
        >
          🚪 Sair
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Sidebar fixa (desktop) */}
      <aside className="hidden lg:flex w-64 flex-col bg-sidebar text-white p-6">{conteudoMenu}</aside>

      {/* Barra superior mobile com botão de menu */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-sidebar text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary-2 flex items-center justify-center font-bold text-sm">
            A
          </div>
          <div className="font-bold text-sm">
            A4<span className="text-primary-2">CLUB</span>
          </div>
        </div>
        <button
          onClick={() => setMenuMobileAberto(true)}
          className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-lg"
          aria-label="Abrir menu"
        >
          ☰
        </button>
      </div>

      {/* Drawer mobile */}
      {menuMobileAberto && (
        <div className="lg:hidden fixed inset-0 z-40 flex" onClick={() => setMenuMobileAberto(false)}>
          <div className="absolute inset-0 bg-black/60" />
          <div
            className="relative w-72 max-w-[85vw] bg-sidebar text-white p-6 flex flex-col h-full overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setMenuMobileAberto(false)}
              className="self-end w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-sm mb-2"
              aria-label="Fechar menu"
            >
              ✕
            </button>
            {conteudoMenu}
          </div>
        </div>
      )}

      <main className="flex-1 p-6 sm:p-10 pt-20 lg:pt-10 max-w-6xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              Olá, <span className="text-primary">{nomeUsuario}</span>! 👋
            </h1>
            <p className="text-muted text-sm mt-1">
              Explore os arquivos do clube e baixe o que precisar.
            </p>
          </div>
          {ehAdmin && (
            <button
              onClick={() => router.push('/admin')}
              className="lg:hidden self-start px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold"
            >
              ⚙️ Admin
            </button>
          )}
        </div>

        {!mostrandoTodasCategorias && (
          <div className="flex items-center gap-3 bg-white border border-border rounded-xl px-5 py-4 mb-4 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition">
            <span className="text-lg">🔍</span>
            <input
              type="text"
              placeholder="Busque por nome do arquivo..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="flex-1 outline-none bg-transparent text-sm"
            />
            {busca && (
              <button onClick={() => setBusca('')} className="text-muted text-sm font-semibold">
                ✕
              </button>
            )}
          </div>
        )}

        {!mostrandoTodasCategorias && (
          <div className="flex items-center gap-2 flex-wrap mb-6">
            {FILTROS.map((f) => (
              <button
                key={f.valor}
                onClick={() => setFiltroTipo(f.valor)}
                className={
                  'px-3 py-1.5 rounded-full text-xs font-semibold border transition ' +
                  (filtroTipo === f.valor
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white border-border text-muted hover:border-primary/40')
                }
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {erro && (
          <div className="bg-pink/10 border border-pink text-pink px-4 py-3 rounded-lg text-sm mb-6">
            {erro}
          </div>
        )}

        {!dentroDeCategoria && !mostrandoBusca && !mostrandoTodasCategorias && stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
            <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg flex-shrink-0">
                📁
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold leading-tight">{numeroFormatado(stats.totalArquivos)}</div>
                <div className="text-[11px] text-muted leading-tight">Arquivos disponíveis</div>
              </div>
            </div>
            <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber/10 flex items-center justify-center text-lg flex-shrink-0">
                ⬇️
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold leading-tight">{numeroFormatado(stats.totalDownloads)}</div>
                <div className="text-[11px] text-muted leading-tight">Downloads realizados</div>
              </div>
            </div>
            <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-pink/10 flex items-center justify-center text-lg flex-shrink-0">
                🗂️
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold leading-tight">{numeroFormatado(stats.totalCategorias)}</div>
                <div className="text-[11px] text-muted leading-tight">Categorias</div>
              </div>
            </div>
            <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green/10 flex items-center justify-center text-lg flex-shrink-0">
                ✨
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold leading-tight">{numeroFormatado(stats.novosSemana)}</div>
                <div className="text-[11px] text-muted leading-tight">Novos esta semana</div>
              </div>
            </div>
            <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green/10 flex items-center justify-center text-lg flex-shrink-0 relative">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green"></span>
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold leading-tight">{onlineAgora ?? '—'}</div>
                <div className="text-[11px] text-muted leading-tight">Online agora</div>
              </div>
            </div>
          </div>
        )}

        {!dentroDeCategoria && !mostrandoBusca && !mostrandoTodasCategorias && categorias.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">Categorias</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {categorias.slice(0, 11).map((c) => (
                <button
                  key={c.nome}
                  onClick={() => navegarPara(c.nome, '')}
                  className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 hover:shadow-lg hover:border-primary/40 transition text-left"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl flex-shrink-0">
                    📁
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{c.nome}</div>
                    <div className="text-xs text-muted mt-0.5">{numeroFormatado(c.total)} arquivos</div>
                  </div>
                  <span className="text-primary text-sm font-semibold flex-shrink-0">›</span>
                </button>
              ))}
              <button
                onClick={abrirTodasCategorias}
                className="bg-white border border-dashed border-primary/40 rounded-2xl p-5 flex items-center gap-4 hover:shadow-lg hover:border-primary transition text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl flex-shrink-0">
                  🗂️
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-primary">Ver todas as categorias</div>
                  <div className="text-xs text-muted mt-0.5">Explore todas as categorias</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {mostrandoTodasCategorias && (
          <div>
            <div className="flex items-center gap-2 text-sm mb-4 flex-wrap">
              <button onClick={voltarInicio} className="text-muted hover:text-primary">
                Início
              </button>
              <span className="text-muted">/</span>
              <span className="font-bold text-primary">Categorias</span>
            </div>
            <h2 className="text-2xl font-bold mb-1">Todas as categorias</h2>
            <p className="text-muted text-sm mb-4">Explore os arquivos organizados por categoria.</p>

            <div className="flex items-center gap-3 bg-white border border-border rounded-xl px-5 py-4 mb-6">
              <span className="text-lg">🔍</span>
              <input
                type="text"
                placeholder="Buscar categoria..."
                value={buscaCategorias}
                onChange={(e) => setBuscaCategorias(e.target.value)}
                className="flex-1 outline-none bg-transparent text-sm"
              />
              <div className="flex items-center gap-1 border-l border-border pl-3 flex-shrink-0">
                <button
                  onClick={() => setVisualizacaoCategorias('grade')}
                  className={
                    'w-8 h-8 rounded-lg flex items-center justify-center text-sm ' +
                    (visualizacaoCategorias === 'grade' ? 'bg-primary text-white' : 'text-muted')
                  }
                  title="Ver em grade"
                >
                  ▦
                </button>
                <button
                  onClick={() => setVisualizacaoCategorias('lista')}
                  className={
                    'w-8 h-8 rounded-lg flex items-center justify-center text-sm ' +
                    (visualizacaoCategorias === 'lista' ? 'bg-primary text-white' : 'text-muted')
                  }
                  title="Ver em lista"
                >
                  ☰
                </button>
              </div>
            </div>

            {categoriasFiltradas.length === 0 ? (
              <div className="bg-white border border-border rounded-2xl p-10 text-center">
                <div className="text-4xl mb-3">🔍</div>
                <div className="font-bold mb-1">Nenhuma categoria encontrada</div>
                <p className="text-sm text-muted">Tente buscar por outro nome.</p>
              </div>
            ) : (
              <div
                className={
                  visualizacaoCategorias === 'grade'
                    ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
                    : 'space-y-2'
                }
              >
                {categoriasFiltradas.map((c) => (
                  <button
                    key={c.nome}
                    onClick={() => navegarPara(c.nome, '')}
                    className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 hover:shadow-lg hover:border-primary/40 transition text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl flex-shrink-0">
                      📁
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm truncate">{c.nome}</div>
                      <div className="text-xs text-muted mt-0.5">{numeroFormatado(c.total)} arquivos</div>
                    </div>
                    <span className="text-primary text-sm font-semibold flex-shrink-0">Abrir ›</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!mostrandoTodasCategorias && (
          <>
        {dentroDeCategoria && (
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div className="flex items-center gap-2 text-sm flex-wrap">
              <button onClick={voltarInicio} className="text-muted hover:text-primary">
                Início
              </button>
              <span className="text-muted">/</span>
              <button
                onClick={() => navegarPara(categoriaAtiva, '')}
                className={!caminhoAtual ? 'font-bold text-primary' : 'text-muted hover:text-primary'}
              >
                {categoriaAtiva}
              </button>
              {segmentosCaminho.map((seg, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span className="text-muted">/</span>
                  <button
                    onClick={() => navegarPara(categoriaAtiva, caminhoAteSegmento(i))}
                    className={
                      i === segmentosCaminho.length - 1
                        ? 'font-bold text-primary'
                        : 'text-muted hover:text-primary'
                    }
                  >
                    {seg}
                  </button>
                </span>
              ))}
            </div>
            {ehAdmin && (
              <button
                onClick={excluirPastaAtual}
                disabled={excluindo === 'pasta'}
                className="text-xs font-semibold text-pink hover:underline disabled:opacity-50"
              >
                {excluindo === 'pasta' ? 'Excluindo...' : '🗑 Excluir esta pasta'}
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">
            {mostrandoBusca
              ? buscando
                ? 'Buscando...'
                : `Resultados para "${busca}"`
              : dentroDeCategoria
              ? segmentosCaminho[segmentosCaminho.length - 1] || categoriaAtiva
              : 'Adicionados recentemente'}
          </h2>
        </div>

        {dentroDeCategoria && !carregandoPasta && subpastas.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
            {subpastas.map((p) => (
              <button
                key={p.caminho}
                onClick={() => navegarPara(categoriaAtiva, p.caminho)}
                className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 hover:shadow-lg hover:border-primary/40 transition text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl flex-shrink-0">
                  📁
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{p.nome}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {carregando || (dentroDeCategoria && carregandoPasta) || buscando ? (
          <div className="text-muted text-sm">Carregando...</div>
        ) : listaArquivos.length === 0 && (!dentroDeCategoria || subpastas.length === 0) ? (
          <div className="bg-white border border-border rounded-2xl p-10 text-center">
            <div className="text-4xl mb-3">🗂️</div>
            <div className="font-bold mb-1">
              {filtroTipo !== 'todos'
                ? 'Nenhum arquivo desse tipo aqui'
                : mostrandoBusca
                ? 'Nenhum arquivo encontrado'
                : 'Nada por aqui ainda'}
            </div>
            <p className="text-sm text-muted">
              {filtroTipo !== 'todos'
                ? 'Tente outro filtro ou volte para "Todos".'
                : mostrandoBusca
                ? 'Tente buscar por outro nome.'
                : 'Os arquivos aparecerão aqui após a importação.'}
            </p>
          </div>
        ) : listaVisivel.length > 0 ? (
          <div className="space-y-2">
            {listaVisivel.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-border rounded-xl px-4 py-3 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition"
              >
                {ehImagem(a.extensao) ? (
                  <button
                    onClick={() => abrirPreviaImagem(a)}
                    className="w-10 h-10 rounded-lg bg-bg flex-shrink-0 overflow-hidden relative group"
                    title="Ver prévia"
                  >
                    {previews[a.id] ? (
                      <img src={previews[a.id]} alt={a.nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-base">
                        {icone(a.extensao)}
                      </span>
                    )}
                    <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center text-white opacity-0 group-hover:opacity-100 text-sm">
                      🔍
                    </span>
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-bg flex items-center justify-center text-base flex-shrink-0">
                    {icone(a.extensao)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate" title={a.nome}>
                    {a.nome}
                  </div>
                  <div className="text-xs text-muted mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>
                      {(a.extensao || '').toUpperCase()}
                      {a.tamanho ? ' · ' + tamanhoLegivel(a.tamanho) : ''}
                    </span>
                    {a.categoria && !dentroDeCategoria && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                        {a.categoria}
                      </span>
                    )}
                    {a.importadoEm && (
                      <span className="text-muted">
                        · Adicionado em {new Date(a.importadoEm).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {ehPdf(a.extensao) && (
                    <button
                      onClick={() => abrirPreviaPdf(a)}
                      disabled={carregandoPreviewId === a.id}
                      className="w-9 h-9 rounded-lg border border-border text-sm font-bold disabled:opacity-50 flex items-center justify-center"
                      title="Ver prévia"
                    >
                      👁
                    </button>
                  )}
                  {ehAdmin && (
                    <button
                      onClick={() => excluirArquivoIndividual(a)}
                      disabled={excluindo === a.id}
                      className="w-9 h-9 rounded-lg border border-pink/30 text-pink text-sm disabled:opacity-50 flex items-center justify-center"
                      title="Excluir arquivo"
                    >
                      🗑
                    </button>
                  )}
                  <button
                    onClick={() => baixar(a)}
                    disabled={baixando === a.id}
                    className="grad-btn text-white text-xs font-bold py-2 px-4 rounded-lg transition disabled:opacity-50 whitespace-nowrap"
                  >
                    {baixando === a.id ? '...' : '⬇ Baixar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {temMaisParaCarregar && (
          <div className="flex justify-center mt-6">
            <button
              onClick={() => setQtdVisivel((v) => v + ITENS_POR_PAGINA)}
              className="px-6 py-2.5 rounded-lg border border-primary text-primary text-sm font-bold hover:bg-primary/5 transition"
            >
              Carregar mais ({listaArquivos.length - listaVisivel.length} restantes)
            </button>
          </div>
        )}
          </>
        )}
      </main>

      {/* Painel Minha assinatura */}
      {painelAssinaturaAberto && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-6"
          onClick={() => setPainelAssinaturaAberto(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="font-bold text-lg">💳 Minha assinatura</h2>
              <button
                onClick={() => setPainelAssinaturaAberto(false)}
                className="text-muted hover:text-text text-xl leading-none px-2"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="bg-bg rounded-xl p-4">
                <div className="text-xs text-muted mb-1">Status atual</div>
                <div className="font-bold text-lg">
                  {statusAssinatura === 'pago' && '🟢 Ativo'}
                  {statusAssinatura === 'vencido' && '⏰ Vencido'}
                  {statusAssinatura === 'suspenso' && '🟠 Suspenso'}
                  {statusAssinatura === 'bloqueado' && '🔴 Bloqueado'}
                  {statusAssinatura === 'pendente' && '🟡 Pendente'}
                </div>
                {validoAteAtual && (
                  <div className="text-sm text-muted mt-1">
                    {statusAssinatura === 'vencido' ? 'Venceu em ' : 'Válido até '}
                    {new Date(validoAteAtual).toLocaleDateString('pt-BR')}
                  </div>
                )}
                {planoAtual && (
                  <div className="text-xs text-muted mt-1">
                    Plano: {planoAtual.replace('_', ' ')}
                  </div>
                )}
              </div>

              <div>
                <div className="font-semibold text-sm mb-2">Enviar comprovante de pagamento</div>
                <p className="text-xs text-muted mb-3">
                  Envie o comprovante do PIX ou pagamento para o administrador liberar ou renovar seu acesso.
                  Aceita imagem ou PDF, até 8 MB.
                </p>
                <label className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold cursor-pointer">
                  {enviandoComprovante ? 'Enviando...' : '📎 Escolher arquivo'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={enviarComprovante}
                    disabled={enviandoComprovante}
                    className="hidden"
                  />
                </label>
                {erroComprovante && (
                  <div className="text-pink text-xs mt-2">{erroComprovante}</div>
                )}
              </div>

              <div>
                <div className="font-semibold text-sm mb-2">Comprovantes enviados (últimos 2 meses)</div>
                {carregandoComprovantes ? (
                  <div className="text-muted text-xs">Carregando...</div>
                ) : meusComprovantes.length === 0 ? (
                  <div className="text-muted text-xs">Nenhum comprovante enviado ainda.</div>
                ) : (
                  <div className="space-y-2">
                    {meusComprovantes.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between border border-border rounded-lg px-3 py-2 text-xs"
                      >
                        <span className="truncate">{c.nome}</span>
                        <span className="text-muted flex-shrink-0 ml-2">
                          {new Date(c.enviadoEm).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox de prévia */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-6"
          onClick={() => setLightbox(null)}
        >
          <div
            className="bg-white rounded-2xl overflow-hidden max-w-4xl w-full max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div className="font-semibold text-sm truncate">{lightbox.nome}</div>
              <button
                onClick={() => setLightbox(null)}
                className="text-muted hover:text-text text-xl leading-none px-2"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-bg flex items-center justify-center">
              {lightbox.tipo === 'imagem' ? (
                <img src={lightbox.url} alt={lightbox.nome} className="max-w-full max-h-[70vh] object-contain" />
              ) : (
                <iframe src={lightbox.url} className="w-full h-[70vh]" title={lightbox.nome} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
