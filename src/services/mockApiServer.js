import {
  CORTE_PRESENCA_PERCENTUAL,
  STATUS_PRESENCA,
} from '../utils/checklists.js'
import {
  calcularMediaPonderada,
  calcularTaxaFrequencia,
  isPresencaContabilizada,
} from '../utils/academicMetrics.js'

const MOCK_STORAGE_KEY = 'edulytics.api-mock.v2'

function createSeedDatabase() {
  const professores = [
    { id: 1, usuarioId: 1, nomeCompleto: 'Ana Martins', formacao: 'Mestrado em Computação' },
    { id: 2, usuarioId: 2, nomeCompleto: 'Bruno Almeida', formacao: 'Engenharia de Dados & Cloud' },
    { id: 3, usuarioId: 3, nomeCompleto: 'Camila Nogueira', formacao: 'Especialista em Machine Learning' },
    { id: 4, usuarioId: 4, nomeCompleto: 'Rodrigo Teles', formacao: 'Engenharia de Controle e Automação' },
  ]

  const usuarios = [
    { id: 1, email: 'ana@exemplo.com', senha: '123456', cargo: 'Professor', ativo: true, professorId: 1, alunoId: null, nomeCompleto: 'Ana Martins' },
    { id: 2, email: 'bruno@exemplo.com', senha: '123456', cargo: 'Professor', ativo: true, professorId: 2, alunoId: null, nomeCompleto: 'Bruno Almeida' },
    { id: 3, email: 'camila@exemplo.com', senha: '123456', cargo: 'Professor', ativo: true, professorId: 3, alunoId: null, nomeCompleto: 'Camila Nogueira' },
    { id: 4, email: 'rodrigo@exemplo.com', senha: '123456', cargo: 'Professor', ativo: true, professorId: 4, alunoId: null, nomeCompleto: 'Rodrigo Teles' },
  ]

  const periodos = [
    { id: 1, nomePeriodo: '1º Semestre', anoLetivo: 2026, dataInicio: '2026-02-02', dataFim: '2026-07-10' },
    { id: 2, nomePeriodo: '2º Semestre', anoLetivo: 2026, dataInicio: '2026-08-03', dataFim: '2026-12-18' },
  ]

  const cursos = [
    {
      id: 1,
      nome: 'Tecnologia em Sistemas para Internet',
      descricao: 'Desenvolvimento web full stack, banco de dados e arquitetura em nuvem.',
      cargaHoraria: 2000,
      status: 'ATIVO',
    },
    {
      id: 2,
      nome: 'Análise e Desenvolvimento de Sistemas',
      descricao: 'Projeto, dados, testes e APIs REST.',
      cargaHoraria: 2400,
      status: 'ATIVO',
    },
    {
      id: 3,
      nome: 'Técnico em Ciência de Dados e IA',
      descricao: 'Estatística aplicada, pipelines ETL e modelos preditivos.',
      cargaHoraria: 1600,
      status: 'ATIVO',
    },
    {
      id: 4,
      nome: 'Técnico em Automação Industrial e IoT',
      descricao: 'CLPs, telemetria em tempo real e redes industriais.',
      cargaHoraria: 1800,
      status: 'ATIVO',
    },
  ]

  const turmas = [
    { id: 1, cursoId: 1, periodoId: 1, nomeTurma: 'TSI-1A', turno: 'NOTURNO' },
    { id: 2, cursoId: 2, periodoId: 1, nomeTurma: 'ADS-2B', turno: 'MATUTINO' },
    { id: 3, cursoId: 3, periodoId: 1, nomeTurma: 'CDS-1A', turno: 'VESPERTINO' },
    { id: 4, cursoId: 1, periodoId: 2, nomeTurma: 'TSI-2A', turno: 'NOTURNO' },
    { id: 5, cursoId: 4, periodoId: 2, nomeTurma: 'AUT-2A', turno: 'NOTURNO' },
  ]

  const disciplinas = [
    { id: 1, nome: 'Desenvolvimento Web com React', descricao: 'SPA, hooks, roteamento e REST.', cargaHoraria: 80 },
    { id: 2, nome: 'Banco de Dados Relacional', descricao: 'Modelagem ER, 3FN, SQL e Flyway.', cargaHoraria: 80 },
    { id: 3, nome: 'Arquitetura Cloud & DevOps', descricao: 'Containers Docker, CI/CD e AWS.', cargaHoraria: 60 },
    { id: 4, nome: 'Ciência de Dados Aplicada', descricao: 'ETL, correlação estatística e risco.', cargaHoraria: 60 },
    { id: 5, nome: 'Estatística & Machine Learning', descricao: 'Regressão OLS, classificação logística e métricas.', cargaHoraria: 80 },
    { id: 6, nome: 'Engenharia de Dados & ETL', descricao: 'Qualidade de dados, DuckDB, Parquet e pipelines.', cargaHoraria: 60 },
    { id: 7, nome: 'Arquitetura Microsserviços & APIs', descricao: 'Spring Boot, OpenAPI, JWT e observabilidade.', cargaHoraria: 80 },
    { id: 8, nome: 'CLPs, Sensores & Telemetria IoT', descricao: 'Supervisão industrial, MQTT e séries temporais.', cargaHoraria: 80 },
  ]

  const disciplinasTurma = [
    { id: 1, disciplinaId: 1, turmaId: 1 },
    { id: 2, disciplinaId: 2, turmaId: 2 },
    { id: 3, disciplinaId: 3, turmaId: 1 },
    { id: 4, disciplinaId: 4, turmaId: 2 },
    { id: 5, disciplinaId: 5, turmaId: 3 },
    { id: 6, disciplinaId: 6, turmaId: 3 },
    { id: 7, disciplinaId: 7, turmaId: 4 },
    { id: 8, disciplinaId: 8, turmaId: 5 },
  ]

  const professorDisciplinasTurma = [
    { professorId: 1, disciplinaTurmaId: 1 },
    { professorId: 1, disciplinaTurmaId: 3 },
    { professorId: 1, disciplinaTurmaId: 5 },
    { professorId: 1, disciplinaTurmaId: 7 },
    { professorId: 1, disciplinaTurmaId: 8 },
    { professorId: 2, disciplinaTurmaId: 2 },
    { professorId: 2, disciplinaTurmaId: 4 },
    { professorId: 2, disciplinaTurmaId: 6 },
    { professorId: 3, disciplinaTurmaId: 5 },
    { professorId: 3, disciplinaTurmaId: 7 },
    { professorId: 4, disciplinaTurmaId: 8 },
  ]

  // Espelha exatamente a massa de 38 estudantes de DevSeedConfig.java (IDs 1..4 preservam contratos de testes)
  const specsT1 = [
    { email: 'carla@exemplo.com', nome: 'Carla Souza', matricula: '2026001', nascimento: '2004-05-12', turmaId: 1, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE'], notas: [8.5, 9.0, 9.5] },
    { email: 'diego@exemplo.com', nome: 'Diego Lima', matricula: '2026002', nascimento: '2003-09-21', turmaId: 1, presencas: ['PRESENTE', 'ATRASO', 'PRESENTE', 'AUSENTE', 'PRESENTE', 'PRESENTE'], notas: [7.0, 7.6, 8.2] },
    { email: 'elisa@exemplo.com', nome: 'Elisa Costa', matricula: '2026003', nascimento: '2004-11-03', turmaId: 1, presencas: ['PRESENTE', 'FALTA_JUSTIFICADA', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'FALTA_JUSTIFICADA'], notas: [6.8, 5.6, 4.9] },
    { email: 'gabriel@exemplo.com', nome: 'Gabriel Mendes', matricula: '2026005', nascimento: '2003-03-14', turmaId: 1, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [9.0, 9.4, 9.7] },
    { email: 'helena@exemplo.com', nome: 'Helena Duarte', matricula: '2026006', nascimento: '2004-07-29', turmaId: 1, presencas: ['PRESENTE', 'AUSENTE', 'PRESENTE', 'ATRASO', 'AUSENTE', 'PRESENTE'], notas: [7.2, 6.9, 6.4] },
    { email: 'igor@exemplo.com', nome: 'Igor Nogueira', matricula: '2026007', nascimento: '2002-12-08', turmaId: 1, presencas: ['AUSENTE', 'PRESENTE', 'AUSENTE', 'FALTA_JUSTIFICADA', 'AUSENTE', 'AUSENTE'], notas: [5.5, 4.8, 3.9] },
    { email: 'juliana@exemplo.com', nome: 'Juliana Pires', matricula: '2026008', nascimento: '2004-01-19', turmaId: 1, presencas: ['PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [8.0, 8.5, 8.9] },
    { email: 'lucas@exemplo.com', nome: 'Lucas Ferreira', matricula: '2026009', nascimento: '2003-06-25', turmaId: 1, presencas: ['PRESENTE', 'ATRASO', 'ATRASO', 'AUSENTE', 'PRESENTE', 'AUSENTE'], notas: [6.5, 6.6, 6.5] },
    { email: 'bruna.campos@exemplo.com', nome: 'Bruna Campos', matricula: '2026017', nascimento: '2004-03-15', turmaId: 1, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO'], notas: [8.6, 8.9, 9.1] },
    { email: 'caio@exemplo.com', nome: 'Caio Monteiro', matricula: '2026018', nascimento: '2003-01-22', turmaId: 1, presencas: ['PRESENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'ATRASO', 'AUSENTE'], notas: [6.4, 5.8, 5.1] },
  ]

  const specsT2 = [
    { email: 'felipe@exemplo.com', nome: 'Felipe Rocha', matricula: '2026004', nascimento: '2002-08-18', turmaId: 2, presencas: ['PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [8.2, 8.6, 9.1] },
    { email: 'mariana@exemplo.com', nome: 'Mariana Alves', matricula: '2026010', nascimento: '2004-04-07', turmaId: 2, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [9.2, 9.5, 9.8] },
    { email: 'nicolas@exemplo.com', nome: 'Nicolas Barbosa', matricula: '2026011', nascimento: '2003-10-11', turmaId: 2, presencas: ['PRESENTE', 'AUSENTE', 'AUSENTE', 'PRESENTE', 'FALTA_JUSTIFICADA', 'AUSENTE'], notas: [6.2, 5.0, 4.2] },
    { email: 'olivia@exemplo.com', nome: 'Olívia Teixeira', matricula: '2026012', nascimento: '2004-02-23', turmaId: 2, presencas: ['PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'AUSENTE', 'PRESENTE'], notas: [7.6, 8.0, 8.4] },
    { email: 'pedro@exemplo.com', nome: 'Pedro Henrique', matricula: '2026013', nascimento: '2002-11-16', turmaId: 2, presencas: ['AUSENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'AUSENTE', 'PRESENTE'], notas: [5.2, 4.5, 4.0] },
    { email: 'rafaela@exemplo.com', nome: 'Rafaela Gomes', matricula: '2026014', nascimento: '2004-08-30', turmaId: 2, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE'], notas: [8.4, 8.7, 9.0] },
    { email: 'samuel@exemplo.com', nome: 'Samuel Ribeiro', matricula: '2026015', nascimento: '2003-05-05', turmaId: 2, presencas: ['PRESENTE', 'ATRASO', 'AUSENTE', 'PRESENTE', 'PRESENTE', 'ATRASO'], notas: [6.9, 6.8, 7.0] },
    { email: 'thiago@exemplo.com', nome: 'Thiago Cardoso', matricula: '2026016', nascimento: '2003-12-02', turmaId: 2, presencas: ['PRESENTE', 'FALTA_JUSTIFICADA', 'PRESENTE', 'AUSENTE', 'ATRASO', 'AUSENTE'], notas: [7.0, 6.2, 5.7] },
  ]

  const specsT3 = [
    { email: 'amanda.silva@exemplo.com', nome: 'Amanda Silva', matricula: '2026019', nascimento: '2004-06-10', turmaId: 3, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [9.1, 9.4, 9.6] },
    { email: 'bernardo@exemplo.com', nome: 'Bernardo Vieira', matricula: '2026020', nascimento: '2003-07-14', turmaId: 3, presencas: ['PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [8.1, 8.5, 8.8] },
    { email: 'clara.melo@exemplo.com', nome: 'Clara Melo', matricula: '2026021', nascimento: '2004-09-04', turmaId: 3, presencas: ['PRESENTE', 'ATRASO', 'PRESENTE', 'AUSENTE', 'PRESENTE', 'PRESENTE'], notas: [7.4, 7.6, 7.9] },
    { email: 'danilo.cruz@exemplo.com', nome: 'Danilo Cruz', matricula: '2026022', nascimento: '2002-10-28', turmaId: 3, presencas: ['PRESENTE', 'AUSENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'FALTA_JUSTIFICADA'], notas: [6.3, 5.4, 4.7] },
    { email: 'eduarda.luz@exemplo.com', nome: 'Eduarda Luz', matricula: '2026023', nascimento: '2004-01-08', turmaId: 3, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE'], notas: [8.7, 9.0, 9.2] },
    { email: 'fernando.dias@exemplo.com', nome: 'Fernando Dias', matricula: '2026024', nascimento: '2003-04-19', turmaId: 3, presencas: ['AUSENTE', 'PRESENTE', 'AUSENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE'], notas: [5.6, 4.9, 4.2] },
    { email: 'giovanna@exemplo.com', nome: 'Giovanna Ramos', matricula: '2026025', nascimento: '2004-12-13', turmaId: 3, presencas: ['PRESENTE', 'ATRASO', 'PRESENTE', 'AUSENTE', 'ATRASO', 'PRESENTE'], notas: [7.1, 7.0, 6.8] },
    { email: 'henrique@exemplo.com', nome: 'Henrique Moura', matricula: '2026026', nascimento: '2003-02-17', turmaId: 3, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE'], notas: [8.3, 8.6, 8.9] },
  ]

  const specsT4 = [
    { email: 'isabela.farias@exemplo.com', nome: 'Isabela Farias', matricula: '2026027', nascimento: '2004-03-27', turmaId: 4, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [9.0, 9.3, 9.7] },
    { email: 'joao.pacheco@exemplo.com', nome: 'João Pacheco', matricula: '2026028', nascimento: '2003-08-09', turmaId: 4, presencas: ['PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'AUSENTE', 'PRESENTE'], notas: [7.8, 8.1, 8.5] },
    { email: 'larissa.brito@exemplo.com', nome: 'Larissa Brito', matricula: '2026029', nascimento: '2004-05-22', turmaId: 4, presencas: ['PRESENTE', 'AUSENTE', 'PRESENTE', 'FALTA_JUSTIFICADA', 'PRESENTE', 'AUSENTE'], notas: [6.7, 6.1, 5.5] },
    { email: 'matheus.prado@exemplo.com', nome: 'Matheus Prado', matricula: '2026030', nascimento: '2002-09-15', turmaId: 4, presencas: ['AUSENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE'], notas: [5.4, 4.6, 4.1] },
    { email: 'natalia.costa@exemplo.com', nome: 'Natália Vasconcelos', matricula: '2026031', nascimento: '2004-11-20', turmaId: 4, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE'], notas: [8.5, 8.8, 9.1] },
    { email: 'otavio.reis@exemplo.com', nome: 'Otávio Reis', matricula: '2026032', nascimento: '2003-06-03', turmaId: 4, presencas: ['PRESENTE', 'ATRASO', 'AUSENTE', 'PRESENTE', 'PRESENTE', 'ATRASO'], notas: [7.2, 7.4, 7.6] },
  ]

  const specsT5 = [
    { email: 'paula.andrade@exemplo.com', nome: 'Paula Andrade', matricula: '2026033', nascimento: '2004-07-01', turmaId: 5, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'PRESENTE'], notas: [8.9, 9.2, 9.5] },
    { email: 'renan.correia@exemplo.com', nome: 'Renan Correia', matricula: '2026034', nascimento: '2003-10-26', turmaId: 5, presencas: ['PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE'], notas: [7.9, 8.2, 8.4] },
    { email: 'sofia.martins@exemplo.com', nome: 'Sofia Martins', matricula: '2026035', nascimento: '2004-04-18', turmaId: 5, presencas: ['PRESENTE', 'PRESENTE', 'AUSENTE', 'PRESENTE', 'AUSENTE', 'PRESENTE'], notas: [7.3, 6.8, 6.2] },
    { email: 'tiago.freitas@exemplo.com', nome: 'Tiago Freitas', matricula: '2026036', nascimento: '2002-12-30', turmaId: 5, presencas: ['AUSENTE', 'PRESENTE', 'AUSENTE', 'AUSENTE', 'FALTA_JUSTIFICADA', 'AUSENTE'], notas: [5.8, 4.9, 4.3] },
    { email: 'vitoria.lopes@exemplo.com', nome: 'Vitória Lopes', matricula: '2026037', nascimento: '2004-02-11', turmaId: 5, presencas: ['PRESENTE', 'PRESENTE', 'PRESENTE', 'ATRASO', 'PRESENTE', 'PRESENTE'], notas: [8.4, 8.8, 9.0] },
    { email: 'yuri.santana@exemplo.com', nome: 'Yuri Santana', matricula: '2026038', nascimento: '2003-09-25', turmaId: 5, presencas: ['PRESENTE', 'AUSENTE', 'ATRASO', 'PRESENTE', 'PRESENTE', 'AUSENTE'], notas: [6.9, 6.6, 6.4] },
  ]

  const orderedSpecs = [
    ...specsT1.slice(0, 3),
    specsT2[0],
    ...specsT1.slice(3),
    ...specsT2.slice(1),
    ...specsT3,
    ...specsT4,
    ...specsT5,
  ]

  const alunos = []
  const matriculas = []
  const alunoByEmail = new Map()
  let nextUsuarioId = usuarios.length + 1
  let nextAlunoId = 1
  let nextMatriculaId = 1

  for (const spec of orderedSpecs) {
    const alunoId = nextAlunoId++
    const usuarioId = nextUsuarioId++
    usuarios.push({
      id: usuarioId,
      email: spec.email,
      senha: '123456',
      cargo: 'Aluno',
      ativo: true,
      professorId: null,
      alunoId,
      nomeCompleto: spec.nome,
    })
    const alunoObj = {
      id: alunoId,
      usuarioId,
      nomeCompleto: spec.nome,
      matriculaEscolar: spec.matricula,
      dataIngresso: '2026-02-02',
      dataNascimento: spec.nascimento,
    }
    alunos.push(alunoObj)
    alunoByEmail.set(spec.email, { ...alunoObj, spec })
    matriculas.push({
      id: nextMatriculaId++,
      alunoId,
      turmaId: spec.turmaId,
      dataMatricula: spec.turmaId >= 4 ? '2026-08-03' : '2026-02-02',
      status: 'ATIVA',
    })
  }

  // Usuário inativo de teste (USU-003)
  usuarios.push({
    id: nextUsuarioId,
    email: 'inativo@exemplo.com',
    senha: '123456',
    cargo: 'Aluno',
    ativo: false,
    professorId: null,
    alunoId: 99,
    nomeCompleto: 'Usuário Inativo',
  })

  const turmasPlanosAula = [
    {
      disciplinaTurmaId: 1,
      professorId: 1,
      periodoId: 1,
      prefixo: 'Web React',
      datasAulas: ['2026-03-09', '2026-03-23', '2026-04-06', '2026-04-20', '2026-05-04', '2026-05-18'],
      temas: [
        'Componentes e Props React',
        'Estado, Hooks e Formulários',
        'Roteamento SPA e Context API',
        'Integração REST com JWT',
        'Tratamento RFC 7807 e Testes',
        'Build de Produção e NGINX',
      ],
      datasAv: ['2026-03-30', '2026-04-27', '2026-05-25'],
      specs: specsT1,
    },
    {
      disciplinaTurmaId: 2,
      professorId: 2,
      periodoId: 1,
      prefixo: 'Banco & Cloud',
      datasAulas: ['2026-03-10', '2026-03-24', '2026-04-07', '2026-04-21', '2026-05-05', '2026-05-19'],
      temas: [
        'Modelagem ER e Chaves',
        'Normalização 1FN, 2FN e 3FN',
        'Migrações Versionadas Flyway',
        'Constraints CHECK e LGPD',
        'Views SQL Analíticas e Índices',
        'Otimização EXPLAIN ANALYZE',
      ],
      datasAv: ['2026-03-31', '2026-04-28', '2026-05-26'],
      specs: specsT2,
    },
    {
      disciplinaTurmaId: 5,
      professorId: 3,
      periodoId: 1,
      prefixo: 'Ciência de Dados',
      datasAulas: ['2026-03-12', '2026-03-26', '2026-04-09', '2026-04-23', '2026-05-07', '2026-05-21'],
      temas: [
        'Estatística Descritiva e Boxplot',
        'Correlação de Pearson e Outliers',
        'Regressão Linear OLS',
        'Sigmoide e Risco Logístico',
        'Pipelines DuckDB e Validação',
        'Indicadores Preditivos em Produção',
      ],
      datasAv: ['2026-03-27', '2026-04-24', '2026-05-22'],
      specs: specsT3,
    },
    {
      disciplinaTurmaId: 7,
      professorId: 1,
      periodoId: 2,
      prefixo: 'Microsserviços',
      datasAulas: ['2026-08-10', '2026-08-24', '2026-09-14', '2026-09-28', '2026-10-05', '2026-10-19'],
      temas: [
        'Contratos REST e OpenAPI 3',
        'Segurança JWT e RBAC',
        'Persistência JPA e Índices',
        'Testes MockMvc e E2E',
        'Docker Multi-stage e Compose',
        'Observabilidade CloudWatch e TLS',
      ],
      datasAv: ['2026-08-31', '2026-09-29', '2026-10-26'],
      specs: specsT4,
    },
    {
      disciplinaTurmaId: 8,
      professorId: 4,
      periodoId: 2,
      prefixo: 'Automação IoT',
      datasAulas: ['2026-08-11', '2026-08-25', '2026-09-15', '2026-09-29', '2026-10-06', '2026-10-20'],
      temas: [
        'Arquitetura de CLPs e Sensores',
        'Protocolo MQTT e Gateways',
        'Leitura de Telemetria em Sala',
        'Detecção de Anomalias Térmicas',
        'Dashboards Operacionais Tempo Real',
        'Integração Nuvem AWS e Alarmes',
      ],
      datasAv: ['2026-08-28', '2026-09-30', '2026-10-27'],
      specs: specsT5,
    },
  ]

  const aulas = []
  const frequencias = []
  const avaliacoes = []
  const alunoAvaliacoes = []
  let nextAulaId = 1
  let nextFreqId = 1
  let nextAvId = 1
  let nextNotaId = 1

  const avTipos = [
    { sufixo: 'Prova Diagnóstica', tipo: 'PROVA', peso: 2.0 },
    { sufixo: 'Trabalho Prático', tipo: 'TRABALHO', peso: 1.5 },
    { sufixo: 'Projeto Integrador', tipo: 'PROJETO', peso: 2.5 },
  ]

  for (const cfg of turmasPlanosAula) {
    const aulasTurma = cfg.temas.map((tema, i) => {
      const aula = {
        id: nextAulaId++,
        disciplinaTurmaId: cfg.disciplinaTurmaId,
        professorId: cfg.professorId,
        dataAula: cfg.datasAulas[i],
        horarioInicio: '19:00',
        horarioFim: '20:40',
        conteudo: tema,
        status: 'REALIZADA',
      }
      aulas.push(aula)
      return aula
    })

    const avsTurma = avTipos.map((meta, i) => {
      const av = {
        id: nextAvId++,
        disciplinaTurmaId: cfg.disciplinaTurmaId,
        professorId: cfg.professorId,
        periodoId: cfg.periodoId,
        nomeAvaliacao: `${cfg.prefixo} — ${meta.sufixo}`,
        tipoAvaliacao: meta.tipo,
        descricao: `Avaliação continuada do módulo (${meta.tipo.toLowerCase()}).`,
        dataAvaliacao: cfg.datasAv[i],
        valorTotal: 10,
        peso: meta.peso,
        status: 'CORRIGIDA',
      }
      avaliacoes.push(av)
      return av
    })

    for (const spec of cfg.specs) {
      const aluno = alunoByEmail.get(spec.email)
      aulasTurma.forEach((aula, idx) => {
        const statusPresenca = spec.presencas[idx]
        const presente = statusPresenca === 'PRESENTE' || statusPresenca === 'ATRASO'
        frequencias.push({
          id: nextFreqId++,
          aulaId: aula.id,
          alunoId: aluno.id,
          statusPresenca,
          presente,
          justificativa:
            statusPresenca === 'FALTA_JUSTIFICADA'
              ? 'Declaração médica/trabalho entregue'
              : statusPresenca === 'ATRASO'
                ? 'Trânsito no trajeto'
                : '',
          checklistAula: presente ? ['Participou da aula', 'Realizou exercícios'] : [],
          observacao: statusPresenca === 'ATRASO' ? 'Chegou 15 min após o início' : '',
        })
      })

      avsTurma.forEach((av, idx) => {
        const nota = spec.notas[idx]
        alunoAvaliacoes.push({
          id: nextNotaId++,
          alunoId: aluno.id,
          avaliacaoId: av.id,
          nota,
          observacao:
            nota >= 8.0
              ? 'Ótimo domínio dos conceitos'
              : nota < 6.0
                ? 'Necessita revisão dirigida dos fundamentos'
                : 'Desempenho satisfatório',
        })
      })
    }
  }

  const aid = (email) => alunoByEmail.get(email).id

  const comentarios = [
    {
      id: 1,
      alunoId: aid('carla@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Excelente evolução na entrega',
      tipo: 'DESEMPENHO',
      classificacao: 'POSITIVO',
      descricao: 'Participou ativamente das revisões e entregou o protótipo React antes do prazo.',
      checklistItens: ['Compreendeu o conteúdo', 'Demonstrou evolução'],
      acaoAcompanhamento: 'Incentivar atuação como monitora na turma.',
      visivelAluno: true,
      dataComentario: '2026-03-25T20:00:00Z',
    },
    {
      id: 2,
      alunoId: aid('carla@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Anotação interna sigilosa',
      tipo: 'SAUDE',
      classificacao: 'ATENCAO',
      descricao: 'Relato privado ao docente sobre cansaço pontual (oculto ao aluno pela LGPD).',
      checklistItens: ['Necessitou de auxílio'],
      acaoAcompanhamento: 'Acompanhar em confidencialidade.',
      visivelAluno: false,
      dataComentario: '2026-04-10T20:00:00Z',
    },
    {
      id: 3,
      alunoId: aid('elisa@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Queda de engajamento em aulas noturnas',
      tipo: 'COMPORTAMENTO',
      classificacao: 'ATENCAO',
      descricao: 'Apresentou dificuldades na integração assíncrona após duas ausências consecutivas.',
      checklistItens: ['Demonstrou dispersão', 'Necessitou de auxílio'],
      acaoAcompanhamento: 'Encaminhar para sessão semanal de tutoria.',
      visivelAluno: true,
      dataComentario: '2026-04-15T20:00:00Z',
    },
    {
      id: 4,
      alunoId: aid('elisa@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Queda progressiva nas avaliações',
      tipo: 'DESEMPENHO',
      classificacao: 'NEGATIVO',
      descricao: 'Nota caiu de 6.8 para 4.9 entre o diagnóstico e o projeto integrador.',
      checklistItens: ['Apresentou dificuldade persistente'],
      acaoAcompanhamento: 'Rever roteiro de exercícios práticos.',
      visivelAluno: false,
      dataComentario: '2026-05-22T20:00:00Z',
    },
    {
      id: 5,
      alunoId: aid('igor@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Faltas recorrentes e desmotivação',
      tipo: 'COMPORTAMENTO',
      classificacao: 'NEGATIVO',
      descricao: 'Ausência superior a 50% das aulas e entregas incompletas.',
      checklistItens: ['Baixa participação'],
      acaoAcompanhamento: 'Convocar conversa de acolhimento pedagógico urgente.',
      visivelAluno: true,
      dataComentario: '2026-03-28T20:00:00Z',
    },
    {
      id: 6,
      alunoId: aid('igor@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Observação médica confidencial',
      tipo: 'SAUDE',
      classificacao: 'ATENCAO',
      descricao: 'Acompanhamento de saúde em curso informado à coordenação pedagógica.',
      checklistItens: ['Necessitou de auxílio'],
      acaoAcompanhamento: 'Flexibilizar prazos mediante atestado.',
      visivelAluno: false,
      dataComentario: '2026-05-14T20:00:00Z',
    },
    {
      id: 7,
      alunoId: aid('helena@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Oscilação em entregas práticas',
      tipo: 'DESEMPENHO',
      classificacao: 'ATENCAO',
      descricao: 'Bom entendimento teórico, porém atrasou entrega de testes unitários.',
      checklistItens: ['Demonstrou oscilação'],
      acaoAcompanhamento: 'Acompanhar checklist semanal de tarefas.',
      visivelAluno: true,
      dataComentario: '2026-04-22T20:00:00Z',
    },
    {
      id: 8,
      alunoId: aid('lucas@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Atrasos frequentes no horário de entrada',
      tipo: 'COMPORTAMENTO',
      classificacao: 'ATENCAO',
      descricao: 'Chegou após o início em duas aulas seguidas.',
      checklistItens: ['Pontualidade em atenção'],
      acaoAcompanhamento: 'Orientar sobre organização pré-aula.',
      visivelAluno: true,
      dataComentario: '2026-03-24T20:00:00Z',
    },
    {
      id: 9,
      alunoId: aid('caio@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      titulo: 'Queda de rendimento na reta final',
      tipo: 'DESEMPENHO',
      classificacao: 'NEGATIVO',
      descricao: 'Oscilou após abril e precisa reforçar consumo de APIs REST.',
      checklistItens: ['Apresentou dificuldade persistente'],
      acaoAcompanhamento: 'Aplicar roteiro guiado de revisão antes da prova substitutiva.',
      visivelAluno: true,
      dataComentario: '2026-05-19T20:00:00Z',
    },
    {
      id: 10,
      alunoId: aid('nicolas@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Queda acentuada em SQL e Flyway',
      tipo: 'DESEMPENHO',
      classificacao: 'NEGATIVO',
      descricao: 'Dificuldade em relacionamentos N:N e consultas de agregação.',
      checklistItens: ['Apresentou dificuldade persistente'],
      acaoAcompanhamento: 'Aplicar lista guiada de 3FN e JOINs.',
      visivelAluno: true,
      dataComentario: '2026-04-26T20:00:00Z',
    },
    {
      id: 11,
      alunoId: aid('nicolas@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Desengajamento social em atividades em dupla',
      tipo: 'SOCIAL',
      classificacao: 'ATENCAO',
      descricao: 'Evitou participação nos laboratórios em grupo nas últimas duas semanas.',
      checklistItens: ['Baixa interação em equipe'],
      acaoAcompanhamento: 'Integrar em grupo acolhedor na próxima prática.',
      visivelAluno: false,
      dataComentario: '2026-05-16T20:00:00Z',
    },
    {
      id: 12,
      alunoId: aid('pedro@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Risco elevado de reprovação por falta',
      tipo: 'COMPORTAMENTO',
      classificacao: 'NEGATIVO',
      descricao: 'Faltou 4 das 6 aulas registradas e obteve queda nas notas.',
      checklistItens: ['Risco de evasão'],
      acaoAcompanhamento: 'Contato ativo imediato e plano de recuperação intensivo.',
      visivelAluno: true,
      dataComentario: '2026-03-29T20:00:00Z',
    },
    {
      id: 13,
      alunoId: aid('pedro@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Atendimento psicopedagógico sigiloso',
      tipo: 'SAUDE',
      classificacao: 'ATENCAO',
      descricao: 'Registro restrito ao docente para suporte emocional.',
      checklistItens: ['Apoio individualizado'],
      acaoAcompanhamento: 'Manter sigilo LGPD e acompanhamento.',
      visivelAluno: false,
      dataComentario: '2026-05-11T20:00:00Z',
    },
    {
      id: 14,
      alunoId: aid('thiago@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Dificuldade na transição de modelos para PostgreSQL',
      tipo: 'DESEMPENHO',
      classificacao: 'ATENCAO',
      descricao: 'Média caiu para abaixo de 6.0 na terceira avaliação.',
      checklistItens: ['Necessitou de auxílio'],
      acaoAcompanhamento: 'Reforçar prática em aula de revisão.',
      visivelAluno: true,
      dataComentario: '2026-05-24T20:00:00Z',
    },
    {
      id: 15,
      alunoId: aid('mariana@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      titulo: 'Desempenho exemplar em Cloud e Banco',
      tipo: 'DESEMPENHO',
      classificacao: 'POSITIVO',
      descricao: 'Auxiliou colegas na configuração de Docker Compose e obteve 9.8 no projeto.',
      checklistItens: ['Compreendeu o conteúdo', 'Liderança técnica'],
      acaoAcompanhamento: 'Convidar para apresentar estudo de caso na mostra.',
      visivelAluno: true,
      dataComentario: '2026-05-25T20:00:00Z',
    },
    {
      id: 16,
      alunoId: aid('amanda.silva@exemplo.com'),
      professorId: 3,
      disciplinaTurmaId: 5,
      titulo: 'Destaque em modelagem estatística',
      tipo: 'DESEMPENHO',
      classificacao: 'POSITIVO',
      descricao: 'Construiu notebook de regressão linear OLS com documentação exemplar.',
      checklistItens: ['Compreendeu o conteúdo', 'Liderança técnica'],
      acaoAcompanhamento: 'Indicar para iniciação científica aplicada.',
      visivelAluno: true,
      dataComentario: '2026-04-25T20:00:00Z',
    },
    {
      id: 17,
      alunoId: aid('danilo.cruz@exemplo.com'),
      professorId: 3,
      disciplinaTurmaId: 5,
      titulo: 'Dificuldade progressiva em regressão e pipelines',
      tipo: 'DESEMPENHO',
      classificacao: 'NEGATIVO',
      descricao: 'Ausências em abril impactaram o projeto prático de ETL.',
      checklistItens: ['Apresentou dificuldade persistente'],
      acaoAcompanhamento: 'Agendar plantão de estatística básica.',
      visivelAluno: true,
      dataComentario: '2026-04-28T20:00:00Z',
    },
    {
      id: 18,
      alunoId: aid('fernando.dias@exemplo.com'),
      professorId: 3,
      disciplinaTurmaId: 5,
      titulo: 'Baixa assiduidade em ciência de dados',
      tipo: 'COMPORTAMENTO',
      classificacao: 'NEGATIVO',
      descricao: 'Frequência crítica (33%) com necessidade de contato familiar.',
      checklistItens: ['Risco de evasão'],
      acaoAcompanhamento: 'Acionar coordenação e abrir plano intensivo.',
      visivelAluno: true,
      dataComentario: '2026-05-18T20:00:00Z',
    },
    {
      id: 19,
      alunoId: aid('isabela.farias@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 7,
      titulo: 'Excelência em arquitetura REST e testes',
      tipo: 'DESEMPENHO',
      classificacao: 'POSITIVO',
      descricao: 'Implementou suíte MockMvc completa e ajudou o time no CI.',
      checklistItens: ['Compreendeu o conteúdo', 'Demonstrou evolução'],
      acaoAcompanhamento: 'Manter papel de referência técnica na turma.',
      visivelAluno: true,
      dataComentario: '2026-09-20T20:00:00Z',
    },
    {
      id: 20,
      alunoId: aid('larissa.brito@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 7,
      titulo: 'Oscilação entre módulos no 2º semestre',
      tipo: 'DESEMPENHO',
      classificacao: 'ATENCAO',
      descricao: 'Bom desempenho em agosto, queda pontual em setembro após faltas.',
      checklistItens: ['Demonstrou oscilação'],
      acaoAcompanhamento: 'Revisar integração JPA e validações RFC 7807.',
      visivelAluno: true,
      dataComentario: '2026-09-29T20:00:00Z',
    },
    {
      id: 21,
      alunoId: aid('matheus.prado@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 7,
      titulo: 'Absenteísmo em microsserviços',
      tipo: 'COMPORTAMENTO',
      classificacao: 'NEGATIVO',
      descricao: 'Perdeu laboratórios de Docker e segurança JWT.',
      checklistItens: ['Baixa participação', 'Risco de evasão'],
      acaoAcompanhamento: 'Tutoria semanal obrigatória em outubro.',
      visivelAluno: true,
      dataComentario: '2026-10-12T20:00:00Z',
    },
    {
      id: 22,
      alunoId: aid('sofia.martins@exemplo.com'),
      professorId: 4,
      disciplinaTurmaId: 8,
      titulo: 'Atenção na programação de CLPs',
      tipo: 'DESEMPENHO',
      classificacao: 'ATENCAO',
      descricao: 'Precisa reforçar lógica ladder e leitura de sensores analógicos.',
      checklistItens: ['Necessitou de auxílio'],
      acaoAcompanhamento: 'Prática supervisionada no laboratório de automação.',
      visivelAluno: true,
      dataComentario: '2026-09-18T20:00:00Z',
    },
    {
      id: 23,
      alunoId: aid('tiago.freitas@exemplo.com'),
      professorId: 4,
      disciplinaTurmaId: 8,
      titulo: 'Risco alto em telemetria industrial',
      tipo: 'COMPORTAMENTO',
      classificacao: 'NEGATIVO',
      descricao: 'Frequência abaixo de 50% e entregas atrasadas em outubro.',
      checklistItens: ['Baixa participação'],
      acaoAcompanhamento: 'Plano imediato de reposição prática no laboratório.',
      visivelAluno: true,
      dataComentario: '2026-10-21T20:00:00Z',
    },
  ]

  const planos = [
    {
      id: 1,
      alunoId: aid('elisa@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      dificuldade: 'Dificuldade em integração assíncrona',
      objetivo: 'Atingir média >= 7.0 e frequência >= 75%',
      acaoProposta: 'Exercícios guiados de fetch/hooks e monitoria às terças',
      dataInicio: '2026-05-19',
      prazo: '2026-06-30',
      status: 'EM_ACOMPANHAMENTO',
      resultado: 'Participou da primeira tutoria',
    },
    {
      id: 2,
      alunoId: aid('igor@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      dificuldade: 'Absenteísmo elevado (33%) e queda nas notas',
      objetivo: 'Elevar presença acima de 75% e recuperar conteúdo base',
      acaoProposta: 'Plano intensivo de reposição prática e contato semanal',
      dataInicio: '2026-05-10',
      prazo: '2026-06-30',
      status: 'PENDENTE',
      resultado: '',
    },
    {
      id: 3,
      alunoId: aid('caio@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 1,
      dificuldade: 'Queda de notas no módulo REST',
      objetivo: 'Estabilizar nota >= 6.5 até o fechamento',
      acaoProposta: 'Lista dirigida de consumo de APIs e revisão semanal',
      dataInicio: '2026-05-20',
      prazo: '2026-06-28',
      status: 'EM_ACOMPANHAMENTO',
      resultado: 'Entregou 1ª atividade complementar',
    },
    {
      id: 4,
      alunoId: aid('nicolas@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      dificuldade: 'Queda contínua em modelagem 3FN e SQL',
      objetivo: 'Estabilizar nota >= 6.5 na etapa final',
      acaoProposta: 'Bateria guiada de exercícios PostgreSQL no pgAdmin',
      dataInicio: '2026-05-12',
      prazo: '2026-06-28',
      status: 'EM_ACOMPANHAMENTO',
      resultado: 'Concluiu 2 de 4 listas práticas',
    },
    {
      id: 5,
      alunoId: aid('pedro@exemplo.com'),
      professorId: 2,
      disciplinaTurmaId: 2,
      dificuldade: 'Desengajamento progressivo e faltas seguidas',
      objetivo: 'Evitar evasão e retomar entregas práticas',
      acaoProposta: 'Atendimento individual semanal e metas curtas por sprint',
      dataInicio: '2026-05-08',
      prazo: '2026-06-25',
      status: 'PENDENTE',
      resultado: '',
    },
    {
      id: 6,
      alunoId: aid('danilo.cruz@exemplo.com'),
      professorId: 3,
      disciplinaTurmaId: 5,
      dificuldade: 'Queda em estatística aplicada e ETL',
      objetivo: 'Recuperar frequência >= 75% e média >= 6.5',
      acaoProposta: 'Plantão semanal de análise exploratória e validação',
      dataInicio: '2026-05-15',
      prazo: '2026-06-30',
      status: 'EM_ACOMPANHAMENTO',
      resultado: 'Realizou revisão dos notebooks',
    },
    {
      id: 7,
      alunoId: aid('matheus.prado@exemplo.com'),
      professorId: 1,
      disciplinaTurmaId: 7,
      dificuldade: 'Faltas recorrentes em Microsserviços',
      objetivo: 'Retomar entregas Docker e APIs REST',
      acaoProposta: 'Acompanhamento semanal com checklist prático',
      dataInicio: '2026-10-14',
      prazo: '2026-11-30',
      status: 'PENDENTE',
      resultado: '',
    },
    {
      id: 8,
      alunoId: aid('tiago.freitas@exemplo.com'),
      professorId: 4,
      disciplinaTurmaId: 8,
      dificuldade: 'Absenteísmo em Automação IoT',
      objetivo: 'Elevar presença e concluir práticas de sensores',
      acaoProposta: 'Sessões práticas em bancada de laboratório',
      dataInicio: '2026-10-22',
      prazo: '2026-11-30',
      status: 'PENDENTE',
      resultado: '',
    },
  ]

  return {
    nextIds: {
      aula: nextAulaId,
      frequencia: nextFreqId,
      avaliacao: nextAvId,
      alunoAvaliacao: nextNotaId,
      comentario: comentarios.length + 1,
      plano: planos.length + 1,
    },
    usuarios,
    professores,
    alunos,
    periodos,
    cursos,
    turmas,
    disciplinas,
    disciplinasTurma,
    professorDisciplinasTurma,
    matriculas,
    aulas,
    frequencias,
    avaliacoes,
    alunoAvaliacoes,
    comentarios,
    planos,
  }
}

function loadDb() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(MOCK_STORAGE_KEY)
      if (saved) return JSON.parse(saved)
    }
  } catch {
    // Ignora storage bloqueado
  }
  return createSeedDatabase()
}

let db = loadDb()

function saveDb() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(db))
    }
  } catch {
    // Ignora storage bloqueado
  }
}

export function resetMockDb() {
  db = createSeedDatabase()
  saveDb()
}

function problem(status, title, detail, errors = null) {
  return { status, title, detail, errors }
}

function encodeToken(usuario) {
  const payload = JSON.stringify({
    sub: usuario.id,
    email: usuario.email,
    cargo: usuario.cargo,
    professorId: usuario.professorId,
    alunoId: usuario.alunoId,
  })
  return `mock.${encodeURIComponent(payload).replaceAll('.', '%2E')}.sig`
}

function decodeToken(token) {
  if (!token || !String(token).startsWith('mock.')) return null
  try {
    const encoded = String(token).split('.')[1]
    const parsed = JSON.parse(decodeURIComponent(encoded))
    return db.usuarios.find((u) => u.id === parsed.sub) || null
  } catch {
    return null
  }
}

function requireAuth(token) {
  const user = decodeToken(token)
  if (!user) throw problem(401, 'Não autenticado', 'Token ausente ou inválido.')
  if (!user.ativo) throw problem(403, 'Acesso bloqueado', 'Usuário inativo.')
  return user
}

function requireProfessor(user) {
  if (user.cargo !== 'Professor') {
    throw problem(403, 'Acesso negado', 'Apenas docentes podem executar esta operação.')
  }
}

function paginate(items, query = {}) {
  const page = Math.max(0, Number(query.page ?? 0))
  const size = Math.min(100, Math.max(1, Number(query.size ?? 20)))
  const start = page * size
  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / size)),
  }
}

function enrichDisciplinaTurma(dt) {
  const disciplina = db.disciplinas.find((d) => d.id === dt.disciplinaId)
  const turma = db.turmas.find((t) => t.id === dt.turmaId)
  const curso = turma ? db.cursos.find((c) => c.id === turma.cursoId) : null
  const periodo = turma ? db.periodos.find((p) => p.id === turma.periodoId) : null
  return {
    disciplinaTurmaId: dt.id,
    turmaId: dt.turmaId,
    turmaNome: turma?.nomeTurma || '',
    cursoId: curso?.id || null,
    cursoNome: curso?.nome || '',
    periodoId: periodo?.id || null,
    disciplina: disciplina
      ? {
          id: disciplina.id,
          nome: disciplina.nome,
          descricao: disciplina.descricao,
          cargaHoraria: disciplina.cargaHoraria,
        }
      : null,
  }
}

function filterContextIds(query = {}) {
  let dts = [...db.disciplinasTurma]
  if (query.cursoId) {
    const turmaIds = db.turmas.filter((t) => t.cursoId === Number(query.cursoId)).map((t) => t.id)
    dts = dts.filter((dt) => turmaIds.includes(dt.turmaId))
  }
  if (query.periodoId) {
    const turmaIdsPeriodo = db.turmas.filter((t) => t.periodoId === Number(query.periodoId)).map((t) => t.id)
    dts = dts.filter((dt) => turmaIdsPeriodo.includes(dt.turmaId))
  }
  if (query.turmaId) {
    dts = dts.filter((dt) => dt.turmaId === Number(query.turmaId))
  }
  if (query.disciplinaTurmaId) {
    dts = dts.filter((dt) => dt.id === Number(query.disciplinaTurmaId))
  }
  return new Set(dts.map((dt) => dt.id))
}

function matchesMockPeriodoLetivo(dateIso, periodoObj) {
  if (!periodoObj || !dateIso) return true
  const d = String(dateIso).slice(0, 10)
  return d >= periodoObj.dataInicio && d <= periodoObj.dataFim
}

function computeIndicators(query = {}) {
  const periodoObj = query.periodoId ? db.periodos.find((p) => p.id === Number(query.periodoId)) || null : null
  const dtIds = filterContextIds(query)
  const aulas = db.aulas.filter(
    (a) =>
      dtIds.has(a.disciplinaTurmaId) &&
      (!query.dataInicio || a.dataAula >= query.dataInicio) &&
      (!query.dataFim || a.dataAula <= query.dataFim) &&
      (!query.periodo || a.dataAula.startsWith(query.periodo)),
  )
  const aulaMap = new Map(aulas.map((a) => [a.id, a]))
  const freqs = db.frequencias.filter(
    (f) => aulaMap.has(f.aulaId) && (!query.alunoId || f.alunoId === Number(query.alunoId)),
  )

  const avaliacoes = db.avaliacoes.filter(
    (av) =>
      dtIds.has(av.disciplinaTurmaId) &&
      (!query.periodoId || av.periodoId === Number(query.periodoId)) &&
      (!query.dataInicio || String(av.dataAvaliacao) >= query.dataInicio) &&
      (!query.dataFim || String(av.dataAvaliacao) <= query.dataFim) &&
      (!query.periodo || String(av.dataAvaliacao).startsWith(query.periodo)),
  )
  const avMap = new Map(avaliacoes.map((av) => [av.id, av]))
  const notasRaw = db.alunoAvaliacoes
    .filter((aa) => avMap.has(aa.avaliacaoId) && (!query.alunoId || aa.alunoId === Number(query.alunoId)))
    .map((aa) => {
      const av = avMap.get(aa.avaliacaoId)
      return { ...aa, valorTotal: av.valorTotal, peso: av.peso }
    })

  const comentarios = db.comentarios.filter(
    (c) =>
      (c.disciplinaTurmaId === null || dtIds.has(c.disciplinaTurmaId)) &&
      (!query.alunoId || c.alunoId === Number(query.alunoId)) &&
      (!query.periodo || String(c.dataComentario).startsWith(query.periodo)) &&
      matchesMockPeriodoLetivo(c.dataComentario, periodoObj),
  )

  const alunoIdsComRegistro = [...new Set(freqs.map((f) => f.alunoId))]
  const alertas = []
  let abaixoCorte = 0

  for (const alunoId of alunoIdsComRegistro) {
    const regs = freqs.filter((f) => f.alunoId === alunoId)
    const taxa = calcularTaxaFrequencia(regs)
    const dificuldades = comentarios.filter(
      (c) => c.alunoId === alunoId && (c.classificacao === 'ATENCAO' || c.classificacao === 'NEGATIVO'),
    ).length
    if (taxa !== null && taxa < CORTE_PRESENCA_PERCENTUAL) abaixoCorte += 1
    if ((taxa !== null && taxa < CORTE_PRESENCA_PERCENTUAL) || dificuldades > 0) {
      const aluno = db.alunos.find((a) => a.id === alunoId)
      alertas.push({
        alunoId,
        alunoNome: aluno?.nomeCompleto || `Aluno #${alunoId}`,
        taxaFrequencia: taxa,
        dificuldadesRegistradas: dificuldades,
      })
    }
  }

  const porCategoria = comentarios.reduce((acc, item) => {
    acc[item.tipo] = (acc[item.tipo] || 0) + 1
    return acc
  }, {})

  return {
    taxaFrequenciaMedia: calcularTaxaFrequencia(freqs),
    percentualAbaixoLimite: alunoIdsComRegistro.length
      ? Math.round((abaixoCorte * 100) / alunoIdsComRegistro.length)
      : null,
    limitePresencaPercentual: CORTE_PRESENCA_PERCENTUAL,
    mediaNotasPonderada: calcularMediaPonderada(notasRaw),
    totalAulasRegistradas: aulas.length,
    totalAlunosAvaliados: new Set(notasRaw.map((n) => n.alunoId)).size,
    totalComentarios: comentarios.length,
    comentariosPorTipo: porCategoria,
    alertas,
  }
}

export async function handleMockRequest({ method = 'GET', path, query = {}, body = {}, token }) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`

  // 1. Auth
  if (method === 'POST' && cleanPath === '/auth/login') {
    const email = String(body?.email || '').trim().toLowerCase()
    const senha = String(body?.senha || '')
    const user = db.usuarios.find((u) => u.email.toLowerCase() === email && u.senha === senha)
    if (!user) {
      throw problem(401, 'Credenciais inválidas', 'E-mail ou senha incorretos.')
    }
    if (!user.ativo) {
      throw problem(403, 'Usuário inativo', 'Esta conta foi desativada pela instituição.')
    }
    return {
      accessToken: encodeToken(user),
      tokenType: 'Bearer',
      expiresIn: 28800,
      usuario: {
        idUsuario: user.id,
        email: user.email,
        cargo: user.cargo,
        professorId: user.professorId,
        alunoId: user.alunoId,
        nomeCompleto: user.nomeCompleto,
      },
    }
  }

  if (method === 'GET' && cleanPath === '/auth/me') {
    const user = requireAuth(token)
    return {
      idUsuario: user.id,
      email: user.email,
      cargo: user.cargo,
      professorId: user.professorId,
      alunoId: user.alunoId,
      nomeCompleto: user.nomeCompleto,
    }
  }

  if (method === 'POST' && cleanPath === '/auth/logout') {
    requireAuth(token)
    return null
  }

  const user = requireAuth(token)

  // 2. Estrutura Acadêmica
  if (method === 'GET' && cleanPath === '/cursos') {
    let list = db.cursos.map((c) => {
      const turmaIds = db.turmas.filter((t) => t.cursoId === c.id).map((t) => t.id)
      const totalAlunos = new Set(
        db.matriculas.filter((m) => turmaIds.includes(m.turmaId) && m.status === 'ATIVA').map((m) => m.alunoId),
      ).size
      return { ...c, totalAlunos }
    })

    if (query.somenteMeus === true || query.somenteMeus === 'true') {
      if (user.cargo === 'Professor') {
        const dtIds = db.professorDisciplinasTurma
          .filter((p) => p.professorId === user.professorId)
          .map((p) => p.disciplinaTurmaId)
        const turmaIds = db.disciplinasTurma.filter((dt) => dtIds.includes(dt.id)).map((dt) => dt.turmaId)
        const cursoIds = new Set(db.turmas.filter((t) => turmaIds.includes(t.id)).map((t) => t.cursoId))
        list = list.filter((c) => cursoIds.has(c.id))
      }
    }
    if (query.status && query.status !== 'Todos') {
      list = list.filter((c) => c.status === query.status)
    }
    if (query.q) {
      const q = String(query.q).toLocaleLowerCase('pt-BR')
      list = list.filter((c) => `${c.nome} ${c.descricao}`.toLocaleLowerCase('pt-BR').includes(q))
    }
    if (query.sort === 'nome_desc') list.sort((a, b) => b.nome.localeCompare(a.nome, 'pt-BR'))
    else if (query.sort === 'alunos_desc') list.sort((a, b) => b.totalAlunos - a.totalAlunos)
    else list.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

    return paginate(list, query)
  }

  if (method === 'GET' && cleanPath === '/periodos') {
    return db.periodos
  }

  let match
  if (method === 'GET' && (match = cleanPath.match(/^\/cursos\/(\d+)\/turmas$/))) {
    const cursoId = Number(match[1])
    if (!db.cursos.some((c) => c.id === cursoId)) {
      throw problem(404, 'Curso não encontrado', `Curso ${cursoId} não existe.`)
    }
    return db.turmas.filter((t) => t.cursoId === cursoId && (!query.periodoId || t.periodoId === Number(query.periodoId)))
  }

  if (method === 'GET' && (match = cleanPath.match(/^\/turmas\/(\d+)\/disciplinas$/))) {
    const turmaId = Number(match[1])
    if (!db.turmas.some((t) => t.id === turmaId)) {
      throw problem(404, 'Turma não encontrada', `Turma ${turmaId} não existe.`)
    }
    return db.disciplinasTurma.filter((dt) => dt.turmaId === turmaId).map(enrichDisciplinaTurma)
  }

  if (method === 'GET' && (match = cleanPath.match(/^\/turmas\/(\d+)\/alunos$/))) {
    requireProfessor(user)
    const turmaId = Number(match[1])
    const status = String(query.status || 'ATIVA').toUpperCase()
    const mats = db.matriculas.filter((m) => m.turmaId === turmaId && (status === 'TODOS' || m.status === status))
    return mats.map((m) => {
      const a = db.alunos.find((item) => item.id === m.alunoId)
      return {
        alunoId: a.id,
        matriculaId: m.id,
        nomeCompleto: a.nomeCompleto,
        matriculaEscolar: a.matriculaEscolar,
        statusMatricula: m.status,
      }
    })
  }

  if (method === 'PATCH' && (match = cleanPath.match(/^\/matriculas\/(\d+)\/status$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const mat = db.matriculas.find((m) => m.id === id)
    if (!mat) throw problem(404, 'Matrícula não encontrada', `Matrícula ${id} não existe.`)
    const acao = String(body?.acao || '').trim().toUpperCase()
    if (acao === 'CONCLUIR') {
      if (mat.status === 'CANCELADA' || mat.status === 'TRANCADA') {
        throw problem(422, 'Transição inválida', `Matrícula ${mat.status} não pode ser concluída.`)
      }
      mat.status = 'CONCLUIDA'
    } else if (acao === 'CANCELAR') {
      if (mat.status === 'CONCLUIDA') {
        throw problem(422, 'Transição inválida', 'Matrícula concluída não pode ser cancelada.')
      }
      mat.status = 'CANCELADA'
      mat.dataDesligamento = new Date().toISOString().slice(0, 10)
    } else if (acao === 'TRANCAR') {
      if (mat.status === 'CANCELADA' || mat.status === 'CONCLUIDA') {
        throw problem(422, 'Transição inválida', `Matrícula ${mat.status} não pode ser trancada.`)
      }
      mat.status = 'TRANCADA'
    } else if (acao === 'REATIVAR') {
      if (mat.status === 'ATIVA') {
        throw problem(422, 'Transição inválida', 'Matrícula já está ativa.')
      }
      mat.status = 'ATIVA'
      mat.dataDesligamento = null
    } else {
      throw problem(422, 'Ação inválida', 'Informe CONCLUIR, CANCELAR, TRANCAR ou REATIVAR.')
    }
    saveDb()
    return mat
  }

  if (method === 'GET' && cleanPath === '/alunos') {
    requireProfessor(user)
    let list = db.alunos.map((a) => {
      const mats = db.matriculas.filter((m) => m.alunoId === a.id && m.status === 'ATIVA')
      const turmaIds = mats.map((m) => m.turmaId)
      const cursoIds = db.turmas.filter((t) => turmaIds.includes(t.id)).map((t) => t.cursoId)
      return { ...a, turmaIds, cursoIds }
    })
    if (query.turmaId) list = list.filter((a) => a.turmaIds.includes(Number(query.turmaId)))
    if (query.cursoId) list = list.filter((a) => a.cursoIds.includes(Number(query.cursoId)))
    if (query.q) {
      const q = String(query.q).toLocaleLowerCase('pt-BR')
      list = list.filter((a) => `${a.nomeCompleto} ${a.matriculaEscolar}`.toLocaleLowerCase('pt-BR').includes(q))
    }
    return paginate(list, query)
  }

  // 3. Aulas e Frequência
  if (method === 'GET' && cleanPath === '/aulas') {
    let list = [...db.aulas]
    if (query.disciplinaTurmaId) list = list.filter((a) => a.disciplinaTurmaId === Number(query.disciplinaTurmaId))
    if (query.professorId) list = list.filter((a) => a.professorId === Number(query.professorId))
    if (query.status) list = list.filter((a) => a.status === query.status)
    if (query.periodo) list = list.filter((a) => a.dataAula.startsWith(query.periodo))
    list = list.map((a) => {
      const dt = enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === a.disciplinaTurmaId))
      const prof = db.professores.find((p) => p.id === a.professorId)
      return {
        ...a,
        disciplinaNome: dt?.disciplina?.nome || '',
        turmaNome: dt?.turmaNome || '',
        turmaId: dt?.turmaId || null,
        professorNome: prof?.nomeCompleto || '',
      }
    })
    list.sort((a, b) => b.dataAula.localeCompare(a.dataAula) || b.id - a.id)
    return paginate(list, query)
  }

  if (method === 'POST' && cleanPath === '/aulas') {
    requireProfessor(user)
    if (!body.disciplinaTurmaId || !body.dataAula || !body.horarioInicio || !body.horarioFim) {
      throw problem(400, 'Dados inválidos', 'Campos obrigatórios da aula ausentes.')
    }
    if (body.horarioFim <= body.horarioInicio) {
      throw problem(422, 'Horário inválido', 'O horário final deve ser posterior ao inicial.', {
        horarioFim: 'Deve ser maior que o horário de início.',
      })
    }
    const aula = {
      id: db.nextIds.aula++,
      disciplinaTurmaId: Number(body.disciplinaTurmaId),
      professorId: user.professorId,
      dataAula: body.dataAula,
      horarioInicio: body.horarioInicio,
      horarioFim: body.horarioFim,
      conteudo: body.conteudo || '',
      status: body.status || 'PLANEJADA',
    }
    db.aulas.push(aula)
    saveDb()
    return aula
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/aulas\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const aula = db.aulas.find((a) => a.id === id)
    if (!aula) throw problem(404, 'Aula não encontrada', `Aula ${id} não existe.`)
    if (body.horarioFim && body.horarioInicio && body.horarioFim <= body.horarioInicio) {
      throw problem(422, 'Horário inválido', 'O horário final deve ser posterior ao inicial.')
    }
    Object.assign(aula, {
      dataAula: body.dataAula ?? aula.dataAula,
      horarioInicio: body.horarioInicio ?? aula.horarioInicio,
      horarioFim: body.horarioFim ?? aula.horarioFim,
      conteudo: body.conteudo ?? aula.conteudo,
      status: body.status ?? aula.status,
    })
    saveDb()
    return aula
  }

  if (method === 'PATCH' && (match = cleanPath.match(/^\/aulas\/(\d+)\/realizar$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const aula = db.aulas.find((a) => a.id === id)
    if (!aula) throw problem(404, 'Aula não encontrada', `Aula ${id} não existe.`)
    if (aula.status === 'CANCELADA') {
      throw problem(422, 'Transição inválida', 'Não é possível realizar uma aula cancelada.')
    }
    const conteudoFinal = body?.conteudo !== undefined ? String(body.conteudo).trim() : String(aula.conteudo || '').trim()
    if (!conteudoFinal) {
      throw problem(422, 'Conteúdo obrigatório', 'Informe o conteúdo ministrado para marcar a aula como realizada.', {
        conteudo: 'O conteúdo é obrigatório para realizar a aula.',
      })
    }
    aula.conteudo = conteudoFinal
    aula.status = 'REALIZADA'
    saveDb()
    return aula
  }

  if (method === 'PATCH' && (match = cleanPath.match(/^\/aulas\/(\d+)\/cancelar$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const aula = db.aulas.find((a) => a.id === id)
    if (!aula) throw problem(404, 'Aula não encontrada', `Aula ${id} não existe.`)
    if (aula.status === 'REALIZADA') {
      throw problem(422, 'Transição inválida', 'Não é possível cancelar uma aula já realizada.')
    }
    aula.status = 'CANCELADA'
    saveDb()
    return aula
  }

  if (method === 'DELETE' && (match = cleanPath.match(/^\/aulas\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const idx = db.aulas.findIndex((a) => a.id === id)
    if (idx < 0) throw problem(404, 'Aula não encontrada', `Aula ${id} não existe.`)
    db.aulas.splice(idx, 1)
    db.frequencias = db.frequencias.filter((f) => f.aulaId !== id)
    saveDb()
    return null
  }

  if (method === 'GET' && (match = cleanPath.match(/^\/aulas\/(\d+)\/frequencias$/))) {
    const aulaId = Number(match[1])
    if (!db.aulas.some((a) => a.id === aulaId)) {
      throw problem(404, 'Aula não encontrada', `Aula ${aulaId} não existe.`)
    }
    let rows = db.frequencias.filter((f) => f.aulaId === aulaId)
    if (user.cargo === 'Aluno') rows = rows.filter((f) => f.alunoId === user.alunoId)
    return rows.map((f) => ({
      ...f,
      alunoNome: db.alunos.find((a) => a.id === f.alunoId)?.nomeCompleto || '',
    }))
  }

  if (method === 'POST' && (match = cleanPath.match(/^\/aulas\/(\d+)\/frequencias$/))) {
    requireProfessor(user)
    const aulaId = Number(match[1])
    if (!db.aulas.some((a) => a.id === aulaId)) {
      throw problem(404, 'Aula não encontrada', `Aula ${aulaId} não existe.`)
    }
    const itens = Array.isArray(body?.itens) ? body.itens : []
    if (!itens.length) {
      throw problem(400, 'Lista vazia', 'Selecione ao menos um aluno para registrar a chamada.')
    }
    const vistos = new Set()
    for (const item of itens) {
      const aid = Number(item.alunoId)
      if (vistos.has(aid)) {
        throw problem(409, 'Aluno duplicado', `O aluno ${aid} apareceu mais de uma vez na chamada.`)
      }
      vistos.add(aid)
    }

    const resultados = []
    for (const item of itens) {
      const alunoId = Number(item.alunoId)
      const statusPresenca = item.statusPresenca || STATUS_PRESENCA.PRESENTE
      const justificativa = String(item.justificativa || '').trim()
      if (statusPresenca === STATUS_PRESENCA.FALTA_JUSTIFICADA && !justificativa) {
        throw problem(
          422,
          'Justificativa obrigatória',
          'Para registrar FALTA_JUSTIFICADA é obrigatório preencher a justificativa.',
        )
      }
      const presente = isPresencaContabilizada({ statusPresenca })
      const existente = db.frequencias.find((f) => f.aulaId === aulaId && f.alunoId === alunoId)
      if (existente) {
        Object.assign(existente, {
          statusPresenca,
          presente,
          justificativa,
          checklistAula: Array.isArray(item.checklistAula) ? item.checklistAula : [],
          observacao: item.observacao || '',
        })
        resultados.push({ ...existente, alunoNome: db.alunos.find((a) => a.id === alunoId)?.nomeCompleto || '' })
      } else {
        const novo = {
          id: db.nextIds.frequencia++,
          aulaId,
          alunoId,
          statusPresenca,
          presente,
          justificativa,
          checklistAula: Array.isArray(item.checklistAula) ? item.checklistAula : [],
          observacao: item.observacao || '',
        }
        db.frequencias.push(novo)
        resultados.push({ ...novo, alunoNome: db.alunos.find((a) => a.id === alunoId)?.nomeCompleto || '' })
      }
    }
    saveDb()
    return resultados
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/frequencias\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const freq = db.frequencias.find((f) => f.id === id)
    if (!freq) throw problem(404, 'Frequência não encontrada', `Registro ${id} não existe.`)
    const statusPresenca = body.statusPresenca || freq.statusPresenca
    const justificativa = body.justificativa !== undefined ? String(body.justificativa) : freq.justificativa
    if (statusPresenca === STATUS_PRESENCA.FALTA_JUSTIFICADA && !justificativa.trim()) {
      throw problem(
        422,
        'Justificativa obrigatória',
        'Para registrar FALTA_JUSTIFICADA é obrigatório preencher a justificativa.',
      )
    }
    Object.assign(freq, {
      statusPresenca,
      presente: isPresencaContabilizada({ statusPresenca }),
      justificativa,
      checklistAula: body.checklistAula ?? freq.checklistAula,
      observacao: body.observacao ?? freq.observacao,
    })
    saveDb()
    return { ...freq, alunoNome: db.alunos.find((a) => a.id === freq.alunoId)?.nomeCompleto || '' }
  }

  if (method === 'POST' && cleanPath === '/importacoes/frequencias') {
    requireProfessor(user)
    const csvContent = String(body?.csvContent || '')
    if (!csvContent.trim()) {
      throw problem(422, 'CSV vazio', 'Informe o conteúdo CSV de frequências para importação.')
    }
    const origem = String(body?.origem || 'upload-csv').trim() || 'upload-csv'
    const lines = csvContent
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const headerRaw = (lines[0] || '').replace(/^\uFEFF/, '')
    const delim = headerRaw.includes(';') ? ';' : ','
    const headers = headerRaw.split(delim).map((h) => h.trim().toLowerCase())
    const iAula = headers.indexOf('aula_id')
    const iAluno = headers.indexOf('aluno_id')
    const iStatus = headers.indexOf('status_presenca')
    const iJust = headers.indexOf('justificativa')
    const iObs = headers.indexOf('observacao')
    if (iAula < 0 || iAluno < 0 || iStatus < 0) {
      throw problem(422, 'Cabeçalho inválido', 'Colunas obrigatórias: aula_id, aluno_id, status_presenca.')
    }
    const chaves = new Set()
    const erros = []
    let aceitos = 0
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(delim)
      const aulaId = Number((cols[iAula] || '').trim())
      const alunoId = Number((cols[iAluno] || '').trim())
      const status = String(cols[iStatus] || '').trim().toUpperCase()
      const justificativa = iJust >= 0 ? String(cols[iJust] || '').trim() : ''
      const observacao = iObs >= 0 ? String(cols[iObs] || '').trim() : ''
      const motivos = []
      if (!Number.isInteger(aulaId) || !db.aulas.some((a) => a.id === aulaId)) motivos.push('aula_id inválido ou inexistente')
      if (!Number.isInteger(alunoId) || !db.alunos.some((a) => a.id === alunoId)) motivos.push('aluno_id inválido ou inexistente')
      if (!Object.values(STATUS_PRESENCA).includes(status)) motivos.push(`status_presenca inválido: ${status}`)
      else if (status === STATUS_PRESENCA.FALTA_JUSTIFICADA && !justificativa) {
        motivos.push('justificativa obrigatória para FALTA_JUSTIFICADA')
      }
      const key = `${aulaId}:${alunoId}`
      if (Number.isInteger(aulaId) && Number.isInteger(alunoId)) {
        if (chaves.has(key)) motivos.push(`presença duplicada no CSV (${key})`)
        chaves.add(key)
      }
      if (motivos.length) {
        erros.push({ linha: i + 1, motivo: motivos.join('; '), conteudo: lines[i] })
        continue
      }
      const existente = db.frequencias.find((f) => f.aulaId === aulaId && f.alunoId === alunoId)
      if (existente) {
        Object.assign(existente, {
          statusPresenca: status,
          presente: isPresencaContabilizada({ statusPresenca: status }),
          justificativa,
          observacao,
        })
      } else {
        db.frequencias.push({
          id: db.nextIds.frequencia++,
          aulaId,
          alunoId,
          statusPresenca: status,
          presente: isPresencaContabilizada({ statusPresenca: status }),
          justificativa,
          checklistAula: [],
          observacao,
        })
      }
      aceitos += 1
    }
    saveDb()
    return {
      origem,
      totalLinhas: Math.max(0, lines.length - 1),
      aceitos,
      rejeitados: erros.length,
      erros,
    }
  }

  // 4. Avaliações e Notas
  if (method === 'GET' && cleanPath === '/avaliacoes') {
    let list = [...db.avaliacoes]
    if (query.disciplinaTurmaId) list = list.filter((a) => a.disciplinaTurmaId === Number(query.disciplinaTurmaId))
    if (query.professorId) list = list.filter((a) => a.professorId === Number(query.professorId))
    if (query.periodoId) list = list.filter((a) => a.periodoId === Number(query.periodoId))
    if (query.status) list = list.filter((a) => a.status === query.status)
    list = list.map((av) => {
      const dt = enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === av.disciplinaTurmaId))
      return {
        ...av,
        disciplinaNome: dt?.disciplina?.nome || '',
        turmaNome: dt?.turmaNome || '',
        turmaId: dt?.turmaId || null,
      }
    })
    return paginate(list, query)
  }

  if (method === 'POST' && cleanPath === '/avaliacoes') {
    requireProfessor(user)
    if (!body.nomeAvaliacao || Number(body.valorTotal) <= 0 || Number(body.peso) <= 0) {
      throw problem(422, 'Dados da avaliação inválidos', 'Informe nome válido, valor total positivo e peso positivo.', {
        valorTotal: Number(body.valorTotal) <= 0 ? 'Deve ser maior que zero.' : undefined,
        peso: Number(body.peso) <= 0 ? 'Deve ser maior que zero.' : undefined,
      })
    }
    const nova = {
      id: db.nextIds.avaliacao++,
      disciplinaTurmaId: Number(body.disciplinaTurmaId),
      professorId: user.professorId,
      periodoId: Number(body.periodoId || 1),
      nomeAvaliacao: body.nomeAvaliacao,
      tipoAvaliacao: body.tipoAvaliacao || 'PROVA',
      descricao: body.descricao || '',
      dataAvaliacao: body.dataAvaliacao,
      valorTotal: Number(body.valorTotal),
      peso: Number(body.peso),
      status: body.status || 'PLANEJADA',
    }
    db.avaliacoes.push(nova)
    saveDb()
    return nova
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/avaliacoes\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const av = db.avaliacoes.find((a) => a.id === id)
    if (!av) throw problem(404, 'Avaliação não encontrada', `Avaliação ${id} não existe.`)
    if (Number(body.valorTotal ?? av.valorTotal) <= 0 || Number(body.peso ?? av.peso) <= 0) {
      throw problem(422, 'Valores inválidos', 'Valor total e peso devem ser maiores que zero.')
    }
    Object.assign(av, {
      nomeAvaliacao: body.nomeAvaliacao ?? av.nomeAvaliacao,
      tipoAvaliacao: body.tipoAvaliacao ?? av.tipoAvaliacao,
      descricao: body.descricao ?? av.descricao,
      dataAvaliacao: body.dataAvaliacao ?? av.dataAvaliacao,
      valorTotal: body.valorTotal !== undefined ? Number(body.valorTotal) : av.valorTotal,
      peso: body.peso !== undefined ? Number(body.peso) : av.peso,
      status: body.status ?? av.status,
    })
    saveDb()
    return av
  }

  if (method === 'PATCH' && (match = cleanPath.match(/^\/avaliacoes\/(\d+)\/corrigir$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const av = db.avaliacoes.find((a) => a.id === id)
    if (!av) throw problem(404, 'Avaliação não encontrada', `Avaliação ${id} não existe.`)
    if (av.status === 'CANCELADA') {
      throw problem(422, 'Operação inválida', 'Não é possível corrigir uma avaliação cancelada.')
    }
    av.status = 'CORRIGIDA'
    saveDb()
    return av
  }

  if (method === 'DELETE' && (match = cleanPath.match(/^\/avaliacoes\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const idx = db.avaliacoes.findIndex((a) => a.id === id)
    if (idx < 0) throw problem(404, 'Avaliação não encontrada', `Avaliação ${id} não existe.`)
    db.avaliacoes.splice(idx, 1)
    db.alunoAvaliacoes = db.alunoAvaliacoes.filter((n) => n.avaliacaoId !== id)
    saveDb()
    return null
  }

  if (method === 'GET' && (match = cleanPath.match(/^\/avaliacoes\/(\d+)\/notas$/))) {
    const avaliacaoId = Number(match[1])
    const av = db.avaliacoes.find((a) => a.id === avaliacaoId)
    if (!av) throw problem(404, 'Avaliação não encontrada', `Avaliação ${avaliacaoId} não existe.`)
    let rows = db.alunoAvaliacoes.filter((n) => n.avaliacaoId === avaliacaoId)
    if (user.cargo === 'Aluno') rows = rows.filter((n) => n.alunoId === user.alunoId)
    return rows.map((n) => ({
      ...n,
      alunoNome: db.alunos.find((a) => a.id === n.alunoId)?.nomeCompleto || '',
      valorTotal: av.valorTotal,
    }))
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/avaliacoes\/(\d+)\/notas\/(\d+)$/))) {
    requireProfessor(user)
    const avaliacaoId = Number(match[1])
    const alunoId = Number(match[2])
    const av = db.avaliacoes.find((a) => a.id === avaliacaoId)
    if (!av) throw problem(404, 'Avaliação não encontrada', `Avaliação ${avaliacaoId} não existe.`)
    const notaNum = Number(body.nota)
    if (!Number.isFinite(notaNum) || notaNum < 0 || notaNum > av.valorTotal) {
      throw problem(422, 'Nota fora do intervalo', `A nota deve estar entre 0 e ${av.valorTotal}.`, {
        nota: `A nota deve estar entre 0 e ${av.valorTotal}.`,
      })
    }
    let reg = db.alunoAvaliacoes.find((n) => n.avaliacaoId === avaliacaoId && n.alunoId === alunoId)
    if (reg) {
      reg.nota = notaNum
      reg.observacao = body.observacao ?? reg.observacao
    } else {
      reg = {
        id: db.nextIds.alunoAvaliacao++,
        avaliacaoId,
        alunoId,
        nota: notaNum,
        observacao: body.observacao || '',
      }
      db.alunoAvaliacoes.push(reg)
    }
    saveDb()
    return {
      ...reg,
      alunoNome: db.alunos.find((a) => a.id === alunoId)?.nomeCompleto || '',
      valorTotal: av.valorTotal,
    }
  }

  // 5. Comentários e Planos de Acompanhamento
  if (method === 'GET' && cleanPath === '/comentarios') {
    let list = [...db.comentarios]
    if (user.cargo === 'Aluno') {
      list = list.filter((c) => c.alunoId === user.alunoId && c.visivelAluno === true)
    }
    if (query.alunoId) list = list.filter((c) => c.alunoId === Number(query.alunoId))
    if (query.professorId) list = list.filter((c) => c.professorId === Number(query.professorId))
    if (query.disciplinaTurmaId) list = list.filter((c) => c.disciplinaTurmaId === Number(query.disciplinaTurmaId))
    if (query.tipo) list = list.filter((c) => c.tipo === query.tipo)
    if (query.classificacao) list = list.filter((c) => c.classificacao === query.classificacao)

    list = list.map((c) => {
      const dt = c.disciplinaTurmaId
        ? enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === c.disciplinaTurmaId))
        : null
      return {
        ...c,
        alunoNome: db.alunos.find((a) => a.id === c.alunoId)?.nomeCompleto || '',
        professorNome: db.professores.find((p) => p.id === c.professorId)?.nomeCompleto || '',
        disciplinaNome: dt?.disciplina?.nome || 'Geral',
        turmaNome: dt?.turmaNome || '',
      }
    })
    list.sort((a, b) => String(b.dataComentario).localeCompare(String(a.dataComentario)))
    return paginate(list, query)
  }

  if (method === 'POST' && cleanPath === '/comentarios') {
    requireProfessor(user)
    if (!body.alunoId || !body.titulo || !body.descricao) {
      throw problem(400, 'Dados inválidos', 'Aluno, título e descrição são obrigatórios.')
    }
    const tipoCom = String(body.tipo || 'DESEMPENHO').toUpperCase()
    const visivelFinal = tipoCom === 'SAUDE' ? false : Boolean(body.visivelAluno ?? false)
    const novo = {
      id: db.nextIds.comentario++,
      alunoId: Number(body.alunoId),
      professorId: user.professorId,
      disciplinaTurmaId: body.disciplinaTurmaId ? Number(body.disciplinaTurmaId) : null,
      titulo: body.titulo,
      tipo: tipoCom,
      classificacao: body.classificacao || 'NEUTRO',
      descricao: body.descricao,
      checklistItens: Array.isArray(body.checklistItens) ? body.checklistItens : [],
      acaoAcompanhamento: body.acaoAcompanhamento || '',
      visivelAluno: visivelFinal,
      dataComentario: new Date().toISOString(),
    }
    db.comentarios.push(novo)
    saveDb()
    return {
      ...novo,
      alunoNome: db.alunos.find((a) => a.id === novo.alunoId)?.nomeCompleto || '',
      professorNome: user.nomeCompleto,
    }
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/comentarios\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const com = db.comentarios.find((c) => c.id === id)
    if (!com) throw problem(404, 'Comentário não encontrado', `Comentário ${id} não existe.`)
    const tipoEfetivo = String(body.tipo ?? com.tipo).toUpperCase()
    const visivelSolicitado = body.visivelAluno !== undefined ? Boolean(body.visivelAluno) : com.visivelAluno
    Object.assign(com, {
      titulo: body.titulo ?? com.titulo,
      tipo: tipoEfetivo,
      classificacao: body.classificacao ?? com.classificacao,
      descricao: body.descricao ?? com.descricao,
      checklistItens: body.checklistItens ?? com.checklistItens,
      acaoAcompanhamento: body.acaoAcompanhamento ?? com.acaoAcompanhamento,
      visivelAluno: tipoEfetivo === 'SAUDE' ? false : visivelSolicitado,
    })
    saveDb()
    return com
  }

  if (method === 'DELETE' && (match = cleanPath.match(/^\/comentarios\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const idx = db.comentarios.findIndex((c) => c.id === id)
    if (idx < 0) throw problem(404, 'Comentário não encontrado', `Comentário ${id} não existe.`)
    db.comentarios.splice(idx, 1)
    saveDb()
    return null
  }

  if (method === 'GET' && cleanPath === '/planos-acompanhamento') {
    requireProfessor(user)
    let list = [...db.planos]
    if (query.alunoId) list = list.filter((p) => p.alunoId === Number(query.alunoId))
    if (query.disciplinaTurmaId) list = list.filter((p) => p.disciplinaTurmaId === Number(query.disciplinaTurmaId))
    return list.map((p) => ({
      ...p,
      alunoNome: db.alunos.find((a) => a.id === p.alunoId)?.nomeCompleto || '',
    }))
  }

  if (method === 'POST' && cleanPath === '/planos-acompanhamento') {
    requireProfessor(user)
    if (body.prazo && body.dataInicio && body.prazo < body.dataInicio) {
      throw problem(422, 'Prazo inválido', 'O prazo deve ser igual ou posterior à data de início.', {
        prazo: 'O prazo não pode ser anterior à data de início.',
      })
    }
    const plano = {
      id: db.nextIds.plano++,
      alunoId: Number(body.alunoId),
      professorId: user.professorId,
      disciplinaTurmaId: body.disciplinaTurmaId ? Number(body.disciplinaTurmaId) : null,
      dificuldade: body.dificuldade,
      objetivo: body.objetivo,
      acaoProposta: body.acaoProposta,
      dataInicio: body.dataInicio,
      prazo: body.prazo,
      status: body.status || 'PENDENTE',
      resultado: body.resultado || '',
    }
    db.planos.push(plano)
    saveDb()
    return {
      ...plano,
      alunoNome: db.alunos.find((a) => a.id === plano.alunoId)?.nomeCompleto || '',
    }
  }

  if (method === 'PUT' && (match = cleanPath.match(/^\/planos-acompanhamento\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const plano = db.planos.find((p) => p.id === id)
    if (!plano) throw problem(404, 'Plano não encontrado', `Plano ${id} não existe.`)
    const inicio = body.dataInicio ?? plano.dataInicio
    const prazo = body.prazo ?? plano.prazo
    if (prazo < inicio) {
      throw problem(422, 'Prazo inválido', 'O prazo não pode ser anterior ao início.')
    }
    Object.assign(plano, {
      dificuldade: body.dificuldade ?? plano.dificuldade,
      objetivo: body.objetivo ?? plano.objetivo,
      acaoProposta: body.acaoProposta ?? plano.acaoProposta,
      dataInicio: inicio,
      prazo,
      status: body.status ?? plano.status,
      resultado: body.resultado ?? plano.resultado,
    })
    saveDb()
    return plano
  }

  if (method === 'DELETE' && (match = cleanPath.match(/^\/planos-acompanhamento\/(\d+)$/))) {
    requireProfessor(user)
    const id = Number(match[1])
    const idx = db.planos.findIndex((p) => p.id === id)
    if (idx < 0) throw problem(404, 'Plano não encontrado', `Plano ${id} não existe.`)
    db.planos.splice(idx, 1)
    saveDb()
    return null
  }

  // 6. Indicadores, Relatórios e Área do Aluno
  if (method === 'GET' && cleanPath === '/indicadores/desempenho') {
    requireProfessor(user)
    return computeIndicators(query)
  }

  if (method === 'GET' && cleanPath === '/indicadores/analytics') {
    requireProfessor(user)
    const periodoObj = query.periodoId ? db.periodos.find((p) => p.id === Number(query.periodoId)) || null : null
    const turmasFiltradas = db.turmas.filter(
      (t) =>
        (!query.cursoId || t.cursoId === Number(query.cursoId)) &&
        (!query.turmaId || t.id === Number(query.turmaId)) &&
        (!query.periodoId || t.periodoId === Number(query.periodoId)),
    )
    const pearsonX = []
    const pearsonY = []
    const resumoPorTurma = []
    let alunosEmRisco = []

    const perfisBase = []
    for (const turma of turmasFiltradas) {
      const curso = db.cursos.find((c) => c.id === turma.cursoId)
      const dtIds = new Set(db.disciplinasTurma.filter((dt) => dt.turmaId === turma.id).map((dt) => dt.id))
      const aulaIds = new Set(
        db.aulas
          .filter((a) => dtIds.has(a.disciplinaTurmaId) && (!query.periodo || a.dataAula.startsWith(query.periodo)))
          .map((a) => a.id),
      )
      const freqsTurma = db.frequencias.filter((f) => aulaIds.has(f.aulaId))
      const avMap = new Map(
        db.avaliacoes
          .filter(
            (av) =>
              dtIds.has(av.disciplinaTurmaId) &&
              (!query.periodoId || av.periodoId === Number(query.periodoId)) &&
              (!query.periodo || String(av.dataAvaliacao).startsWith(query.periodo)),
          )
          .map((av) => [av.id, av]),
      )
      if (query.periodo && aulaIds.size === 0 && avMap.size === 0) {
        continue
      }
      const notasTurma = db.alunoAvaliacoes
        .filter((n) => avMap.has(n.avaliacaoId))
        .map((n) => ({ ...n, valorTotal: avMap.get(n.avaliacaoId).valorTotal, peso: avMap.get(n.avaliacaoId).peso }))

      const alunoIds = [
        ...new Set(db.matriculas.filter((m) => m.turmaId === turma.id && m.status === 'ATIVA').map((m) => m.alunoId)),
      ]
      let abaixo75 = 0
      let comFreq = 0

      for (const aid of alunoIds) {
        const aluno = db.alunos.find((a) => a.id === aid)
        const fAluno = freqsTurma.filter((f) => f.alunoId === aid)
        const taxaAluno = calcularTaxaFrequencia(fAluno)
        const atrasosAluno = fAluno.filter((f) => f.statusPresenca === 'ATRASO').length
        if (taxaAluno !== null) {
          comFreq += 1
          if (taxaAluno < CORTE_PRESENCA_PERCENTUAL) abaixo75 += 1
        }
        const nAluno = notasTurma.filter((n) => n.alunoId === aid)
        const mediaAluno = calcularMediaPonderada(nAluno)
        const notasCronologicas = nAluno
          .filter((n) => n.nota !== null && n.nota !== undefined && Number(avMap.get(n.avaliacaoId)?.valorTotal) > 0)
          .sort((a, b) => {
            const avA = avMap.get(a.avaliacaoId)
            const avB = avMap.get(b.avaliacaoId)
            return String(avA.dataAvaliacao).localeCompare(String(avB.dataAvaliacao)) || a.avaliacaoId - b.avaliacaoId
          })
          .map((n) => (Number(n.nota) / Number(avMap.get(n.avaliacaoId).valorTotal)) * 10)
        if (taxaAluno !== null && mediaAluno !== null) {
          pearsonX.push(taxaAluno)
          pearsonY.push(mediaAluno)
        }
        const coms = db.comentarios.filter(
          (c) =>
            c.alunoId === aid &&
            (c.disciplinaTurmaId === null || dtIds.has(c.disciplinaTurmaId)) &&
            (!query.periodo || String(c.dataComentario).startsWith(query.periodo)) &&
            matchesMockPeriodoLetivo(c.dataComentario, periodoObj),
        )
        const occ = coms.filter((c) => c.classificacao === 'ATENCAO' || c.classificacao === 'NEGATIVO').length
        const pos = coms.filter((c) => c.classificacao === 'POSITIVO').length

        perfisBase.push({
          alunoId: aid,
          alunoNome: aluno?.nomeCompleto || `Aluno #${aid}`,
          turmaNome: turma.nomeTurma,
          taxaFrequencia: taxaAluno,
          mediaPonderada: mediaAluno,
          ocorrenciasAtencao: occ,
          ocorrenciasPositivas: pos,
          totalAtrasos: atrasosAluno,
          notasCronologicas,
        })
      }

      const aulasTurma = db.aulas.filter(
        (a) =>
          dtIds.has(a.disciplinaTurmaId) &&
          a.status !== 'CANCELADA' &&
          (!query.periodo || a.dataAula.startsWith(query.periodo)),
      )
      const aulasRealizadas = aulasTurma.filter((a) => a.status === 'REALIZADA').length
      resumoPorTurma.push({
        turmaId: turma.id,
        turmaNome: turma.nomeTurma,
        cursoNome: curso?.nome || '',
        totalAlunos: alunoIds.length,
        taxaFrequenciaMedia: calcularTaxaFrequencia(freqsTurma),
        percentualAbaixo75: comFreq ? Math.round((abaixo75 * 100) / comFreq) : null,
        mediaNotasPonderada: calcularMediaPonderada(notasTurma),
        taxaAderenciaAulas: aulasTurma.length ? Math.round((aulasRealizadas * 100) / aulasTurma.length) : null,
      })
    }

    let correlacaoFrequenciaNota = null
    let regressaoLinear = null
    if (pearsonX.length >= 2) {
      const mx = pearsonX.reduce((s, v) => s + v, 0) / pearsonX.length
      const my = pearsonY.reduce((s, v) => s + v, 0) / pearsonY.length
      let num = 0
      let dx2 = 0
      let dy2 = 0
      for (let i = 0; i < pearsonX.length; i += 1) {
        const dx = pearsonX[i] - mx
        const dy = pearsonY[i] - my
        num += dx * dy
        dx2 += dx * dx
        dy2 += dy * dy
      }
      if (dx2 > 0 && dy2 > 0) {
        correlacaoFrequenciaNota = Math.round((num / Math.sqrt(dx2 * dy2)) * 100) / 100
      }
      if (dx2 > 0) {
        const slopeRaw = num / dx2
        const interceptRaw = my - slopeRaw * mx
        const inclinacao = Math.round(slopeRaw * 1000) / 1000
        const intercepto = Math.round(interceptRaw * 100) / 100
        const rQuadrado = correlacaoFrequenciaNota !== null ? Math.round(correlacaoFrequenciaNota ** 2 * 100) / 100 : null
        const sinal = intercepto >= 0 ? ' + ' : ' - '
        regressaoLinear = {
          inclinacao,
          intercepto,
          rQuadrado,
          equacao: `nota = ${inclinacao.toFixed(3)} * freq${sinal}${Math.abs(intercepto).toFixed(2)}`,
        }
      }
    }

    for (const p of perfisBase) {
      const fatores = []
      let freqPts = 0
      let notaPts = 0
      if (p.taxaFrequencia !== null && p.taxaFrequencia < CORTE_PRESENCA_PERCENTUAL) {
        freqPts = Math.min(50, Math.round((CORTE_PRESENCA_PERCENTUAL - p.taxaFrequencia) * 1.5) + (p.taxaFrequencia < 65 ? 10 : 0))
        fatores.push(`Frequência em ${p.taxaFrequencia}% (abaixo do corte de ${CORTE_PRESENCA_PERCENTUAL}%)`)
      }
      if (p.mediaPonderada !== null && p.mediaPonderada < 7.0) {
        notaPts = Math.min(35, Math.round((7.0 - p.mediaPonderada) * 10.0) + (p.mediaPonderada < 6.0 ? 5 : 0))
        fatores.push(`Média ponderada ${p.mediaPonderada < 6.0 ? 'crítica (< 6.0)' : 'abaixo de 7.0'}: ${p.mediaPonderada}`)
      }
      const obsPts = Math.min(15, Math.round(p.ocorrenciasAtencao * 7.5))
      if (p.ocorrenciasAtencao > 0) fatores.push(`${p.ocorrenciasAtencao} registro(s) pedagógico(s) de atenção/negativo`)

      const riskScore = Math.min(100, freqPts + notaPts + obsPts)
      const nivelRisco = riskScore >= 55 ? 'ALTO' : riskScore >= 25 ? 'MEDIO' : 'BAIXO'

      const regPred =
        regressaoLinear && p.taxaFrequencia !== null
          ? Math.max(0, Math.min(10, regressaoLinear.inclinacao * p.taxaFrequencia + regressaoLinear.intercepto))
          : null
      const notaBase =
        p.mediaPonderada !== null && regPred !== null
          ? 0.6 * p.mediaPonderada + 0.4 * regPred
          : p.mediaPonderada !== null
            ? p.mediaPonderada
            : regPred
      let notaProjetada = null
      if (notaBase !== null) {
        const ajuste = Math.min(0.8, p.ocorrenciasPositivas * 0.35) - Math.min(1.5, p.ocorrenciasAtencao * 0.45)
        notaProjetada = Math.round(Math.max(0, Math.min(10, notaBase + ajuste)) * 10) / 10
      }

      const probabilidadeRiscoPercentual = Math.max(1, Math.min(99, Math.round(100 / (1 + Math.exp(-(riskScore - 45) / 14)))))
      const perfilComportamental =
        (p.taxaFrequencia !== null && p.taxaFrequencia < CORTE_PRESENCA_PERCENTUAL) || p.ocorrenciasAtencao >= 2
          ? 'DESENGAJAMENTO_PROGRESSIVO'
          : (p.taxaFrequencia !== null && p.taxaFrequencia < 85) || p.ocorrenciasAtencao === 1 || p.totalAtrasos >= 2
            ? 'OSCILANTE'
            : 'ENGAJADO'

      let tendenciaDesempenho = 'ESTAVEL'
      if (p.notasCronologicas.length >= 2) {
        const delta = p.notasCronologicas[p.notasCronologicas.length - 1] - p.notasCronologicas[0]
        if (delta >= 0.5) tendenciaDesempenho = 'ALTA'
        else if (delta <= -0.5) tendenciaDesempenho = 'QUEDA'
      }

      const recomendacaoPedagogica =
        nivelRisco === 'ALTO'
          ? 'Abrir plano imediato, contato ativo e tutoria semanal de recuperação.'
          : nivelRisco === 'MEDIO' || tendenciaDesempenho === 'QUEDA'
            ? 'Acompanhar assiduidade e aplicar lista guiada antes da próxima avaliação.'
            : 'Manter engajamento e convidar para atividade de extensão ou monitoria.'

      alunosEmRisco.push({
        alunoId: p.alunoId,
        alunoNome: p.alunoNome,
        turmaNome: p.turmaNome,
        taxaFrequencia: p.taxaFrequencia,
        mediaPonderada: p.mediaPonderada,
        ocorrenciasAtencao: p.ocorrenciasAtencao,
        riskScore,
        nivelRisco,
        fatores,
        notaProjetada,
        probabilidadeRiscoPercentual,
        perfilComportamental,
        tendenciaDesempenho,
        recomendacaoPedagogica,
      })
    }

    if (query.alunoId) {
      alunosEmRisco = alunosEmRisco.filter((a) => a.alunoId === Number(query.alunoId))
    }

    alunosEmRisco.sort((a, b) => b.riskScore - a.riskScore || a.alunoNome.localeCompare(b.alunoNome, 'pt-BR'))
    return {
      correlacaoFrequenciaNota,
      cortePresencaPercentual: CORTE_PRESENCA_PERCENTUAL,
      resumoPorTurma,
      distribuicaoRisco: {
        BAIXO: alunosEmRisco.filter((a) => a.nivelRisco === 'BAIXO').length,
        MEDIO: alunosEmRisco.filter((a) => a.nivelRisco === 'MEDIO').length,
        ALTO: alunosEmRisco.filter((a) => a.nivelRisco === 'ALTO').length,
      },
      alunosEmRisco,
      regressaoLinear,
    }
  }

  if (method === 'GET' && cleanPath === '/relatorios/academico') {
    requireProfessor(user)
    const indicadores = computeIndicators(query)
    const periodoObj = query.periodoId ? db.periodos.find((p) => p.id === Number(query.periodoId)) || null : null
    const dtIds = filterContextIds(query)
    const aulas = db.aulas.filter(
      (a) => dtIds.has(a.disciplinaTurmaId) && (!query.periodo || a.dataAula.startsWith(query.periodo)),
    )
    const aulaMap = new Map(aulas.map((a) => [a.id, a]))

    const frequencias = db.frequencias
      .filter((f) => aulaMap.has(f.aulaId) && (!query.alunoId || f.alunoId === Number(query.alunoId)))
      .map((f) => {
        const aula = aulaMap.get(f.aulaId)
        const dt = enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === aula.disciplinaTurmaId))
        return {
          ...f,
          alunoNome: db.alunos.find((a) => a.id === f.alunoId)?.nomeCompleto || '',
          dataAula: aula.dataAula,
          disciplinaNome: dt?.disciplina?.nome || '',
          turmaNome: dt?.turmaNome || '',
        }
      })

    const avaliacoes = db.avaliacoes.filter(
      (av) =>
        dtIds.has(av.disciplinaTurmaId) &&
        (!query.periodoId || av.periodoId === Number(query.periodoId)) &&
        (!query.periodo || String(av.dataAvaliacao).startsWith(query.periodo)),
    )
    const avMap = new Map(avaliacoes.map((av) => [av.id, av]))
    const notas = db.alunoAvaliacoes
      .filter((n) => avMap.has(n.avaliacaoId) && (!query.alunoId || n.alunoId === Number(query.alunoId)))
      .map((n) => {
        const av = avMap.get(n.avaliacaoId)
        const dt = enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === av.disciplinaTurmaId))
        return {
          ...n,
          alunoNome: db.alunos.find((a) => a.id === n.alunoId)?.nomeCompleto || '',
          avaliacaoNome: av.nomeAvaliacao,
          dataAvaliacao: av.dataAvaliacao,
          valorTotal: av.valorTotal,
          peso: av.peso,
          disciplinaNome: dt?.disciplina?.nome || '',
          turmaNome: dt?.turmaNome || '',
        }
      })

    const comentarios = db.comentarios
      .filter(
        (c) =>
          (c.disciplinaTurmaId === null || dtIds.has(c.disciplinaTurmaId)) &&
          (!query.alunoId || c.alunoId === Number(query.alunoId)) &&
          (!query.periodo || String(c.dataComentario).startsWith(query.periodo)) &&
          matchesMockPeriodoLetivo(c.dataComentario, periodoObj),
      )
      .map((c) => {
        const dt = c.disciplinaTurmaId
          ? enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === c.disciplinaTurmaId))
          : null
        return {
          ...c,
          alunoNome: db.alunos.find((a) => a.id === c.alunoId)?.nomeCompleto || '',
          disciplinaNome: dt?.disciplina?.nome || 'Geral',
          turmaNome: dt?.turmaNome || '',
        }
      })

    return {
      indicadores,
      frequencias,
      notas,
      comentarios,
      emitidoEm: new Date().toISOString(),
    }
  }

  if (method === 'GET' && cleanPath === '/me/desempenho') {
    if (user.cargo !== 'Aluno') {
      throw problem(403, 'Acesso restrito', 'Esta rota é exclusiva para o perfil Aluno.')
    }
    const aluno = db.alunos.find((a) => a.id === user.alunoId)
    const matriculas = db.matriculas
      .filter((m) => m.alunoId === user.alunoId)
      .map((m) => {
        const turma = db.turmas.find((t) => t.id === m.turmaId)
        const curso = turma ? db.cursos.find((c) => c.id === turma.cursoId) : null
        const periodo = turma ? db.periodos.find((p) => p.id === turma.periodoId) : null
        return {
          id: m.id,
          status: m.status,
          turmaNome: turma?.nomeTurma || '',
          cursoNome: curso?.nome || '',
          periodoNome: periodo?.nomePeriodo || '',
        }
      })

    const disciplinaTurmaFilter = query.disciplinaTurmaId ? Number(query.disciplinaTurmaId) : null

    const frequencias = db.frequencias
      .filter((f) => f.alunoId === user.alunoId)
      .map((f) => {
        const aula = db.aulas.find((a) => a.id === f.aulaId)
        const dt = aula ? enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === aula.disciplinaTurmaId)) : null
        return {
          ...f,
          disciplinaTurmaId: aula?.disciplinaTurmaId || null,
          dataAula: aula?.dataAula || '',
          conteudo: aula?.conteudo || '',
          disciplinaNome: dt?.disciplina?.nome || '',
        }
      })
      .filter((f) => !disciplinaTurmaFilter || f.disciplinaTurmaId === disciplinaTurmaFilter)

    const notas = db.alunoAvaliacoes
      .filter((n) => n.alunoId === user.alunoId)
      .map((n) => {
        const av = db.avaliacoes.find((a) => a.id === n.avaliacaoId)
        const dt = av ? enrichDisciplinaTurma(db.disciplinasTurma.find((d) => d.id === av.disciplinaTurmaId)) : null
        return {
          ...n,
          disciplinaTurmaId: av?.disciplinaTurmaId || null,
          avaliacaoNome: av?.nomeAvaliacao || '',
          tipoAvaliacao: av?.tipoAvaliacao || '',
          dataAvaliacao: av?.dataAvaliacao || '',
          valorTotal: av?.valorTotal || 10,
          peso: av?.peso || 1,
          disciplinaNome: dt?.disciplina?.nome || '',
        }
      })
      .filter((n) => !disciplinaTurmaFilter || n.disciplinaTurmaId === disciplinaTurmaFilter)

    const comentariosVisiveis = db.comentarios
      .filter(
        (c) =>
          c.alunoId === user.alunoId &&
          c.visivelAluno === true &&
          (!disciplinaTurmaFilter || c.disciplinaTurmaId === null || c.disciplinaTurmaId === disciplinaTurmaFilter),
      )
      .map((c) => ({
        ...c,
        professorNome: db.professores.find((p) => p.id === c.professorId)?.nomeCompleto || '',
      }))

    const faltas = frequencias.filter((f) => !isPresencaContabilizada(f)).length
    const atrasos = frequencias.filter((f) => f.statusPresenca === STATUS_PRESENCA.ATRASO).length

    return {
      aluno,
      matriculas,
      taxaFrequencia: calcularTaxaFrequencia(frequencias),
      mediaPonderada: calcularMediaPonderada(notas),
      totalFaltas: faltas,
      totalAtrasos: atrasos,
      frequencias,
      notas,
      comentarios: comentariosVisiveis,
    }
  }

  throw problem(404, 'Endpoint não encontrado', `Rota ${method} /api/v1${cleanPath} não mapeada.`)
}
