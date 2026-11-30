# Normalização (3FN), Recursos Avançados e Consultas SQL — EDULYTICS

> Documentação complementar à [Modelagem de Dados](./plano/01-modelo-dados.md) e ao [Dicionário de Dados LGPD](./DICIONARIO_DADOS_LGPD.md), cobrindo explicitamente os critérios **5 (MLD)**, **6 (Normalização até 3FN)**, **8 (DQL/DML)** e **9 (Views/Functions/Procedures)** da Rubrica de Banco de Dados (`#8`) e o requisito de armazenamento do Projeto Integrador II.

---

## 1. Validação Formal de Normalização (1FN, 2FN e 3FN)

| Tabela | 1ª Forma Normal (1FN) | 2ª Forma Normal (2FN) | 3ª Forma Normal (3FN) & Justificativa |
| --- | --- | --- | --- |
| `usuario` | Atributos atômicos (`email`, `senha_hash`, `nome_completo`, `cargo`, `ativo`) e PK `id`. | Chave simples `id`; todos os atributos dependem integralmente da PK. | Sem dependências transitivas; `cargo` e `perfil_id` vinculam papéis sem duplicar dados pessoais. |
| `professor` / `aluno` | Campos atômicos; identificadores `usuario_id`, `matricula`. | PK simples `id`. | Dados acadêmicos específicos de docente (`formacao`) e estudante (`matricula`, `data_ingresso`) isolados de `usuario`. |
| `curso`, `periodo`, `disciplina` | Sem grupos repetitivos. | PK simples `id`. | Entidades independentes de catálogo, eliminando repetição de nome/carga horária em `turma` ou `aula`. |
| `turma` | Atributos atômicos (`nome_turma`, `turno`, `status`). | PK simples `id`. | Referencia `curso_id` e `periodo_id` apenas por FKs, sem copiar nome do curso ou datas do período. |
| `disciplina_turma` / `professor_disciplina_turma` | Tabelas associativas decompondo relações `N:N`. | Sem atributos parciais; FK dupla aponta às entidades pai. | Evita listas multivaloradas em `turma` ou `disciplina`. |
| `matricula` | Registro atômico por vínculo aluno-turma. | PK simples `id`. | Isola ciclo de vida (`ATIVA`, `TRANCADA`, `CONCLUIDA`, `CANCELADA`) da tabela `aluno`. |
| `aula` | Data, horários e conteúdo atômicos. | PK simples `id`. | Referencia `disciplina_turma_id` e `professor_id` sem replicar nomes. |
| `frequencia` | `checklist_aula` serializado em string JSON apenas para itens dinâmicos de checklist pedagógico (decisão de escopo v1 documentada). | PK simples `id` + `UNIQUE (aula_id, aluno_id)`. | Nota: `presente` é derivado de `status_presenca` como atributo calculado materializado de leitura rápida, mantido sincronizado exclusivamente pelo método de domínio `Frequencia.aplicarStatus`. |
| `avaliacao` & `aluno_avaliacao` | Atributos atômicos (`valor_total`, `peso`, `nota`). | PK simples `id` + `UNIQUE (avaliacao_id, aluno_id)`. | Metadados (`peso`, `valor_total`) ficam em `avaliacao`, evitando repetição para cada aluno em `aluno_avaliacao`. |
| `comentario` & `plano_acompanhamento` | Textos e timestamps atômicos; flag booleana `visivel_aluno`. | PK simples `id`. | Relacionam `aluno_id`, `professor_id` e opcionalmente `disciplina_turma_id` sem duplicar nomes. |
| `auditoria` | Registro imutável por evento (`tabela_modificada`, `operacao`, `data_hora`). | PK simples `id`. | Snapshots JSON preservam histórico temporal (audit log), não constituindo redundância operacional. |

---

## 2. Evolução do Schema (Migrações Flyway `V1`–`V4`)

1. **[`V1__schema_inicial.sql`](../backend_spring/src/main/resources/db/migration/V1__schema_inicial.sql)**: tabelas base, FKs, `UNIQUE`, `CHECK (valor_total > 0, peso > 0, nota >= 0)` e índices iniciais.
2. **[`V2__extensoes_v1_e_planos.sql`](../backend_spring/src/main/resources/db/migration/V2__extensoes_v1_e_planos.sql)**: 4 status de frequência (`status_presenca`), `visivel_aluno` (default `FALSE`), tabela `plano_acompanhamento` com `ck_plano_prazo`, e índices compostos.
3. **[`V3__cascade_aula_e_avaliacao_dependentes.sql`](../backend_spring/src/main/resources/db/migration/V3__cascade_aula_e_avaliacao_dependentes.sql)**: `ON DELETE CASCADE` nas FKs `fk_frequencia_aula` e `fk_aa_avaliacao` (`#139`).
4. **[`V4__constraints_e_views_academicas.sql`](../backend_spring/src/main/resources/db/migration/V4__constraints_e_views_academicas.sql)**: constraints `ck_periodo_datas`, `ck_aula_horarios`, `ck_frequencia_falta_justificada` (`#133`), `ck_comentario_saude_lgpd` (`#136`), índices (`status_presenca`, `periodo_id`, `tipo`) e Views `vw_frequencia_alunos` / `vw_desempenho_turmas`.

---

## 3. Recursos Avançados (Views, Functions e Procedures)

- **Views SQL (`V4`)**:
  - `vw_frequencia_alunos`: calcula `total_registros`, `total_presencas` (`PRESENTE` + `ATRASO`), `total_faltas`, `taxa_frequencia` e o sinalizador booleano `abaixo_corte_75`.
  - `vw_desempenho_turmas`: agrega sem multiplicação cartesiana `total_alunos_ativos`, `total_aulas_realizadas`, `taxa_frequencia_media` e `media_ponderada` por turma.
- **Funções e Procedures PL/pgSQL** ([`infra/database/04_funcoes_e_procedures_postgres.sql`](../infra/database/04_funcoes_e_procedures_postgres.sql)):
  - `fn_calcular_frequencia_aluno(p_aluno_id, p_disciplina_turma_id)`
  - `sp_registrar_auditoria(p_usuario_id, p_tabela, p_operacao, p_anterior, p_novo, p_ip)`
  - `sp_anonimizar_alunos_inativos(p_dias_inatividade)` (`infra/database/04_funcoes_e_procedures_postgres.sql`, `#247`)
- **Índices Compostos de Analytics (Flyway `V5`, `#245`)**:
  - `idx_frequencia_aluno_aula`, `idx_aa_aluno_avaliacao`, `idx_aula_dt_status_data`, `idx_matricula_turma_status`, `idx_comentario_aluno_classificacao` (`V5__indices_compostos_analytics.sql`).

---

## 4. Consultas SQL Documentadas (DQL / DML)

```sql
-- 1. Consultar alunos abaixo do corte oficial de 75% de presença
SELECT aluno_id, aluno_nome, nome_turma, taxa_frequencia, total_faltas
FROM vw_frequencia_alunos
WHERE abaixo_corte_75 = TRUE
ORDER BY taxa_frequencia ASC, aluno_nome ASC;

-- 2. Comparativo consolidado de desempenho e frequência por turma
SELECT turma_id, nome_turma, curso_nome, total_alunos_ativos, taxa_frequencia_media, media_ponderada
FROM vw_desempenho_turmas
ORDER BY nome_turma;

-- 3. Comentários autorizados para exibição ao aluno (conformidade LGPD)
SELECT c.id, c.titulo, c.tipo, c.classificacao, c.data_comentario
FROM comentario c
WHERE c.aluno_id = :alunoId
  AND c.visivel_aluno = TRUE
ORDER BY c.data_comentario DESC;

-- 4. Upsert seguro de presença em chamada
INSERT INTO frequencia (aula_id, aluno_id, presente, status_presenca, justificativa)
VALUES (:aulaId, :alunoId, TRUE, 'ATRASO', 'Trânsito')
ON CONFLICT (aula_id, aluno_id) DO UPDATE
SET status_presenca = EXCLUDED.status_presenca,
    presente = EXCLUDED.presente,
    justificativa = EXCLUDED.justificativa;
```

---

## 5. Índices Compostos (`V5`) e Evidência Real `EXPLAIN ANALYZE` no Amazon RDS (`#245`)

Executado diretamente na instância **Amazon RDS PostgreSQL 17.11 (`edulytics-db`)** com massa populada via Seeder (**16 alunos, 12 aulas, 96 frequências, 6 avaliações, 48 notas, 14 comentários, 5 planos**) após `ANALYZE`:

1. **`EXPLAIN ANALYZE SELECT * FROM vw_frequencia_alunos ORDER BY taxa_frequencia ASC;`**
   - Plano: `Sort (quicksort Memory: 26kB)` → `HashAggregate (Memory Usage: 24kB)` → `Hash Left Join` (`96 rows` de `frequencia`).
   - **Planning Time**: `1.743 ms` · **Execution Time**: `0.499 ms` (`16 rows`).
2. **`EXPLAIN ANALYZE SELECT * FROM vw_desempenho_turmas ORDER BY nome_turma;`**
   - Plano: `Sort (quicksort Memory: 25kB)` → `Hash Left Join` agregando `matricula`, `frequencia` (`96 rows`), `aula` (`12 rows`) e `aluno_avaliacao` (`48 rows`).
   - **Planning Time**: `2.685 ms` · **Execution Time**: `0.788 ms` (`2 rows`).
3. **Observação de Escalabilidade**:
   - Com o volume inicial (96 frequências e 48 notas), o planejador do PostgreSQL seleciona *Hash Join* + *Seq Scan* em tabelas que cabem em 1 página de disco (`cost=0.00..2.96`). À medida que o volume cresce ao longo de vários semestres letivos, os 5 índices compostos da migração **`V5__indices_compostos_analytics.sql`** garantem *Index Scan / Bitmap Index Scan* sem necessidade de alterar consultas.
