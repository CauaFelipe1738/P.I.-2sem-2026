# ADR-003 — Segurança JWT Stateless, RBAC e Conformidade LGPD

- **Data**: 2026-11-29
- **Status**: Aceita

## Contexto
A solução manipula informações sensíveis de estudantes (frequência, avaliações e relatos pedagógicos, incluindo anotações de saúde ou vulnerabilidade social). É indispensável evitar acesso não autorizado entre perfis e prevenir vazamento de segredos ou observações internas para alunos.

## Decisão
1. **Autenticação JWT Stateless (`HS256`) + BCrypt**: senhas armazenadas exclusivamente com hash BCrypt (`cost 10`); sessões stateless permitem escalabilidade horizontal sem estado em memória.
2. **RBAC estrito por rota e método HTTP (`SecurityConfig`)**:
   - Perfil `PROFESSOR`: único autorizado a mutações (`POST`, `PUT`, `PATCH`, `DELETE`), gestão de alunos, matrículas, importações CSV, indicadores gerenciais e consulta à trilha `GET /api/v1/auditoria`.
   - Perfil `ALUNO`: acesso restrito a `GET /api/v1/me/desempenho`, com filtro estrito por `alunoId` da sessão e `visivel_aluno = TRUE`.
3. **Proteção LGPD em múltiplas camadas (`#136`, `#137`)**:
   - No **frontend**: comentários de tipo `SAUDE` ocultam a caixa de visibilidade e travam `visivelAluno = false`.
   - No **backend (`ComentarioService`)**: força `visivelAluno = false` sempre que `tipo == SAUDE` (criação ou edição).
   - No **banco (`Flyway V4`)**: `CHECK CONSTRAINT ck_comentario_saude_lgpd` impede violação mesmo via SQL direto.
   - **Trilha de auditoria (`auditoria`)**: todas as operações de escrita/exclusão/importação registram autor, tabela, operação e snapshot JSON.
4. **Zero segredos versionados**: validado em toda PR pelo quality gate `tests/devops.test.js` (`DevOps Gate 1`).

## Consequências
- Alterações administrativas manuais no banco via pgAdmin não geram logs da camada de serviço e estão sujeitas às CHECK constraints da `V4`.
