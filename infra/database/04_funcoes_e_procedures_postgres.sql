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

-- Política de anonimização / expurgo LGPD para dados pessoais inativos (#247)
CREATE OR REPLACE FUNCTION sp_anonimizar_alunos_inativos(
    p_dias_inatividade INTEGER DEFAULT 730
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total_anonimizados INTEGER := 0;
BEGIN
    WITH elegiveis AS (
        SELECT u.id AS usuario_id, u.perfil_id AS aluno_id
        FROM usuario u
        WHERE u.ativo = FALSE
          AND UPPER(u.cargo) = 'ALUNO'
          AND u.email NOT LIKE 'anon_%@anonimizado.local'
          AND COALESCE(u.ultimo_acesso, u.data_criacao) < (CURRENT_TIMESTAMP - (p_dias_inatividade || ' days')::INTERVAL)
    ),
    upd_usuario AS (
        UPDATE usuario u
        SET nome_completo = 'USUARIO ANONIMIZADO #' || u.id,
            email = 'anon_' || u.id || '@anonimizado.local'
        FROM elegiveis e
        WHERE u.id = e.usuario_id
        RETURNING u.id, e.aluno_id
    ),
    upd_aluno AS (
        UPDATE aluno a
        SET nome_completo = 'ALUNO ANONIMIZADO #' || a.id,
            data_nascimento = NULL
        FROM upd_usuario uu
        WHERE a.id = uu.aluno_id
        RETURNING a.id
    )
    SELECT COUNT(*) INTO v_total_anonimizados FROM upd_aluno;

    IF v_total_anonimizados > 0 THEN
        CALL sp_registrar_auditoria(
            NULL,
            'aluno,usuario',
            'ANONIMIZACAO_LGPD',
            NULL,
            '{"anonimizados":' || v_total_anonimizados || ',"diasInatividade":' || p_dias_inatividade || '}',
            'lgpd-retention-job'
        );
    END IF;

    RETURN v_total_anonimizados;
END;
$$;

-- Exemplos de consultas analíticas e administrativas (DQL / DML / Chamadas):
-- SELECT * FROM vw_frequencia_alunos WHERE abaixo_corte_75 = TRUE ORDER BY taxa_frequencia ASC;
-- SELECT * FROM vw_desempenho_turmas ORDER BY nome_turma;
-- SELECT fn_calcular_frequencia_aluno(1, NULL) AS taxa_global_aluno_1;
-- CALL sp_registrar_auditoria(1, 'sistema', 'MANUTENCAO', NULL, '{"acao":"validacao_rotina"}', '127.0.0.1');
-- SELECT sp_anonimizar_alunos_inativos(730) AS registros_anonimizados;
