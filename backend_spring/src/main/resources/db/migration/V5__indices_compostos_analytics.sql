-- Migração V5: Índices compostos para consultas analíticas e painéis de indicadores (#245)

CREATE INDEX idx_frequencia_aluno_aula ON frequencia (aluno_id, aula_id);
CREATE INDEX idx_aa_aluno_avaliacao ON aluno_avaliacao (aluno_id, avaliacao_id);
CREATE INDEX idx_aula_dt_status_data ON aula (disciplina_turma_id, status, data_aula);
CREATE INDEX idx_matricula_turma_status ON matricula (turma_id, status);
CREATE INDEX idx_comentario_aluno_classificacao ON comentario (aluno_id, classificacao);
