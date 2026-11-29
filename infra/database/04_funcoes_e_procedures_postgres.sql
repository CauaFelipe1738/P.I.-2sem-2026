-- Funções e Procedures PostgreSQL (Rubrica de Banco de Dados #8 - Recursos Avançados)
-- Aplicável diretamente ao PostgreSQL 16/17 (local Docker Compose ou Amazon RDS).

CREATE OR REPLACE FUNCTION fn_calcular_frequencia_aluno(
    p_aluno_id BIGINT,
    p_disciplina_turma_id BIGINT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
    v_presencas INTEGER;
BEGIN
    SELECT
        COUNT(f.id),
        COALESCE(SUM(CASE WHEN f.status_presenca IN ('PRESENTE', 'ATRASO') THEN 1 ELSE 0 END), 0)
    INTO v_total, v_presencas
    FROM frequencia f
    INNER JOIN aula au ON au.id = f.aula_id
    WHERE f.aluno_id = p_aluno_id
      AND (p_disciplina_turma_id IS NULL OR au.disciplina_turma_id = p_disciplina_turma_id);

    IF v_total IS NULL OR v_total = 0 THEN
        RETURN NULL;
    END IF;

    RETURN CAST(ROUND((v_presencas * 100.0) / v_total, 0) AS INTEGER);
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_auditoria(
    p_usuario_id BIGINT,
    p_tabela VARCHAR(100),
    p_operacao VARCHAR(30),
    p_anterior VARCHAR(4000),
    p_novo VARCHAR(4000),
    p_ip VARCHAR(45) DEFAULT 'postgres-routine'
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO auditoria (
        id_usuario,
        tabela_modificada,
        operacao,
        dados_anteriores,
        dados_novos,
        data_hora,
        endereco_ip
    ) VALUES (
        p_usuario_id,
        p_tabela,
        p_operacao,
        p_anterior,
        p_novo,
        CURRENT_TIMESTAMP,
        COALESCE(p_ip, 'postgres-routine')
    );
END;
$$;

-- Exemplos de consultas analíticas e administrativas (DQL / DML / Chamadas):
-- SELECT * FROM vw_frequencia_alunos WHERE abaixo_corte_75 = TRUE ORDER BY taxa_frequencia ASC;
-- SELECT * FROM vw_desempenho_turmas ORDER BY nome_turma;
-- SELECT fn_calcular_frequencia_aluno(1, NULL) AS taxa_global_aluno_1;
-- CALL sp_registrar_auditoria(1, 'sistema', 'MANUTENCAO', NULL, '{"acao":"validacao_rotina"}', '127.0.0.1');
