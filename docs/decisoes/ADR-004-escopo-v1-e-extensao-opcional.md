# ADR-004 — Delimitação de Escopo v1 e Extensão Opcional de Automação

- **Data**: 2026-11-29
- **Status**: Aceita

## Contexto
O guia do Projeto Integrador II orienta priorizar um fluxo principal enxuto e executável no semestre, deixando fora do escopo inicial itens que fragmentariam o esforço da equipe, e define automação industrial/sensores como escopo opcional de bônus que nunca deve substituir dados, nuvem ou DevOps.

## Decisão
1. **Escopo mantido na v1**:
   - Dois perfis operacionais: **Professor** e **Aluno** (perfil Coordenador mantido fora da v1 conforme `#67` e `04-perguntas-abertas.md`).
   - Ciclo acadêmico completo integrado: Cursos, Períodos, Turmas, Disciplinas, Matrículas, Aulas (criação, edição, transição `PLANEJADA -> REALIZADA/CANCELADA`, exclusão), Frequências em lote/CSV, Avaliações/Notas, Comentários LGPD, Planos de Acompanhamento, Analytics/Risco e Auditoria.
2. **Itens explicitamente fora do escopo v1**:
   - Integração com servidor SMTP/SES para envio real de e-mail de redefinição de senha (troca autenticada já suportada).
   - Integração com CLPs reais ou sensores físicos críticos em laboratório (extensão opcional industrial permanece mapeada para etapa futura/opcional sem impactar a estabilidade da nota base de 100 pontos).

## Consequências
- Toda a equipe concentra entregas em qualidade de código, cobertura de testes (unitário, contrato HTTP, MockMvc, Full-Stack E2E, Pytest), esteiras CI/CD, nuvem AWS e documentação rastreável.
