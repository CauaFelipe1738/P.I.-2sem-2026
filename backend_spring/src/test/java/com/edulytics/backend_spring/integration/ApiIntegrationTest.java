package com.edulytics.backend_spring.integration;

import com.edulytics.backend_spring.auditoria.AuditoriaRepository;
import com.edulytics.backend_spring.aulas.AulaRepository;
import com.edulytics.backend_spring.avaliacoes.AlunoAvaliacaoRepository;
import com.edulytics.backend_spring.avaliacoes.AvaliacaoRepository;
import com.edulytics.backend_spring.comentarios.ComentarioRepository;
import com.edulytics.backend_spring.frequencias.FrequenciaRepository;
import com.edulytics.backend_spring.planos.PlanoRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuditoriaRepository auditoriaRepository;

    @Autowired
    private AulaRepository aulaRepository;

    @Autowired
    private FrequenciaRepository frequenciaRepository;

    @Autowired
    private AvaliacaoRepository avaliacaoRepository;

    @Autowired
    private AlunoAvaliacaoRepository alunoAvaliacaoRepository;

    @Autowired
    private ComentarioRepository comentarioRepository;

    @Autowired
    private PlanoRepository planoRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String login(String email, String senha) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}"))
            .andExpect(status().isOk())
            .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
            .get("accessToken")
            .asText();
    }

    @Test
    void actuatorHealthRespondeUpSemAutenticacao() throws Exception {
        mockMvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void excluirRecursosRemoveDependentesEExigePerfilProfessor() throws Exception {
        String profToken = login("ana@exemplo.com", "123456");
        String alunoToken = login("carla@exemplo.com", "123456");

        MvcResult aulaResult = mockMvc.perform(post("/api/v1/aulas")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":1,\"dataAula\":\"2026-06-15\",\"horarioInicio\":\"19:00\",\"horarioFim\":\"20:00\",\"conteudo\":\"Aula para excluir\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long aulaId = objectMapper.readTree(aulaResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/v1/aulas/" + aulaId + "/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"itens\":[{\"alunoId\":1,\"statusPresenca\":\"PRESENTE\"}]}"))
            .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/v1/aulas/" + aulaId)
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/aulas/" + aulaId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isNoContent());
        assertFalse(aulaRepository.existsById(aulaId));
        assertTrue(frequenciaRepository.findByAulaId(aulaId).isEmpty());
        mockMvc.perform(delete("/api/v1/aulas/" + aulaId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isNotFound());

        MvcResult avaliacaoResult = mockMvc.perform(post("/api/v1/avaliacoes")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":1,\"periodoId\":1,\"nomeAvaliacao\":\"Avaliação para excluir\",\"tipoAvaliacao\":\"PROVA\",\"dataAvaliacao\":\"2026-06-20\",\"valorTotal\":10,\"peso\":1}"))
            .andExpect(status().isCreated())
            .andReturn();
        long avaliacaoId = objectMapper.readTree(avaliacaoResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/avaliacoes/" + avaliacaoId + "/notas/1")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nota\":8}"))
            .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/avaliacoes/" + avaliacaoId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isNoContent());
        assertFalse(avaliacaoRepository.existsById(avaliacaoId));
        assertTrue(alunoAvaliacaoRepository.findByAvaliacaoId(avaliacaoId).isEmpty());

        MvcResult comentarioResult = mockMvc.perform(post("/api/v1/comentarios")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"alunoId\":1,\"disciplinaTurmaId\":1,\"titulo\":\"Comentário para excluir\",\"tipo\":\"DESEMPENHO\",\"classificacao\":\"POSITIVO\",\"descricao\":\"Teste de exclusão\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long comentarioId = objectMapper.readTree(comentarioResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/v1/comentarios/" + comentarioId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isNoContent());
        assertFalse(comentarioRepository.existsById(comentarioId));

        MvcResult planoResult = mockMvc.perform(post("/api/v1/planos-acompanhamento")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"alunoId\":1,\"disciplinaTurmaId\":1,\"dificuldade\":\"Dificuldade teste\",\"objetivo\":\"Objetivo teste\",\"acaoProposta\":\"Ação teste\",\"dataInicio\":\"2026-06-10\",\"prazo\":\"2026-07-10\",\"status\":\"EM_ACOMPANHAMENTO\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long planoId = objectMapper.readTree(planoResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/v1/planos-acompanhamento/" + planoId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isNoContent());
        assertFalse(planoRepository.existsById(planoId));
    }

    @Test
    void autenticacaoJwtERbacProtegemRotasAlunos() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"ana@exemplo.com\",\"senha\":\"errada\"}"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"inativo@exemplo.com\",\"senha\":\"123456\"}"))
            .andExpect(status().isUnprocessableEntity());

        String profToken = login("ana@exemplo.com", "123456");

        mockMvc.perform(get("/api/v1/auth/me")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("ana@exemplo.com"));

        mockMvc.perform(get("/api/v1/alunos")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(38))
            .andExpect(jsonPath("$.content[0].nomeCompleto").exists())
            .andExpect(jsonPath("$.content[0].turmaIds").isArray());

        mockMvc.perform(get("/api/v1/alunos?turmaId=1")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(10));

        mockMvc.perform(get("/api/v1/auditoria")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content").isArray());

        mockMvc.perform(get("/actuator/metrics")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk());

        String alunoToken = login("carla@exemplo.com", "123456");

        mockMvc.perform(get("/api/v1/alunos")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/auditoria")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/actuator/metrics")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/indicadores/desempenho")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/indicadores/analytics")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/auth/me"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void fluxoCompletoAcademicoFrequenciaAvaliacaoLgpdEAuditoria() throws Exception {
        String profToken = login("ana@exemplo.com", "123456");
        String alunoToken = login("carla@exemplo.com", "123456");

        // Catálogo acadêmico
        MvcResult cursosRes = mockMvc.perform(get("/api/v1/cursos?somenteMeus=true")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].nome").exists())
            .andReturn();
        long cursoId = objectMapper.readTree(cursosRes.getResponse().getContentAsString())
            .get("content").get(0).get("id").asLong();

        MvcResult turmasRes = mockMvc.perform(get("/api/v1/cursos/" + cursoId + "/turmas")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andReturn();
        long turmaId = objectMapper.readTree(turmasRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        MvcResult discRes = mockMvc.perform(get("/api/v1/turmas/" + turmaId + "/disciplinas")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andReturn();
        long dtId = objectMapper.readTree(discRes.getResponse().getContentAsString())
            .get(0).get("disciplinaTurmaId").asLong();

        mockMvc.perform(get("/api/v1/turmas/" + turmaId + "/alunos")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].alunoId").exists());

        // Aulas + Frequência (422 horário, 201 aula, 409 duplicado, 201 lote, 200 update)
        mockMvc.perform(post("/api/v1/aulas")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":" + dtId + ",\"dataAula\":\"2026-06-12\",\"horarioInicio\":\"21:00\",\"horarioFim\":\"19:00\"}"))
            .andExpect(status().isUnprocessableEntity());

        MvcResult aulaRes = mockMvc.perform(post("/api/v1/aulas")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":" + dtId + ",\"dataAula\":\"2026-06-12\",\"horarioInicio\":\"19:00\",\"horarioFim\":\"20:40\",\"conteudo\":\"Flyway e JPA\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long aulaId = objectMapper.readTree(aulaRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/v1/aulas/" + aulaId + "/realizar")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"conteudo\":\"Flyway V1/V2 validado\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("REALIZADA"));

        mockMvc.perform(put("/api/v1/aulas/" + aulaId)
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"conteudo\":\"Flyway V1/V2 atualizado via PUT\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.conteudo").value("Flyway V1/V2 atualizado via PUT"));

        mockMvc.perform(post("/api/v1/aulas/" + aulaId + "/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"itens\":[{\"alunoId\":1,\"statusPresenca\":\"PRESENTE\"},{\"alunoId\":1,\"statusPresenca\":\"ATRASO\"}]}"))
            .andExpect(status().isConflict());

        MvcResult freqLoteRes = mockMvc.perform(post("/api/v1/aulas/" + aulaId + "/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"itens\":[{\"alunoId\":1,\"statusPresenca\":\"PRESENTE\",\"checklistAula\":[\"Participou da aula\"]},{\"alunoId\":2,\"statusPresenca\":\"ATRASO\"}]}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$[1].presente").value(true))
            .andReturn();
        long freqDiegoId = objectMapper.readTree(freqLoteRes.getResponse().getContentAsString()).get(1).get("id").asLong();

        mockMvc.perform(put("/api/v1/frequencias/" + freqDiegoId)
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"statusPresenca\":\"FALTA_JUSTIFICADA\",\"justificativa\":\"Atestado\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.presente").value(false));

        // Avaliação + Nota (422 nota > valorTotal, PUT avaliação, 200 nota válida, 200 corrigir)
        MvcResult avRes = mockMvc.perform(post("/api/v1/avaliacoes")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":" + dtId + ",\"periodoId\":1,\"nomeAvaliacao\":\"Prova MockMvc\",\"tipoAvaliacao\":\"PROVA\",\"dataAvaliacao\":\"2026-06-20\",\"valorTotal\":10,\"peso\":2}"))
            .andExpect(status().isCreated())
            .andReturn();
        long avId = objectMapper.readTree(avRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/avaliacoes/" + avId)
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nomeAvaliacao\":\"Prova MockMvc Editada\",\"peso\":3}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.nomeAvaliacao").value("Prova MockMvc Editada"));

        // Matrícula turma 2 -> TRANCAR (200) e tentativa CONCLUIR pós-trancamento (422)
        MvcResult alunosT2 = mockMvc.perform(get("/api/v1/turmas/2/alunos?status=TODOS")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andReturn();
        long matT2Id = objectMapper.readTree(alunosT2.getResponse().getContentAsString()).get(0).get("matriculaId").asLong();

        mockMvc.perform(patch("/api/v1/matriculas/" + matT2Id + "/status")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"acao\":\"TRANCAR\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("TRANCADA"));

        mockMvc.perform(patch("/api/v1/matriculas/" + matT2Id + "/status")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"acao\":\"CONCLUIR\"}"))
            .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(patch("/api/v1/matriculas/" + matT2Id + "/status")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"acao\":\"REATIVAR\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ATIVA"));

        mockMvc.perform(put("/api/v1/avaliacoes/" + avId + "/notas/1")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nota\":11.0}"))
            .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/api/v1/avaliacoes/" + avId + "/notas/1")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nota\":9.5,\"observacao\":\"Excelente\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.nota").value(9.5));

        mockMvc.perform(patch("/api/v1/avaliacoes/" + avId + "/corrigir")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CORRIGIDA"));

        // Comentário LGPD (visivelAluno=false não pode aparecer em /me/desempenho) e Plano (422 prazo)
        mockMvc.perform(post("/api/v1/comentarios")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"alunoId\":1,\"disciplinaTurmaId\":" + dtId + ",\"titulo\":\"Privado MockMvc\",\"tipo\":\"SAUDE\",\"classificacao\":\"NEUTRO\",\"descricao\":\"Sigilo docente\",\"visivelAluno\":false}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.visivelAluno").value(false));

        mockMvc.perform(post("/api/v1/planos-acompanhamento")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"alunoId\":1,\"dificuldade\":\"X\",\"objetivo\":\"Y\",\"acaoProposta\":\"Z\",\"dataInicio\":\"2026-06-10\",\"prazo\":\"2026-06-01\"}"))
            .andExpect(status().isUnprocessableEntity());

        // Indicadores (corte 75%) e Relatório
        mockMvc.perform(get("/api/v1/indicadores/desempenho?cursoId=" + cursoId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.limitePresencaPercentual").value(75))
            .andExpect(jsonPath("$.mediaNotasPonderada").isNumber());

        mockMvc.perform(get("/api/v1/relatorios/academico?cursoId=" + cursoId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.emitidoEm").exists())
            .andExpect(jsonPath("$.indicadores.limitePresencaPercentual").value(75));

        mockMvc.perform(get("/api/v1/indicadores/analytics?cursoId=" + cursoId)
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cortePresencaPercentual").value(75))
            .andExpect(jsonPath("$.resumoPorTurma[0].turmaNome").exists())
            .andExpect(jsonPath("$.regressaoLinear.equacao").exists())
            .andExpect(jsonPath("$.alunosEmRisco[0].riskScore").isNumber())
            .andExpect(jsonPath("$.alunosEmRisco[0].notaProjetada").isNumber())
            .andExpect(jsonPath("$.alunosEmRisco[0].probabilidadeRiscoPercentual").isNumber())
            .andExpect(jsonPath("$.alunosEmRisco[0].perfilComportamental").exists())
            .andExpect(jsonPath("$.alunosEmRisco[0].tendenciaDesempenho").exists())
            .andExpect(jsonPath("$.alunosEmRisco[0].recomendacaoPedagogica").exists())
            .andExpect(jsonPath("$.distribuicaoRisco.BAIXO").isNumber());

        // Painel do Aluno (/me/desempenho) respeita visivelAluno=true
        MvcResult meRes = mockMvc.perform(get("/api/v1/me/desempenho")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.aluno.nomeCompleto").value("Carla Souza"))
            .andReturn();

        JsonNode comentariosAluno = objectMapper.readTree(meRes.getResponse().getContentAsString()).get("comentarios");
        for (JsonNode c : comentariosAluno) {
            assertFalse("Privado MockMvc".equals(c.get("titulo").asText()));
        }

        assertFalse(auditoriaRepository.findAll().isEmpty());
    }

    @Test
    void regrasFaltaJustificada134SaudeLgpd137ImportacaoCsvViewsEInfo() throws Exception {
        String profToken = login("ana@exemplo.com", "123456");
        String alunoToken = login("carla@exemplo.com", "123456");

        // Cria aula própria para testes #134 e importação CSV
        MvcResult aulaRes = mockMvc.perform(post("/api/v1/aulas")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"disciplinaTurmaId\":1,\"dataAula\":\"2026-06-18\",\"horarioInicio\":\"19:00\",\"horarioFim\":\"20:30\",\"conteudo\":\"Aula Regras V4\",\"status\":\"PLANEJADA\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PLANEJADA"))
            .andReturn();
        long aulaId = objectMapper.readTree(aulaRes.getResponse().getContentAsString()).get("id").asLong();

        // #134: FALTA_JUSTIFICADA sem justificativa -> 422
        mockMvc.perform(post("/api/v1/aulas/" + aulaId + "/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"itens\":[{\"alunoId\":1,\"statusPresenca\":\"FALTA_JUSTIFICADA\",\"justificativa\":\"   \"}]}"))
            .andExpect(status().isUnprocessableEntity());

        // #134: FALTA_JUSTIFICADA com justificativa -> 201 e PUT sem justificativa -> 422
        MvcResult freqRes = mockMvc.perform(post("/api/v1/aulas/" + aulaId + "/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"itens\":[{\"alunoId\":1,\"statusPresenca\":\"FALTA_JUSTIFICADA\",\"justificativa\":\"Declaração médica\"}]}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$[0].statusPresenca").value("FALTA_JUSTIFICADA"))
            .andReturn();
        long freqId = objectMapper.readTree(freqRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        mockMvc.perform(put("/api/v1/frequencias/" + freqId)
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"statusPresenca\":\"FALTA_JUSTIFICADA\",\"justificativa\":\"\"}"))
            .andExpect(status().isUnprocessableEntity());

        // #137: Comentário SAUDE com visivelAluno=true força visivelAluno=false
        MvcResult saudeRes = mockMvc.perform(post("/api/v1/comentarios")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"alunoId\":1,\"disciplinaTurmaId\":1,\"titulo\":\"Sigilo Saude #137\",\"tipo\":\"SAUDE\",\"classificacao\":\"ATENCAO\",\"descricao\":\"Restrito docente\",\"visivelAluno\":true}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.visivelAluno").value(false))
            .andReturn();
        long saudeId = objectMapper.readTree(saudeRes.getResponse().getContentAsString()).get("id").asLong();

        // Alterar para visivelAluno=true mantendo SAUDE continua bloqueado como false
        mockMvc.perform(put("/api/v1/comentarios/" + saudeId)
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tipo\":\"SAUDE\",\"visivelAluno\":true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.visivelAluno").value(false));

        MvcResult meRes = mockMvc.perform(get("/api/v1/me/desempenho")
                .header("Authorization", "Bearer " + alunoToken))
            .andExpect(status().isOk())
            .andReturn();
        for (JsonNode c : objectMapper.readTree(meRes.getResponse().getContentAsString()).get("comentarios")) {
            assertFalse("Sigilo Saude #137".equals(c.get("titulo").asText()));
        }

        // Importação CSV com linhas válidas + inválidas (duplicata, status inválido, falta justificada sem texto)
        String csv = "aula_id,aluno_id,status_presenca,justificativa,observacao\n"
            + aulaId + ",2,ATRASO,Transito,Importado\n"
            + aulaId + ",2,PRESENTE,,Duplicado no CSV\n"
            + aulaId + ",3,FALTA_JUSTIFICADA,,Sem justificativa\n"
            + aulaId + ",3,INEXISTENTE,,Status invalido";
        String importPayload = objectMapper.writeValueAsString(java.util.Map.of("csvContent", csv, "origem", "teste-integracao.csv"));

        mockMvc.perform(post("/api/v1/importacoes/frequencias")
                .header("Authorization", "Bearer " + profToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(importPayload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalLinhas").value(4))
            .andExpect(jsonPath("$.aceitos").value(1))
            .andExpect(jsonPath("$.rejeitados").value(3))
            .andExpect(jsonPath("$.erros.length()").value(3));

        // Analytics com periodoId e taxaAderenciaAulas + filtro mês/período + /actuator/info
        mockMvc.perform(get("/api/v1/indicadores/analytics?cursoId=1&periodoId=1")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.resumoPorTurma[0].taxaAderenciaAulas").isNumber());

        mockMvc.perform(get("/api/v1/indicadores/desempenho?cursoId=1&periodo=2026-03")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalAulasRegistradas").value(2))
            .andExpect(jsonPath("$.mediaNotasPonderada").isNumber());

        mockMvc.perform(get("/api/v1/indicadores/desempenho?cursoId=1&periodo=2026-01")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalAulasRegistradas").value(0))
            .andExpect(jsonPath("$.mediaNotasPonderada").doesNotExist());

        mockMvc.perform(get("/api/v1/relatorios/academico?cursoId=1&periodo=2026-03")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.frequencias.length()").value(20))
            .andExpect(jsonPath("$.notas.length()").value(10));

        mockMvc.perform(get("/api/v1/indicadores/analytics?cursoId=1&periodo=2026-03")
                .header("Authorization", "Bearer " + profToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.alunosEmRisco.length()").value(10));

        mockMvc.perform(get("/actuator/info"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.app.version").value("1.1.0"));

        // Views SQL da migração Flyway V4 funcionando em SQL real
        Integer countFreqView = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM vw_frequencia_alunos", Integer.class);
        Integer countTurmaView = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM vw_desempenho_turmas", Integer.class);
        assertNotNull(countFreqView);
        assertNotNull(countTurmaView);
        assertTrue(countFreqView >= 3);
        assertTrue(countTurmaView >= 1);
    }
}
