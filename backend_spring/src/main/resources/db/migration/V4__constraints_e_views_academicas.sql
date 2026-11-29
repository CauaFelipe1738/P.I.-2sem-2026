-- Migração V4: Constraints de integridade/LGPD, índices complementares e Views analíticas (Rubrica #8)

ALTER TABLE periodo
    ADD CONSTRAINT ck_periodo_datas CHECK (data_fim >= data_inicio);

ALTER TABLE aula
    ADD CONSTRAINT ck_aula_horarios CHECK (horario_fim > horario_inicio);

ALTER TABLE frequencia
    ADD CONSTRAINT ck_frequencia_falta_justificada
    CHECK (
        status_presenca <> 'FALTA_JUSTIFICADA'
        OR (justificativa IS NOT NULL AND TRIM(justificativa) <> '')
    );

ALTER TABLE comentario
    ADD CONSTRAINT ck_comentario_saude_lgpd
    CHECK (UPPER(tipo) <> 'SAUDE' OR visivel_aluno = FALSE);

CREATE INDEX idx_frequencia_status ON frequencia (status_presenca);
CREATE INDEX idx_avaliacao_periodo ON avaliacao (periodo_id);
CREATE INDEX idx_comentario_tipo ON comentario (tipo);

CREATE OR REPLACE VIEW vw_frequencia_alunos AS
SELECT
    a.id AS aluno_id,
    a.nome_completo AS aluno_nome,
    m.turma_id AS turma_id,
    t.nome_turma AS nome_turma,
    COUNT(f.id) AS total_registros,
    COALESCE(SUM(CASE WHEN f.status_presenca IN ('PRESENTE', 'ATRASO') THEN 1 ELSE 0 END), 0) AS total_presencas,
    COALESCE(SUM(CASE WHEN f.status_presenca IN ('AUSENTE', 'FALTA_JUSTIFICADA') THEN 1 ELSE 0 END), 0) AS total_faltas,
    CASE
        WHEN COUNT(f.id) = 0 THEN NULL
        ELSE CAST(ROUND((SUM(CASE WHEN f.status_presenca IN ('PRESENTE', 'ATRASO') THEN 1 ELSE 0 END) * 100.0) / COUNT(f.id), 0) AS INTEGER)
    END AS taxa_frequencia,
    CASE
        WHEN COUNT(f.id) = 0 THEN FALSE
        WHEN ((SUM(CASE WHEN f.status_presenca IN ('PRESENTE', 'ATRASO') THEN 1 ELSE 0 END) * 100.0) / COUNT(f.id)) < 75.0 THEN TRUE
        ELSE FALSE
    END AS abaixo_corte_75
FROM aluno a
INNER JOIN matricula m ON m.aluno_id = a.id AND m.status = 'ATIVA'
INNER JOIN turma t ON t.id = m.turma_id
LEFT JOIN aula au ON au.disciplina_turma_id IN (
    SELECT dt.id FROM disciplina_turma dt WHERE dt.turma_id = t.id
)
LEFT JOIN frequencia f ON f.aula_id = au.id AND f.aluno_id = a.id
GROUP BY a.id, a.nome_completo, m.turma_id, t.nome_turma;

CREATE OR REPLACE VIEW vw_desempenho_turmas AS
SELECT
    t.id AS turma_id,
    t.nome_turma AS nome_turma,
    c.nome AS curso_nome,
    t.periodo_id AS periodo_id,
    COALESCE(mat.total_alunos_ativos, 0) AS total_alunos_ativos,
    COALESCE(aul.total_aulas_realizadas, 0) AS total_aulas_realizadas,
    frq.taxa_frequencia_media AS taxa_frequencia_media,
    nts.media_ponderada AS media_ponderada
FROM turma t
INNER JOIN curso c ON c.id = t.curso_id
LEFT JOIN (
    SELECT turma_id, COUNT(DISTINCT aluno_id) AS total_alunos_ativos
    FROM matricula
    WHERE status = 'ATIVA'
    GROUP BY turma_id
) mat ON mat.turma_id = t.id
LEFT JOIN (
    SELECT dt.turma_id, COUNT(au.id) AS total_aulas_realizadas
    FROM aula au
    INNER JOIN disciplina_turma dt ON dt.id = au.disciplina_turma_id
    WHERE au.status = 'REALIZADA'
    GROUP BY dt.turma_id
) aul ON aul.turma_id = t.id
LEFT JOIN (
    SELECT
        dt.turma_id,
        CAST(ROUND((SUM(CASE WHEN f.status_presenca IN ('PRESENTE', 'ATRASO') THEN 1 ELSE 0 END) * 100.0) / COUNT(f.id), 0) AS INTEGER) AS taxa_frequencia_media
    FROM frequencia f
    INNER JOIN aula au ON au.id = f.aula_id
    INNER JOIN disciplina_turma dt ON dt.id = au.disciplina_turma_id
    GROUP BY dt.turma_id
) frq ON frq.turma_id = t.id
LEFT JOIN (
    SELECT
        dt.turma_id,
        CASE
            WHEN SUM(av.peso) = 0 THEN NULL
            ELSE ROUND(SUM((aa.nota * 10.0 / av.valor_total) * av.peso) / SUM(av.peso), 2)
        END AS media_ponderada
    FROM aluno_avaliacao aa
    INNER JOIN avaliacao av ON av.id = aa.avaliacao_id
    INNER JOIN disciplina_turma dt ON dt.id = av.disciplina_turma_id
    WHERE aa.nota IS NOT NULL
    GROUP BY dt.turma_id
) nts ON nts.turma_id = t.id;
