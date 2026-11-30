package com.edulytics.backend_spring.common.config;

import com.edulytics.backend_spring.alunos.Aluno;
import com.edulytics.backend_spring.alunos.AlunoRepository;
import com.edulytics.backend_spring.aulas.Aula;
import com.edulytics.backend_spring.aulas.AulaRepository;
import com.edulytics.backend_spring.avaliacoes.AlunoAvaliacao;
import com.edulytics.backend_spring.avaliacoes.AlunoAvaliacaoRepository;
import com.edulytics.backend_spring.avaliacoes.Avaliacao;
import com.edulytics.backend_spring.avaliacoes.AvaliacaoRepository;
import com.edulytics.backend_spring.comentarios.Comentario;
import com.edulytics.backend_spring.comentarios.ComentarioRepository;
import com.edulytics.backend_spring.cursos.Curso;
import com.edulytics.backend_spring.cursos.CursoRepository;
import com.edulytics.backend_spring.disciplinas.Disciplina;
import com.edulytics.backend_spring.disciplinas.DisciplinaRepository;
import com.edulytics.backend_spring.disciplinas.DisciplinaTurma;
import com.edulytics.backend_spring.disciplinas.DisciplinaTurmaRepository;
import com.edulytics.backend_spring.frequencias.Frequencia;
import com.edulytics.backend_spring.frequencias.FrequenciaRepository;
import com.edulytics.backend_spring.matriculas.Matricula;
import com.edulytics.backend_spring.matriculas.MatriculaRepository;
import com.edulytics.backend_spring.periodos.Periodo;
import com.edulytics.backend_spring.periodos.PeriodoRepository;
import com.edulytics.backend_spring.planos.PlanoAcompanhamento;
import com.edulytics.backend_spring.planos.PlanoRepository;
import com.edulytics.backend_spring.professores.Professor;
import com.edulytics.backend_spring.professores.ProfessorDisciplinaTurma;
import com.edulytics.backend_spring.professores.ProfessorDisciplinaTurmaRepository;
import com.edulytics.backend_spring.professores.ProfessorRepository;
import com.edulytics.backend_spring.turmas.Turma;
import com.edulytics.backend_spring.turmas.TurmaRepository;
import com.edulytics.backend_spring.usuarios.Usuario;
import com.edulytics.backend_spring.usuarios.UsuarioRepository;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Configuration
@Profile("!prod")
public class DevSeedConfig {

    private record AlunoSeedSpec(
        String email,
        String nome,
        String matricula,
        LocalDate nascimento,
        int turmaIndex,
        String[] presencas6Aulas,
        double[] notas3Avaliacoes
    ) {}

    private static Aluno criarAlunoComMatricula(
        AlunoSeedSpec spec,
        long perfilId,
        String hash,
        Instant agora,
        List<Turma> turmas,
        UsuarioRepository usuarioRepository,
        AlunoRepository alunoRepository,
        MatriculaRepository matriculaRepository
    ) {
        Usuario u = usuarioRepository.save(new Usuario(spec.email(), hash, spec.nome(), "Aluno", perfilId, true, agora));
        Aluno aluno = alunoRepository.save(new Aluno(u.getId(), spec.nome(), spec.nascimento(), LocalDate.of(2026, 2, 2), spec.matricula()));
        matriculaRepository.save(new Matricula(aluno.getId(), turmas.get(spec.turmaIndex()).getId(), LocalDate.of(2026, 2, 2)));
        return aluno;
    }

    private static List<Aula> criarAulasTurma(
        Long dtId,
        Long profId,
        String[] temas,
        LocalDate[] datas,
        AulaRepository aulaRepository
    ) {
        List<Aula> aulas = new ArrayList<>();
        for (int i = 0; i < temas.length; i++) {
            Aula aula = new Aula(dtId, profId, datas[i], LocalTime.of(19, 0), LocalTime.of(20, 40), temas[i]);
            aula.realizar(temas[i]);
            aulas.add(aulaRepository.save(aula));
        }
        return aulas;
    }

    private static List<Avaliacao> criarAvaliacoesTurma(
        Long dtId,
        Long profId,
        Long periodoId,
        String prefixo,
        LocalDate[] datas,
        AvaliacaoRepository avaliacaoRepository
    ) {
        String[] nomes = {prefixo + " — Prova Diagnóstica", prefixo + " — Trabalho Prático", prefixo + " — Projeto Integrador"};
        String[] tipos = {"PROVA", "TRABALHO", "PROJETO"};
        BigDecimal[] pesos = {new BigDecimal("2.00"), new BigDecimal("1.50"), new BigDecimal("2.50")};

        List<Avaliacao> list = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            list.add(avaliacaoRepository.save(new Avaliacao(
                dtId, profId, periodoId, nomes[i], tipos[i],
                "Avaliação continuada do módulo (" + tipos[i].toLowerCase() + ").",
                datas[i], new BigDecimal("10.00"), pesos[i], Avaliacao.Status.CORRIGIDA
            )));
        }
        return list;
    }

    private static void lancarFrequenciasENotasTurma(
        List<Aluno> alunosTurma,
        List<AlunoSeedSpec> specsTurma,
        List<Aula> aulasTurma,
        List<Avaliacao> avsTurma,
        FrequenciaRepository frequenciaRepository,
        AlunoAvaliacaoRepository alunoAvaliacaoRepository
    ) {
        for (int idx = 0; idx < alunosTurma.size(); idx++) {
            Aluno aluno = alunosTurma.get(idx);
            AlunoSeedSpec spec = specsTurma.get(idx);

            for (int a = 0; a < aulasTurma.size(); a++) {
                String st = spec.presencas6Aulas()[a];
                String just = "FALTA_JUSTIFICADA".equals(st)
                    ? "Declaração médica/trabalho entregue"
                    : ("ATRASO".equals(st) ? "Trânsito no trajeto" : "");
                String checklist = ("PRESENTE".equals(st) || "ATRASO".equals(st))
                    ? "[\"Participou da aula\",\"Realizou exercícios\"]"
                    : "[]";
                String obs = "ATRASO".equals(st) ? "Chegou 15 min após o início" : "";
                frequenciaRepository.save(new Frequencia(aulasTurma.get(a).getId(), aluno.getId(), st, just, checklist, obs));
            }

            for (int av = 0; av < avsTurma.size(); av++) {
                BigDecimal nota = BigDecimal.valueOf(spec.notas3Avaliacoes()[av]);
                String obs = nota.doubleValue() >= 8.0
                    ? "Ótimo domínio dos conceitos"
                    : (nota.doubleValue() < 6.0 ? "Necessita revisão dirigida dos fundamentos" : "Desempenho satisfatório");
                alunoAvaliacaoRepository.save(new AlunoAvaliacao(avsTurma.get(av).getId(), aluno.getId(), nota, obs));
            }
        }
    }

    @Bean
    SmartInitializingSingleton seedDevData(
        UsuarioRepository usuarioRepository,
        ProfessorRepository professorRepository,
        AlunoRepository alunoRepository,
        PeriodoRepository periodoRepository,
        CursoRepository cursoRepository,
        TurmaRepository turmaRepository,
        DisciplinaRepository disciplinaRepository,
        DisciplinaTurmaRepository disciplinaTurmaRepository,
        ProfessorDisciplinaTurmaRepository pdtRepository,
        MatriculaRepository matriculaRepository,
        AulaRepository aulaRepository,
        FrequenciaRepository frequenciaRepository,
        AvaliacaoRepository avaliacaoRepository,
        AlunoAvaliacaoRepository alunoAvaliacaoRepository,
        ComentarioRepository comentarioRepository,
        PlanoRepository planoRepository,
        PasswordEncoder passwordEncoder,
        TransactionTemplate transactionTemplate
    ) {
        return () -> transactionTemplate.executeWithoutResult(status -> {
            if (usuarioRepository.count() > 0) {
                return;
            }

            String hash = passwordEncoder.encode("123456");
            Instant agora = Instant.now();

            // 1. Professores
            Usuario uAna = usuarioRepository.save(new Usuario("ana@exemplo.com", hash, "Ana Martins", "Professor", 1L, true, agora));
            Professor profAna = professorRepository.save(new Professor(uAna.getId(), "Ana Martins", "Mestrado em Computação"));

            Usuario uBruno = usuarioRepository.save(new Usuario("bruno@exemplo.com", hash, "Bruno Almeida", "Professor", 2L, true, agora));
            Professor profBruno = professorRepository.save(new Professor(uBruno.getId(), "Bruno Almeida", "Engenharia de Dados & Cloud"));

            // 2. Estrutura acadêmica
            Periodo p1 = periodoRepository.save(new Periodo("1º Semestre", 2026, LocalDate.of(2026, 2, 2), LocalDate.of(2026, 7, 10)));
            periodoRepository.save(new Periodo("2º Semestre", 2026, LocalDate.of(2026, 8, 3), LocalDate.of(2026, 12, 18)));

            Curso c1 = cursoRepository.save(new Curso("Tecnologia em Sistemas para Internet", "Desenvolvimento web full stack e nuvem.", 2000, "ATIVO"));
            Curso c2 = cursoRepository.save(new Curso("Análise e Desenvolvimento de Sistemas", "Projeto, dados, testes e APIs REST.", 2400, "ATIVO"));

            Turma t1 = turmaRepository.save(new Turma(c1.getId(), p1.getId(), "TSI-1A", "NOTURNO", "ATIVA"));
            Turma t2 = turmaRepository.save(new Turma(c2.getId(), p1.getId(), "ADS-2B", "MATUTINO", "ATIVA"));
            List<Turma> turmas = List.of(t1, t2);

            Disciplina d1 = disciplinaRepository.save(new Disciplina("Desenvolvimento Web com React", "SPA, hooks, roteamento e REST.", 80));
            Disciplina d2 = disciplinaRepository.save(new Disciplina("Banco de Dados Relacional", "Modelagem ER, 3FN, SQL e Flyway.", 80));
            Disciplina d3 = disciplinaRepository.save(new Disciplina("Arquitetura Cloud & DevOps", "Containers Docker, CI/CD e AWS.", 60));
            Disciplina d4 = disciplinaRepository.save(new Disciplina("Ciência de Dados Aplicada", "ETL, correlação estatística e risco.", 60));

            DisciplinaTurma dt1 = disciplinaTurmaRepository.save(new DisciplinaTurma(d1.getId(), t1.getId()));
            DisciplinaTurma dt2 = disciplinaTurmaRepository.save(new DisciplinaTurma(d2.getId(), t2.getId()));
            DisciplinaTurma dt3 = disciplinaTurmaRepository.save(new DisciplinaTurma(d3.getId(), t1.getId()));
            DisciplinaTurma dt4 = disciplinaTurmaRepository.save(new DisciplinaTurma(d4.getId(), t2.getId()));

            pdtRepository.save(new ProfessorDisciplinaTurma(profAna.getId(), dt1.getId()));
            pdtRepository.save(new ProfessorDisciplinaTurma(profAna.getId(), dt3.getId()));
            pdtRepository.save(new ProfessorDisciplinaTurma(profBruno.getId(), dt2.getId()));
            pdtRepository.save(new ProfessorDisciplinaTurma(profBruno.getId(), dt4.getId()));

            // 3. Massa realista de 16 estudantes (IDs 1..4 preservam contratos dos testes existentes)
            List<AlunoSeedSpec> specsT1 = List.of(
                new AlunoSeedSpec("carla@exemplo.com", "Carla Souza", "2026001", LocalDate.of(2004, 5, 12), 0,
                    new String[]{"PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE", "ATRASO", "PRESENTE"}, new double[]{8.5, 9.0, 9.5}),
                new AlunoSeedSpec("diego@exemplo.com", "Diego Lima", "2026002", LocalDate.of(2003, 9, 21), 0,
                    new String[]{"PRESENTE", "ATRASO", "PRESENTE", "AUSENTE", "PRESENTE", "PRESENTE"}, new double[]{7.0, 7.6, 8.2}),
                new AlunoSeedSpec("elisa@exemplo.com", "Elisa Costa", "2026003", LocalDate.of(2004, 11, 3), 0,
                    new String[]{"PRESENTE", "FALTA_JUSTIFICADA", "AUSENTE", "PRESENTE", "AUSENTE", "FALTA_JUSTIFICADA"}, new double[]{6.8, 5.6, 4.9}),
                new AlunoSeedSpec("gabriel@exemplo.com", "Gabriel Mendes", "2026005", LocalDate.of(2003, 3, 14), 0,
                    new String[]{"PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE"}, new double[]{9.0, 9.4, 9.7}),
                new AlunoSeedSpec("helena@exemplo.com", "Helena Duarte", "2026006", LocalDate.of(2004, 7, 29), 0,
                    new String[]{"PRESENTE", "AUSENTE", "PRESENTE", "ATRASO", "AUSENTE", "PRESENTE"}, new double[]{7.2, 6.9, 6.4}),
                new AlunoSeedSpec("igor@exemplo.com", "Igor Nogueira", "2026007", LocalDate.of(2002, 12, 8), 0,
                    new String[]{"AUSENTE", "PRESENTE", "AUSENTE", "FALTA_JUSTIFICADA", "AUSENTE", "AUSENTE"}, new double[]{5.5, 4.8, 3.9}),
                new AlunoSeedSpec("juliana@exemplo.com", "Juliana Pires", "2026008", LocalDate.of(2004, 1, 19), 0,
                    new String[]{"PRESENTE", "PRESENTE", "ATRASO", "PRESENTE", "PRESENTE", "PRESENTE"}, new double[]{8.0, 8.5, 8.9}),
                new AlunoSeedSpec("lucas@exemplo.com", "Lucas Ferreira", "2026009", LocalDate.of(2003, 6, 25), 0,
                    new String[]{"PRESENTE", "ATRASO", "ATRASO", "AUSENTE", "PRESENTE", "AUSENTE"}, new double[]{6.5, 6.6, 6.5})
            );

            List<AlunoSeedSpec> specsT2 = List.of(
                new AlunoSeedSpec("felipe@exemplo.com", "Felipe Rocha", "2026004", LocalDate.of(2002, 8, 18), 1,
                    new String[]{"PRESENTE", "PRESENTE", "ATRASO", "PRESENTE", "PRESENTE", "PRESENTE"}, new double[]{8.2, 8.6, 9.1}),
                new AlunoSeedSpec("mariana@exemplo.com", "Mariana Alves", "2026010", LocalDate.of(2004, 4, 7), 1,
                    new String[]{"PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE", "PRESENTE"}, new double[]{9.2, 9.5, 9.8}),
                new AlunoSeedSpec("nicolas@exemplo.com", "Nicolas Barbosa", "2026011", LocalDate.of(2003, 10, 11), 1,
                    new String[]{"PRESENTE", "AUSENTE", "AUSENTE", "PRESENTE", "FALTA_JUSTIFICADA", "AUSENTE"}, new double[]{6.2, 5.0, 4.2}),
                new AlunoSeedSpec("olivia@exemplo.com", "Olívia Teixeira", "2026012", LocalDate.of(2004, 2, 23), 1,
                    new String[]{"PRESENTE", "PRESENTE", "ATRASO", "PRESENTE", "AUSENTE", "PRESENTE"}, new double[]{7.6, 8.0, 8.4}),
                new AlunoSeedSpec("pedro@exemplo.com", "Pedro Henrique", "2026013", LocalDate.of(2002, 11, 16), 1,
                    new String[]{"AUSENTE", "AUSENTE", "PRESENTE", "AUSENTE", "AUSENTE", "PRESENTE"}, new double[]{5.2, 4.5, 4.0}),
                new AlunoSeedSpec("rafaela@exemplo.com", "Rafaela Gomes", "2026014", LocalDate.of(2004, 8, 30), 1,
                    new String[]{"PRESENTE", "PRESENTE", "PRESENTE", "ATRASO", "PRESENTE", "PRESENTE"}, new double[]{8.4, 8.7, 9.0}),
                new AlunoSeedSpec("samuel@exemplo.com", "Samuel Ribeiro", "2026015", LocalDate.of(2003, 5, 5), 1,
                    new String[]{"PRESENTE", "ATRASO", "AUSENTE", "PRESENTE", "PRESENTE", "ATRASO"}, new double[]{6.9, 6.8, 7.0}),
                new AlunoSeedSpec("thiago@exemplo.com", "Thiago Cardoso", "2026016", LocalDate.of(2003, 12, 2), 1,
                    new String[]{"PRESENTE", "FALTA_JUSTIFICADA", "PRESENTE", "AUSENTE", "ATRASO", "AUSENTE"}, new double[]{7.0, 6.2, 5.7})
            );

            // IDs 1..3 em T1 (Carla, Diego, Elisa) e ID 4 em T2 (Felipe), seguidos dos demais 12 alunos (IDs 5..16)
            List<Aluno> alunosT1 = new ArrayList<>();
            List<Aluno> alunosT2 = new ArrayList<>();

            long nextPerfilId = 1L;
            for (int i = 0; i < 3; i++) {
                alunosT1.add(criarAlunoComMatricula(specsT1.get(i), nextPerfilId++, hash, agora, turmas, usuarioRepository, alunoRepository, matriculaRepository));
            }
            alunosT2.add(criarAlunoComMatricula(specsT2.get(0), nextPerfilId++, hash, agora, turmas, usuarioRepository, alunoRepository, matriculaRepository));
            for (int i = 3; i < specsT1.size(); i++) {
                alunosT1.add(criarAlunoComMatricula(specsT1.get(i), nextPerfilId++, hash, agora, turmas, usuarioRepository, alunoRepository, matriculaRepository));
            }
            for (int i = 1; i < specsT2.size(); i++) {
                alunosT2.add(criarAlunoComMatricula(specsT2.get(i), nextPerfilId++, hash, agora, turmas, usuarioRepository, alunoRepository, matriculaRepository));
            }

            // Usuário inativo de teste (USU-003)
            usuarioRepository.save(new Usuario("inativo@exemplo.com", hash, "Usuário Inativo", "Aluno", 99L, false, agora));

            // 4. Aulas, Frequências e Avaliações (datas em Mar–Mai/2026)
            LocalDate[] datasT1 = {
                LocalDate.of(2026, 3, 9), LocalDate.of(2026, 3, 23), LocalDate.of(2026, 4, 6),
                LocalDate.of(2026, 4, 20), LocalDate.of(2026, 5, 4), LocalDate.of(2026, 5, 18)
            };
            LocalDate[] datasT2 = {
                LocalDate.of(2026, 3, 10), LocalDate.of(2026, 3, 24), LocalDate.of(2026, 4, 7),
                LocalDate.of(2026, 4, 21), LocalDate.of(2026, 5, 5), LocalDate.of(2026, 5, 19)
            };

            List<Aula> aulasT1 = criarAulasTurma(dt1.getId(), profAna.getId(), new String[]{
                "Componentes e Props React", "Estado, Hooks e Formulários", "Roteamento SPA e Context API",
                "Integração REST com JWT", "Tratamento RFC 7807 e Testes", "Build de Produção e NGINX"
            }, datasT1, aulaRepository);

            List<Aula> aulasT2 = criarAulasTurma(dt2.getId(), profBruno.getId(), new String[]{
                "Modelagem ER e Chaves", "Normalização 1FN, 2FN e 3FN", "Migrações Versionadas Flyway",
                "Constraints CHECK e LGPD", "Views SQL Analíticas e Índices", "Otimização EXPLAIN ANALYZE"
            }, datasT2, aulaRepository);

            List<Avaliacao> avsT1 = criarAvaliacoesTurma(dt1.getId(), profAna.getId(), p1.getId(), "Web React",
                new LocalDate[]{LocalDate.of(2026, 3, 30), LocalDate.of(2026, 4, 27), LocalDate.of(2026, 5, 25)}, avaliacaoRepository);

            List<Avaliacao> avsT2 = criarAvaliacoesTurma(dt2.getId(), profBruno.getId(), p1.getId(), "Banco & Cloud",
                new LocalDate[]{LocalDate.of(2026, 3, 31), LocalDate.of(2026, 4, 28), LocalDate.of(2026, 5, 26)}, avaliacaoRepository);

            lancarFrequenciasENotasTurma(alunosT1, specsT1, aulasT1, avsT1, frequenciaRepository, alunoAvaliacaoRepository);
            lancarFrequenciasENotasTurma(alunosT2, specsT2, aulasT2, avsT2, frequenciaRepository, alunoAvaliacaoRepository);

            // 5. Comentários comportamentais / pedagógicos + sigilo LGPD (SAUDE visivelAluno=false)
            Aluno carla = alunosT1.get(0);
            Aluno elisa = alunosT1.get(2);
            Aluno igor = alunosT1.get(5);
            Aluno helena = alunosT1.get(4);
            Aluno lucas = alunosT1.get(7);
            Aluno nicolas = alunosT2.get(2);
            Aluno pedro = alunosT2.get(4);
            Aluno thiago = alunosT2.get(7);
            Aluno mariana = alunosT2.get(1);

            comentarioRepository.save(new Comentario(
                carla.getId(), profAna.getId(), dt1.getId(),
                "Excelente evolução na entrega", "DESEMPENHO", "POSITIVO",
                "Participou ativamente das revisões e entregou o protótipo React antes do prazo.",
                "[\"Compreendeu o conteúdo\",\"Demonstrou evolução\"]",
                "Incentivar atuação como monitora na turma.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                carla.getId(), profAna.getId(), dt1.getId(),
                "Anotação interna sigilosa", "SAUDE", "ATENCAO",
                "Relato privado ao docente sobre cansaço pontual (oculto ao aluno pela LGPD).",
                "[\"Necessitou de auxílio\"]",
                "Acompanhar em confidencialidade.", false, agora
            ));
            comentarioRepository.save(new Comentario(
                elisa.getId(), profAna.getId(), dt1.getId(),
                "Queda de engajamento em aulas noturnas", "COMPORTAMENTO", "ATENCAO",
                "Apresentou dificuldades na integração assíncrona após duas ausências consecutivas.",
                "[\"Demonstrou dispersão\",\"Necessitou de auxílio\"]",
                "Encaminhar para sessão semanal de tutoria.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                elisa.getId(), profAna.getId(), dt1.getId(),
                "Queda progressiva nas avaliações", "DESEMPENHO", "NEGATIVO",
                "Nota caiu de 6.8 para 4.9 entre o diagnóstico e o projeto integrador.",
                "[\"Apresentou dificuldade persistente\"]",
                "Rever roteiro de exercícios práticos.", false, agora
            ));
            comentarioRepository.save(new Comentario(
                igor.getId(), profAna.getId(), dt1.getId(),
                "Faltas recorrentes e desmotivação", "COMPORTAMENTO", "NEGATIVO",
                "Ausência superior a 50% das aulas e entregas incompletas.",
                "[\"Baixa participação\"]",
                "Convocar conversa de acolhimento pedagógico urgente.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                igor.getId(), profAna.getId(), dt1.getId(),
                "Observação médica confidencial", "SAUDE", "ATENCAO",
                "Acompanhamento de saúde em curso informado à coordenação pedagógica.",
                "[\"Necessitou de auxílio\"]",
                "Flexibilizar prazos mediante atestado.", false, agora
            ));
            comentarioRepository.save(new Comentario(
                helena.getId(), profAna.getId(), dt1.getId(),
                "Oscilação em entregas práticas", "DESEMPENHO", "ATENCAO",
                "Bom entendimento teórico, porém atrasou entrega de testes unitários.",
                "[\"Demonstrou oscilação\"]",
                "Acompanhar checklist semanal de tarefas.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                lucas.getId(), profAna.getId(), dt1.getId(),
                "Atrasos frequentes no horário de entrada", "COMPORTAMENTO", "ATENCAO",
                "Chegou após o início em duas aulas seguidas.",
                "[\"Pontualidade em atenção\"]",
                "Orientar sobre organização pré-aula.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                nicolas.getId(), profBruno.getId(), dt2.getId(),
                "Queda acentuada em SQL e Flyway", "DESEMPENHO", "NEGATIVO",
                "Dificuldade em relacionamentos N:N e consultas de agregação.",
                "[\"Apresentou dificuldade persistente\"]",
                "Aplicar lista guiada de 3FN e JOINs.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                nicolas.getId(), profBruno.getId(), dt2.getId(),
                "Desengajamento social em atividades em dupla", "SOCIAL", "ATENCAO",
                "Evitou participação nos laboratórios em grupo nas últimas duas semanas.",
                "[\"Baixa interação em equipe\"]",
                "Integrar em grupo acolhedor na próxima prática.", false, agora
            ));
            comentarioRepository.save(new Comentario(
                pedro.getId(), profBruno.getId(), dt2.getId(),
                "Risco elevado de reprovação por falta", "COMPORTAMENTO", "NEGATIVO",
                "Faltou 4 das 6 aulas registradas e obteve queda nas notas.",
                "[\"Risco de evasão\"]",
                "Contato ativo imediato e plano de recuperação intensivo.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                pedro.getId(), profBruno.getId(), dt2.getId(),
                "Atendimento psicopedagógico sigiloso", "SAUDE", "ATENCAO",
                "Registro restrito ao docente para suporte emocional.",
                "[\"Apoio individualizado\"]",
                "Manter sigilo LGPD e acompanhamento.", false, agora
            ));
            comentarioRepository.save(new Comentario(
                thiago.getId(), profBruno.getId(), dt2.getId(),
                "Dificuldade na transição de modelos para PostgreSQL", "DESEMPENHO", "ATENCAO",
                "Média caiu para abaixo de 6.0 na terceira avaliação.",
                "[\"Necessitou de auxílio\"]",
                "Reforçar prática em aula de revisão.", true, agora
            ));
            comentarioRepository.save(new Comentario(
                mariana.getId(), profBruno.getId(), dt2.getId(),
                "Desempenho exemplar em Cloud e Banco", "DESEMPENHO", "POSITIVO",
                "Auxiliou colegas na configuração de Docker Compose e obteve 9.8 no projeto.",
                "[\"Compreendeu o conteúdo\",\"Liderança técnica\"]",
                "Convidar para apresentar estudo de caso na mostra.", true, agora
            ));

            // 6. Planos de Acompanhamento Pedagógico
            planoRepository.save(new PlanoAcompanhamento(
                elisa.getId(), profAna.getId(), dt1.getId(),
                "Dificuldade em integração assíncrona", "Atingir média >= 7.0 e frequência >= 75%",
                "Exercícios guiados de fetch/hooks e monitoria às terças",
                LocalDate.of(2026, 5, 19), LocalDate.of(2026, 6, 30),
                "EM_ACOMPANHAMENTO", "Participou da primeira tutoria"
            ));
            planoRepository.save(new PlanoAcompanhamento(
                igor.getId(), profAna.getId(), dt1.getId(),
                "Absenteísmo elevado (33%) e queda nas notas", "Elevar presença acima de 75% e recuperar conteúdo base",
                "Plano intensivo de reposição prática e contato semanal",
                LocalDate.of(2026, 5, 10), LocalDate.of(2026, 6, 30),
                "ABERTO", null
            ));
            planoRepository.save(new PlanoAcompanhamento(
                nicolas.getId(), profBruno.getId(), dt2.getId(),
                "Queda contínua em modelagem 3FN e SQL", "Estabilizar nota >= 6.5 na etapa final",
                "Bateria guiada de exercícios PostgreSQL no pgAdmin",
                LocalDate.of(2026, 5, 12), LocalDate.of(2026, 6, 28),
                "EM_ACOMPANHAMENTO", "Concluiu 2 de 4 listas práticas"
            ));
            planoRepository.save(new PlanoAcompanhamento(
                pedro.getId(), profBruno.getId(), dt2.getId(),
                "Desengajamento progressivo e faltas seguidas", "Evitar evasão e retomar entregas práticas",
                "Atendimento individual semanal e metas curtas por sprint",
                LocalDate.of(2026, 5, 8), LocalDate.of(2026, 6, 25),
                "ABERTO", null
            ));
            planoRepository.save(new PlanoAcompanhamento(
                thiago.getId(), profBruno.getId(), dt2.getId(),
                "Oscilação de desempenho e atraso em aulas", "Atingir média >= 7.0 até o encerramento do semestre",
                "Revisão pré-avaliação e acompanhamento de presença",
                LocalDate.of(2026, 5, 20), LocalDate.of(2026, 6, 30),
                "EM_ACOMPANHAMENTO", "Demonstrou melhora inicial na oficina prática"
            ));
        });
    }
}
