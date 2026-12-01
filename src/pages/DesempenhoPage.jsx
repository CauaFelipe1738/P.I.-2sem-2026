import { useState } from 'react'
import { useAcademic } from '../contexts/AcademicContext.jsx'
import { useApiQuery } from '../hooks/useApiQuery.js'
import * as academicoService from '../services/academicoService.js'
import * as indicadoresService from '../services/indicadoresService.js'
import {
  CORTE_PRESENCA_PERCENTUAL,
  MESES_PERIODO_OPCOES,
  TIPOS_COMENTARIO,
} from '../utils/checklists.js'
import { formatarNota, formatarPercentual } from '../utils/academicMetrics.js'
import MetricCard from '../components/ui/MetricCard.jsx'
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '../components/ui/StateViews.jsx'
import {
  ComparativoTurmasChart,
  DispersaoRegressaoChart,
  DistribuicaoRiscoPerfilChart,
  NotaAtualVsProjetadaChart,
} from '../components/charts/DataScienceCharts.jsx'

export default function DesempenhoPage() {
  const { cursoId, turmaId, disciplinaTurmaId, periodoId, periodos, setPeriodoId } = useAcademic()
  const [alunoFiltro, setAlunoFiltro] = useState({ turmaId: null, id: '' })
  const [mesPeriodo, setMesPeriodo] = useState('')
  const alunoId = alunoFiltro.turmaId === turmaId ? alunoFiltro.id : ''
  const temFiltrosAtivos = Boolean(periodoId || alunoId || mesPeriodo)

  function setAlunoId(id) {
    setAlunoFiltro({ turmaId, id })
  }

  function limparFiltros() {
    setPeriodoId(null)
    setAlunoFiltro({ turmaId, id: '' })
    setMesPeriodo('')
  }

  const alunosQuery = useApiQuery(
    (signal) => academicoService.listAlunosByTurma(turmaId, undefined, signal),
    [turmaId],
    { enabled: Boolean(turmaId) },
  )

  const indicadoresQuery = useApiQuery(
    (signal) =>
      indicadoresService.getIndicadoresDesempenho(
        {
          cursoId,
          turmaId,
          disciplinaTurmaId,
          periodoId: periodoId || undefined,
          alunoId: alunoId || undefined,
          periodo: mesPeriodo || undefined,
        },
        signal,
      ),
    [cursoId, turmaId, disciplinaTurmaId, periodoId, alunoId, mesPeriodo],
    { enabled: Boolean(cursoId) },
  )

  const analyticsQuery = useApiQuery(
    (signal) =>
      indicadoresService.getAnalyticsAvancado(
        {
          cursoId,
          periodoId: periodoId || undefined,
          periodo: mesPeriodo || undefined,
          alunoId: alunoId || undefined,
        },
        signal,
      ),
    [cursoId, periodoId, mesPeriodo, alunoId],
    { enabled: Boolean(cursoId) },
  )

  const alunos = Array.isArray(alunosQuery.data) ? alunosQuery.data : []
  const ind = indicadoresQuery.data
  const analytics = analyticsQuery.data
  const totalComentarios = Math.max(1, ind?.totalComentarios || 0)

  function exportarAlertasCsv() {
    const lista = analytics?.alunosEmRisco || []
    if (!lista.length) return
    const escapeCsv = (val) => `"${String(val ?? '').replaceAll('"', '""')}"`
    const header =
      'Aluno,Turma,Frequencia(%),MediaAtual,NotaProjetada,ProbabilidadeRisco(%),PerfilComportamental,Tendencia,NivelRisco,Score,Fatores,Recomendacao'
    const rows = lista.map((item) =>
      [
        escapeCsv(item.alunoNome),
        escapeCsv(item.turmaNome),
        item.taxaFrequencia ?? '',
        item.mediaPonderada ?? '',
        item.notaProjetada ?? '',
        item.probabilidadeRiscoPercentual ?? '',
        escapeCsv(item.perfilComportamental || ''),
        escapeCsv(item.tendenciaDesempenho || ''),
        item.nivelRisco,
        item.riskScore,
        escapeCsv((item.fatores || []).join(' | ')),
        escapeCsv(item.recomendacaoPedagogica || ''),
      ].join(','),
    )
    const blob = new Blob([`\uFEFF${[header, ...rows].join('\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `alertas_risco_edulytics_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Taxa de frequência média"
          value={formatarPercentual(ind?.taxaFrequenciaMedia)}
          badge="PRESENTE + ATRASO"
        />
        <MetricCard
          label={`Alunos abaixo de ${CORTE_PRESENCA_PERCENTUAL}%`}
          value={formatarPercentual(ind?.percentualAbaixoLimite)}
          badge="Corte oficial"
        />
        <MetricCard
          label="Média ponderada de notas"
          value={formatarNota(ind?.mediaNotasPonderada)}
          badge="Escala 0–10"
        />
        <MetricCard
          label="Precisam de acompanhamento"
          value={String(ind?.alertas?.length ?? 0)}
          badge={`${ind?.totalAulasRegistradas ?? 0} aulas`}
        />
      </section>

      <section className="rounded-xl border border-[#d9e1eb] bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">
            Período letivo
            <select
              aria-label="Período letivo"
              value={periodoId || ''}
              onChange={(e) => setPeriodoId(e.target.value ? Number(e.target.value) : null)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-normal"
            >
              <option value="">Todos os períodos</option>
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>{p.nomePeriodo}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Filtrar aluno
            <select
              value={alunoId}
              onChange={(e) => setAlunoId(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-normal"
            >
              <option value="">Todos os alunos</option>
              {alunos.map((a) => (
                <option key={a.alunoId} value={a.alunoId}>{a.nomeCompleto}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Filtrar mês/período
            <select
              aria-label="Filtrar mês/período"
              value={mesPeriodo}
              onChange={(e) => setMesPeriodo(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm font-normal"
            >
              <option value="">Todos os meses</option>
              {MESES_PERIODO_OPCOES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </label>
        </div>

        {temFiltrosAtivos && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            <span>
              Filtros aplicados
              {mesPeriodo ? ` · Mês: ${MESES_PERIODO_OPCOES.find((m) => m.value === mesPeriodo)?.label || mesPeriodo}` : ''}
              {periodoId ? ` · Período: ${periodos.find((p) => p.id === periodoId)?.nomePeriodo || periodoId}` : ''}
            </span>
            <button
              type="button"
              onClick={limparFiltros}
              className="font-semibold text-[#1767d2] hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </section>

      {indicadoresQuery.loading && <LoadingState label="Calculando indicadores de desempenho..." />}
      {indicadoresQuery.error && (
        <ErrorBanner error={indicadoresQuery.error} onRetry={indicadoresQuery.refetch} />
      )}

      {!indicadoresQuery.loading && !indicadoresQuery.error && ind && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-[#d9e1eb] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#10213a]">Observações pedagógicas por categoria</h2>
            <p className="mt-1 text-xs text-slate-500">
              Proporção em relação ao total de registros ({ind.totalComentarios ?? 0}).
            </p>
            <div className="mt-4 space-y-3">
              {TIPOS_COMENTARIO.map(({ value, label }) => {
                const count = ind.comentariosPorTipo?.[value] || 0
                const pct = ind.totalComentarios ? Math.round((count * 100) / totalComentarios) : 0
                return (
                  <div key={value} className="space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700">{label}</span>
                      <strong className="text-slate-900">{count} ({pct}%)</strong>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Observações em ${label}`}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 overflow-hidden rounded-full bg-slate-200"
                    >
                      <div className="h-full rounded-full bg-[#2875df]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="text-sm font-bold text-amber-950">Alunos que precisam de atenção</h2>
            <p className="mt-1 text-xs text-amber-900">
              Critério oficial: frequência abaixo de {CORTE_PRESENCA_PERCENTUAL}% ou registro pedagógico de atenção/negativo.
            </p>

            {ind.alertas?.length === 0 ? (
              <div className="mt-3">
                <EmptyState title="Nenhum alerta para os filtros atuais" />
              </div>
            ) : (
              <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
                {ind.alertas.map((alerta) => {
                  const taxaVal = typeof alerta.taxaFrequencia === 'number' ? alerta.taxaFrequencia : 0
                  const abaixoCorte = typeof alerta.taxaFrequencia === 'number' && alerta.taxaFrequencia < CORTE_PRESENCA_PERCENTUAL
                  return (
                    <article key={alerta.alunoId} className="space-y-2 rounded-lg bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-sm text-slate-900">{alerta.alunoNome}</strong>
                          <p className="text-xs text-slate-600">
                            Frequência: {formatarPercentual(alerta.taxaFrequencia)} ·{' '}
                            {alerta.dificuldadesRegistradas} ocorrência(s) de atenção
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAlunoId(String(alerta.alunoId))}
                          className="text-xs font-semibold text-[#1767d2] hover:underline"
                        >
                          Filtrar aluno
                        </button>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`Frequência de ${alerta.alunoNome} frente ao corte de ${CORTE_PRESENCA_PERCENTUAL}%`}
                        aria-valuenow={taxaVal}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 overflow-hidden rounded-full bg-slate-100"
                      >
                        <div
                          className={`h-full rounded-full ${abaixoCorte ? 'bg-rose-500' : 'bg-amber-500'}`}
                          style={{ width: `${Math.min(100, taxaVal)}%` }}
                        />
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {analytics && (
        <section className="space-y-4 rounded-xl border border-[#d9e1eb] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#10213a]">
                Análise Estatística & Predição de Comportamento/Desempenho (Ciência de Dados)
              </h2>
              <p className="text-xs text-slate-500">
                Correlação de Pearson, Regressão Linear OLS (nota projetada), perfil comportamental e probabilidade logística de risco via{' '}
                <code>GET /api/v1/indicadores/analytics</code>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-800">
                Pearson (Freq × Nota):{' '}
                {analytics.correlacaoFrequenciaNota !== null && analytics.correlacaoFrequenciaNota !== undefined
                  ? analytics.correlacaoFrequenciaNota.toFixed(2)
                  : 'N/D'}
              </span>
              {analytics.regressaoLinear?.rQuadrado !== null && analytics.regressaoLinear?.rQuadrado !== undefined && (
                <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-800">
                  R² OLS: {analytics.regressaoLinear.rQuadrado.toFixed(2)}
                </span>
              )}
              <StatusBadge value="ALTO" label={`Alto: ${analytics.distribuicaoRisco?.ALTO ?? 0}`} />
              <StatusBadge value="MEDIO" label={`Médio: ${analytics.distribuicaoRisco?.MEDIO ?? 0}`} />
              <StatusBadge value="BAIXO" label={`Baixo: ${analytics.distribuicaoRisco?.BAIXO ?? 0}`} />
            </div>
          </div>

          {analytics.regressaoLinear?.equacao && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-950">
              <strong>Modelo Preditivo Linear (OLS):</strong>{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-indigo-800">
                {analytics.regressaoLinear.equacao}
              </code>{' '}
              — projeta a nota esperada combinada ao histórico avaliativo e sinais comportamentais.
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <DispersaoRegressaoChart
              alunos={analytics.alunosEmRisco || []}
              regressao={analytics.regressaoLinear}
              correlacao={analytics.correlacaoFrequenciaNota}
              cortePresenca={analytics.cortePresencaPercentual ?? CORTE_PRESENCA_PERCENTUAL}
              onSelectAluno={(id) => {
                if (alunos.some((a) => String(a.alunoId) === String(id))) {
                  setAlunoId(id)
                }
              }}
            />
            <DistribuicaoRiscoPerfilChart
              distribuicaoRisco={analytics.distribuicaoRisco}
              alunos={analytics.alunosEmRisco || []}
            />
            <NotaAtualVsProjetadaChart
              alunos={analytics.alunosEmRisco || []}
              onSelectAluno={(id) => {
                if (alunos.some((a) => String(a.alunoId) === String(id))) {
                  setAlunoId(id)
                }
              }}
            />
            <ComparativoTurmasChart
              resumoPorTurma={analytics.resumoPorTurma || []}
              cortePresenca={analytics.cortePresencaPercentual ?? CORTE_PRESENCA_PERCENTUAL}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Comparativo por turma (corte {CORTE_PRESENCA_PERCENTUAL}%)
              </h3>
              {analytics.resumoPorTurma?.length === 0 ? (
                <EmptyState title="Sem dados por turma para o curso selecionado" />
              ) : (
                <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {analytics.resumoPorTurma.map((t) => {
                    const taxa = typeof t.taxaFrequenciaMedia === 'number' ? t.taxaFrequenciaMedia : 0
                    return (
                      <article key={t.turmaId} className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-sm text-[#10213a]">{t.turmaNome}</strong>
                          <span className="text-slate-600">
                            {t.totalAlunos} aluno(s) · Média {formatarNota(t.mediaNotasPonderada)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>Frequência média: {formatarPercentual(t.taxaFrequenciaMedia)}</span>
                          <span>Abaixo de 75%: {formatarPercentual(t.percentualAbaixo75)}</span>
                          {t.taxaAderenciaAulas !== null && t.taxaAderenciaAulas !== undefined && (
                            <span>Aderência de aulas: {formatarPercentual(t.taxaAderenciaAulas)}</span>
                          )}
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Frequência da turma ${t.turmaNome}`}
                          aria-valuenow={taxa}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                        >
                          <div
                            className={`h-full rounded-full ${taxa < CORTE_PRESENCA_PERCENTUAL ? 'bg-rose-500' : 'bg-[#2875df]'}`}
                            style={{ width: `${Math.min(100, taxa)}%` }}
                          />
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Priorização de acompanhamento (Score 0–100)
                </h3>
                {analytics.alunosEmRisco?.length > 0 && (
                  <button
                    type="button"
                    onClick={exportarAlertasCsv}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Exportar alertas CSV
                  </button>
                )}
              </div>
              {analytics.alunosEmRisco?.length === 0 ? (
                <EmptyState title="Nenhum estudante avaliado para risco" />
              ) : (
                <div className="max-h-80 space-y-2 overflow-auto pr-1">
                  {analytics.alunosEmRisco.map((item) => (
                    <article key={`${item.turmaNome}-${item.alunoId}`} className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-sm text-[#10213a]">{item.alunoNome}</strong>
                          <span className="ml-2 text-[11px] text-slate-500">{item.turmaNome}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-700">Score {item.riskScore}/100</span>
                          <StatusBadge value={item.nivelRisco} />
                        </div>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`Score de risco de ${item.alunoNome}`}
                        aria-valuenow={item.riskScore}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-1.5 overflow-hidden rounded-full bg-slate-100"
                      >
                        <div
                          className={`h-full rounded-full ${
                            item.nivelRisco === 'ALTO'
                              ? 'bg-rose-500'
                              : item.nivelRisco === 'MEDIO'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${item.riskScore}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span>
                          Nota atual: <strong>{formatarNota(item.mediaPonderada)}</strong> → Projetada:{' '}
                          <strong className="text-indigo-700">{formatarNota(item.notaProjetada)}</strong>
                        </span>
                        <span>
                          Prob. risco: <strong>{item.probabilidadeRiscoPercentual ?? 0}%</strong>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.perfilComportamental && (
                          <StatusBadge
                            value={item.perfilComportamental}
                            label={
                              item.perfilComportamental === 'DESENGAJAMENTO_PROGRESSIVO'
                                ? 'Desengajamento progressivo'
                                : item.perfilComportamental === 'OSCILANTE'
                                  ? 'Oscilante'
                                  : 'Engajado'
                            }
                          />
                        )}
                        {item.tendenciaDesempenho && (
                          <StatusBadge
                            value={item.tendenciaDesempenho}
                            label={`Tendência: ${item.tendenciaDesempenho}`}
                          />
                        )}
                      </div>
                      {item.fatores?.length > 0 ? (
                        <p className="text-[11px] text-slate-600">{item.fatores.join(' · ')}</p>
                      ) : (
                        <p className="text-[11px] text-emerald-700">Desempenho e frequência dentro da meta institucional.</p>
                      )}
                      {item.recomendacaoPedagogica && (
                        <p className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
                          <strong>Ação sugerida:</strong> {item.recomendacaoPedagogica}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
