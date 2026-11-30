import { useState } from 'react'
import { formatarNota, formatarPercentual } from '../../utils/academicMetrics.js'

const RISK_COLORS = {
  BAIXO: '#10b981',
  MEDIO: '#f59e0b',
  ALTO: '#f43f5e',
}

const RISK_LABELS = {
  BAIXO: 'Baixo risco',
  MEDIO: 'Médio risco',
  ALTO: 'Alto risco',
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val))
}

function clipRegressionLine(regressao) {
  if (!regressao || typeof regressao.inclinacao !== 'number' || typeof regressao.intercepto !== 'number') {
    return null
  }
  const slope = regressao.inclinacao
  const intercept = regressao.intercepto
  const points = []
  for (let x = 0; x <= 100; x += 5) {
    const y = slope * x + intercept
    points.push({ x, y: clamp(y, 0, 10) })
  }
  return points
}

/**
 * Gráfico de dispersão Frequência (%) × Nota Média (0–10) com reta OLS e corte de 75%.
 */
export function DispersaoRegressaoChart({
  alunos = [],
  regressao = null,
  correlacao = null,
  cortePresenca = 75,
  onSelectAluno,
}) {
  const [hovered, setHovered] = useState(null)

  const pontosValidos = alunos.filter(
    (a) => typeof a.taxaFrequencia === 'number' && typeof a.mediaPonderada === 'number',
  )

  const W = 540
  const H = 310
  const padL = 44
  const padR = 20
  const padT = 20
  const padB = 42
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const toX = (freq) => padL + (clamp(freq, 0, 100) / 100) * innerW
  const toY = (nota) => padT + innerH - (clamp(nota, 0, 10) / 10) * innerH

  const linePts = clipRegressionLine(regressao)
  const linePath = linePts
    ? linePts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.x).toFixed(1)},${toY(p.y).toFixed(1)}`).join(' ')
    : ''

  const corteX = toX(cortePresenca)
  const metaY = toY(7.0)

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/40 p-4">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#10213a]">
            Dispersão & Regressão Linear (Frequência × Nota)
          </h3>
          <p className="text-[11px] text-slate-500">
            Passe o cursor ou clique em um ponto para filtrar o estudante.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {typeof correlacao === 'number' && (
            <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-800">
              r = {correlacao.toFixed(2)}
            </span>
          )}
          {typeof regressao?.rQuadrado === 'number' && (
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800">
              R² = {regressao.rQuadrado.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      {pontosValidos.length === 0 ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-xs text-slate-500">
          Sem registros simultâneos de frequência e nota para o filtro atual.
        </div>
      ) : (
        <div className="relative rounded-lg border border-slate-200 bg-white p-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Gráfico de dispersão entre frequência percentual e média de notas com reta de regressão linear"
            className="h-auto w-full select-none"
          >
            {/* Área de atenção (< 75% frequência) */}
            <rect
              x={padL}
              y={padT}
              width={Math.max(0, corteX - padL)}
              height={innerH}
              fill="#fff1f2"
              opacity="0.55"
            />

            {/* Grades horizontais (notas 0, 2, 4, 6, 8, 10) */}
            {[0, 2, 4, 6, 8, 10].map((val) => {
              const y = toY(val)
              return (
                <g key={val}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {val}
                  </text>
                </g>
              )
            })}

            {/* Grades verticais (0%, 25%, 50%, 75%, 100%) */}
            {[0, 25, 50, 75, 100].map((pct) => {
              const x = toX(pct)
              return (
                <g key={pct}>
                  <line x1={x} y1={padT} x2={x} y2={padT + innerH} stroke="#e2e8f0" strokeWidth="1" />
                  <text x={x} y={H - padB + 16} textAnchor="middle" fontSize="10" fill="#64748b">
                    {pct}%
                  </text>
                </g>
              )
            })}

            {/* Eixos principais */}
            <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke="#94a3b8" strokeWidth="1.2" />
            <line x1={padL} y1={padT + innerH} x2={W - padR} y2={padT + innerH} stroke="#94a3b8" strokeWidth="1.2" />

            {/* Linha de corte 75% e meta nota 7.0 */}
            <line
              x1={corteX}
              y1={padT}
              x2={corteX}
              y2={padT + innerH}
              stroke="#e11d48"
              strokeWidth="1.3"
              strokeDasharray="4 4"
            />
            <text x={corteX - 4} y={padT + 12} textAnchor="end" fontSize="9.5" fontWeight="600" fill="#be123c">
              Corte {cortePresenca}%
            </text>

            <line
              x1={padL}
              y1={metaY}
              x2={W - padR}
              y2={metaY}
              stroke="#2563eb"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={padL + 4} y={metaY - 4} fontSize="9.5" fontWeight="600" fill="#1d4ed8">
              Meta 7,0
            </text>

            {/* Reta OLS */}
            {linePath && (
              <path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="2.4" strokeLinecap="round" />
            )}

            {/* Pontos dos estudantes */}
            {pontosValidos.map((aluno) => {
              const cx = toX(aluno.taxaFrequencia)
              const cy = toY(aluno.mediaPonderada)
              const isHover = hovered?.alunoId === aluno.alunoId && hovered?.turmaNome === aluno.turmaNome
              const fill = RISK_COLORS[aluno.nivelRisco] || '#2875df'
              return (
                <g
                  key={`${aluno.turmaNome}-${aluno.alunoId}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(aluno)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectAluno?.(String(aluno.alunoId))}
                >
                  {isHover && (
                    <circle cx={cx} cy={cy} r="10" fill={fill} opacity="0.22" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHover ? 6.5 : 5.2}
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth="1.6"
                  />
                </g>
              )
            })}

            {/* Rótulos dos eixos */}
            <text x={padL + innerW / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#475569">
              Frequência (%)
            </text>
            <text
              x={14}
              y={padT + innerH / 2}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="#475569"
              transform={`rotate(-90 14 ${padT + innerH / 2})`}
            >
              Média (0–10)
            </text>
          </svg>

          {/* Legenda */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              {Object.entries(RISK_LABELS).map(([key, label]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: RISK_COLORS[key] }} />
                  {label}
                </span>
              ))}
              {linePath && (
                <span className="inline-flex items-center gap-1.5 font-medium text-indigo-700">
                  <span className="inline-block h-0.5 w-4 bg-indigo-600" />
                  Reta OLS
                </span>
              )}
            </div>
            <span>{pontosValidos.length} aluno(s)</span>
          </div>

          {/* Card de inspeção dinâmica ao passar o mouse */}
          {hovered && (
            <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] text-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>
                  {hovered.alunoNome} ({hovered.turmaNome})
                </strong>
                <span className="font-semibold" style={{ color: RISK_COLORS[hovered.nivelRisco] }}>
                  {RISK_LABELS[hovered.nivelRisco] || hovered.nivelRisco} · Score {hovered.riskScore}/100
                </span>
              </div>
              <p className="mt-0.5 text-slate-600">
                Frequência: <strong>{formatarPercentual(hovered.taxaFrequencia)}</strong> · Nota atual:{' '}
                <strong>{formatarNota(hovered.mediaPonderada)}</strong> → Projetada:{' '}
                <strong className="text-indigo-700">{formatarNota(hovered.notaProjetada)}</strong> · Prob. risco:{' '}
                <strong>{hovered.probabilidadeRiscoPercentual ?? 0}%</strong>
              </p>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

/**
 * Gráfico de rosca para Distribuição de Risco + barras de Perfil Comportamental e Tendência.
 */
export function DistribuicaoRiscoPerfilChart({ distribuicaoRisco = {}, alunos = [] }) {
  const baixo = distribuicaoRisco?.BAIXO ?? 0
  const medio = distribuicaoRisco?.MEDIO ?? 0
  const alto = distribuicaoRisco?.ALTO ?? 0
  const total = baixo + medio + alto

  const radius = 52
  const strokeW = 20
  const circumference = 2 * Math.PI * radius
  const slices = [
    { key: 'BAIXO', label: 'Baixo risco', count: baixo, color: RISK_COLORS.BAIXO },
    { key: 'MEDIO', label: 'Médio risco', count: medio, color: RISK_COLORS.MEDIO },
    { key: 'ALTO', label: 'Alto risco', count: alto, color: RISK_COLORS.ALTO },
  ]

  let cumulativeOffset = 0
  const segments = slices.map((s) => {
    const len = total > 0 ? (s.count / total) * circumference : 0
    const seg = { ...s, len, offset: cumulativeOffset }
    cumulativeOffset += len
    return seg
  })

  const perfis = [
    {
      key: 'ENGAJADO',
      label: 'Engajado',
      color: 'bg-emerald-500',
      count: alunos.filter((a) => a.perfilComportamental === 'ENGAJADO').length,
    },
    {
      key: 'OSCILANTE',
      label: 'Oscilante',
      color: 'bg-amber-500',
      count: alunos.filter((a) => a.perfilComportamental === 'OSCILANTE').length,
    },
    {
      key: 'DESENGAJAMENTO_PROGRESSIVO',
      label: 'Desengajamento progressivo',
      color: 'bg-rose-500',
      count: alunos.filter((a) => a.perfilComportamental === 'DESENGAJAMENTO_PROGRESSIVO').length,
    },
  ]

  const tendencias = [
    { key: 'ALTA', label: 'Em alta', color: 'bg-emerald-500', count: alunos.filter((a) => a.tendenciaDesempenho === 'ALTA').length },
    { key: 'ESTAVEL', label: 'Estável', color: 'bg-sky-500', count: alunos.filter((a) => a.tendenciaDesempenho === 'ESTAVEL').length },
    { key: 'QUEDA', label: 'Em queda', color: 'bg-rose-500', count: alunos.filter((a) => a.tendenciaDesempenho === 'QUEDA').length },
  ]

  const totalAlunosPerfis = Math.max(1, alunos.length)

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/40 p-4">
      <h3 className="text-sm font-bold text-[#10213a]">
        Distribuição de Risco, Comportamento & Tendência
      </h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Classificação combinada de risco evasivo, perfil comportamental e evolução das notas.
      </p>

      <div className="grid flex-1 gap-4 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-[160px_1fr] sm:items-center">
        {/* Donut SVG */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 140 140"
            role="img"
            aria-label="Gráfico de rosca com distribuição de risco dos estudantes"
            className="size-36"
          >
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={strokeW}
            />
            {total > 0 &&
              segments.map((seg) =>
                seg.len > 0 ? (
                  <circle
                    key={seg.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeW}
                    strokeDasharray={`${seg.len} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                    transform="rotate(-90 70 70)"
                  />
                ) : null,
              )}
            <text x="70" y="66" textAnchor="middle" fontSize="22" fontWeight="700" fill="#10213a">
              {total}
            </text>
            <text x="70" y="82" textAnchor="middle" fontSize="10" fill="#64748b">
              estudante(s)
            </text>
          </svg>

          <div className="mt-1 w-full space-y-1 text-[11px]">
            {slices.map((s) => {
              const pct = total > 0 ? Math.round((s.count * 100) / total) : 0
              return (
                <div key={s.key} className="flex items-center justify-between text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <strong>
                    {s.count} ({pct}%)
                  </strong>
                </div>
              )
            })}
          </div>
        </div>

        {/* Perfis comportamentais + Tendências */}
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Perfis comportamentais
            </p>
            <div className="space-y-2 text-xs">
              {perfis.map((p) => {
                const pct = alunos.length > 0 ? Math.round((p.count * 100) / totalAlunosPerfis) : 0
                return (
                  <div key={p.key}>
                    <div className="mb-0.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700">{p.label}</span>
                      <span className="font-semibold text-slate-900">
                        {p.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${p.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tendência cronológica das notas
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              {tendencias.map((t) => (
                <div key={t.key} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">{t.label}</span>
                  <strong className="mt-0.5 block text-base text-[#10213a]">{t.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

/**
 * Gráfico comparativo horizontal entre Nota Atual e Nota Projetada pelos modelos de DS.
 */
export function NotaAtualVsProjetadaChart({ alunos = [], onSelectAluno }) {
  const [mostrarTodos, setMostrarTodos] = useState(false)
  const ordenados = alunos.filter(
    (a) => typeof a.mediaPonderada === 'number' || typeof a.notaProjetada === 'number',
  )
  const visiveis = mostrarTodos ? ordenados : ordenados.slice(0, 10)

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#10213a]">
            Nota Atual vs. Nota Projetada (Top Prioridade)
          </h3>
          <p className="text-[11px] text-slate-500">
            Comparação entre média ponderada atual (barra cinza) e projeção preditiva (marcador azul/âmbar/rosa).
          </p>
        </div>
        {ordenados.length > 10 && (
          <button
            type="button"
            onClick={() => setMostrarTodos((prev) => !prev)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            {mostrarTodos ? 'Mostrar top 10' : `Ver todos (${ordenados.length})`}
          </button>
        )}
      </div>

      {visiveis.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-xs text-slate-500">
          Sem avaliações lançadas para projetar notas neste filtro.
        </div>
      ) : (
        <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
          {visiveis.map((a) => {
            const atual = typeof a.mediaPonderada === 'number' ? clamp(a.mediaPonderada, 0, 10) : 0
            const proj = typeof a.notaProjetada === 'number' ? clamp(a.notaProjetada, 0, 10) : atual
            const delta = typeof a.notaProjetada === 'number' && typeof a.mediaPonderada === 'number'
              ? Math.round((a.notaProjetada - a.mediaPonderada) * 10) / 10
              : 0
            const corProj = RISK_COLORS[a.nivelRisco] || '#4f46e5'
            return (
              <button
                key={`${a.turmaNome}-${a.alunoId}`}
                type="button"
                onClick={() => onSelectAluno?.(String(a.alunoId))}
                className="block w-full rounded-lg p-1.5 text-left transition hover:bg-slate-50"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-[#10213a]">
                    {a.alunoNome}{' '}
                    <span className="font-normal text-slate-500">({a.turmaNome})</span>
                  </span>
                  <span className="text-[11px] text-slate-600">
                    {formatarNota(a.mediaPonderada)} →{' '}
                    <strong style={{ color: corProj }}>{formatarNota(a.notaProjetada)}</strong>{' '}
                    <span className={delta < 0 ? 'text-rose-600' : delta > 0 ? 'text-emerald-700' : 'text-slate-500'}>
                      ({delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)})
                    </span>
                  </span>
                </div>
                <div className="relative h-3 rounded-full bg-slate-100">
                  {/* Linha de meta 7.0 */}
                  <div
                    className="absolute inset-y-0 z-10 w-0.5 bg-blue-400/70"
                    style={{ left: '70%' }}
                    title="Meta 7,0"
                  />
                  {/* Barra nota atual */}
                  <div
                    className="h-full rounded-full bg-slate-300"
                    style={{ width: `${atual * 10}%` }}
                  />
                  {/* Marcador nota projetada */}
                  <div
                    className="absolute top-1/2 z-20 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-xs"
                    style={{ left: `${proj * 10}%`, backgroundColor: corProj }}
                    title={`Projetada: ${formatarNota(a.notaProjetada)}`}
                  />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </article>
  )
}

/**
 * Gráfico de barras agrupadas por turma (Frequência Média % e Nota Média × 10).
 */
export function ComparativoTurmasChart({ resumoPorTurma = [], cortePresenca = 75 }) {
  const [hoveredTurma, setHoveredTurma] = useState(null)

  const W = 520
  const H = 260
  const padL = 42
  const padR = 16
  const padT = 22
  const padB = 46
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const toY = (pct) => padT + innerH - (clamp(pct, 0, 100) / 100) * innerH
  const corteY = toY(cortePresenca)

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/40 p-4">
      <h3 className="text-sm font-bold text-[#10213a]">
        Comparativo Visual entre Turmas
      </h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Frequência média (%) versus média de notas convertida para escala 0–100, frente ao corte de {cortePresenca}%.
      </p>

      {resumoPorTurma.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-xs text-slate-500">
          Sem turmas com lançamentos para comparar neste filtro.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Gráfico de barras comparando frequência e notas médias entre turmas"
            className="h-auto w-full select-none"
          >
            {[0, 25, 50, 75, 100].map((v) => {
              const y = toY(v)
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {v}%
                  </text>
                </g>
              )
            })}

            <line
              x1={padL}
              y1={corteY}
              x2={W - padR}
              y2={corteY}
              stroke="#e11d48"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={W - padR - 4} y={corteY - 4} textAnchor="end" fontSize="9.5" fontWeight="600" fill="#be123c">
              Corte {cortePresenca}%
            </text>

            {resumoPorTurma.map((t, idx) => {
              const slotW = innerW / resumoPorTurma.length
              const centerX = padL + slotW * idx + slotW / 2
              const barW = Math.min(34, Math.max(18, slotW * 0.24))
              const freq = typeof t.taxaFrequenciaMedia === 'number' ? t.taxaFrequenciaMedia : 0
              const notaEscala = typeof t.mediaNotasPonderada === 'number' ? t.mediaNotasPonderada * 10 : 0
              const freqY = toY(freq)
              const notaY = toY(notaEscala)

              return (
                <g
                  key={t.turmaId}
                  onMouseEnter={() => setHoveredTurma(t)}
                  onMouseLeave={() => setHoveredTurma(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={centerX - barW - 3}
                    y={freqY}
                    width={barW}
                    height={Math.max(2, padT + innerH - freqY)}
                    rx="4"
                    fill={freq < cortePresenca ? '#f43f5e' : '#2875df'}
                  />
                  <text
                    x={centerX - barW / 2 - 3}
                    y={Math.max(padT + 10, freqY - 4)}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#1e293b"
                  >
                    {t.taxaFrequenciaMedia !== null ? `${freq}%` : '—'}
                  </text>

                  <rect
                    x={centerX + 3}
                    y={notaY}
                    width={barW}
                    height={Math.max(2, padT + innerH - notaY)}
                    rx="4"
                    fill="#10b981"
                  />
                  <text
                    x={centerX + 3 + barW / 2}
                    y={Math.max(padT + 10, notaY - 4)}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#065f46"
                  >
                    {typeof t.mediaNotasPonderada === 'number' ? t.mediaNotasPonderada.toFixed(1) : '—'}
                  </text>

                  <text
                    x={centerX}
                    y={H - padB + 16}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#10213a"
                  >
                    {t.turmaNome}
                  </text>
                  <text x={centerX} y={H - padB + 29} textAnchor="middle" fontSize="9.5" fill="#64748b">
                    {t.totalAlunos} aluno(s)
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2 text-[11px] text-slate-600">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-[#2875df]" />
                Frequência média (%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-emerald-500" />
                Média de notas (0–10)
              </span>
            </div>
            {hoveredTurma && (
              <span className="font-medium text-slate-800">
                {hoveredTurma.turmaNome}: Aderência{' '}
                {hoveredTurma.taxaAderenciaAulas !== null && hoveredTurma.taxaAderenciaAulas !== undefined
                  ? `${hoveredTurma.taxaAderenciaAulas}%`
                  : 'N/D'}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
