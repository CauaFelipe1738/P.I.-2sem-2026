package com.edulytics.backend_spring.importacoes;

import com.edulytics.backend_spring.alunos.AlunoRepository;
import com.edulytics.backend_spring.auditoria.AuditoriaService;
import com.edulytics.backend_spring.aulas.AulaRepository;
import com.edulytics.backend_spring.common.exception.DomainRuleException;
import com.edulytics.backend_spring.frequencias.Frequencia;
import com.edulytics.backend_spring.frequencias.FrequenciaRepository;
import com.edulytics.backend_spring.importacoes.dto.ImportacaoDTOs.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class ImportacaoService {

    private static final Set<String> STATUS_VALIDOS = Set.of(
        "PRESENTE",
        "AUSENTE",
        "FALTA_JUSTIFICADA",
        "ATRASO"
    );

    private final AulaRepository aulaRepository;
    private final AlunoRepository alunoRepository;
    private final FrequenciaRepository frequenciaRepository;
    private final AuditoriaService auditoriaService;

    public ImportacaoService(
        AulaRepository aulaRepository,
        AlunoRepository alunoRepository,
        FrequenciaRepository frequenciaRepository,
        AuditoriaService auditoriaService
    ) {
        this.aulaRepository = aulaRepository;
        this.alunoRepository = alunoRepository;
        this.frequenciaRepository = frequenciaRepository;
        this.auditoriaService = auditoriaService;
    }

    @Transactional
    public ImportacaoResultadoDTO importarFrequenciasCsv(String csvContent, String origemSolicitada) {
        if (csvContent == null || csvContent.isBlank()) {
            throw new DomainRuleException("CSV vazio", "Informe o conteúdo CSV de frequências para importação.");
        }

        String origem = origemSolicitada != null && !origemSolicitada.isBlank()
            ? origemSolicitada.trim()
            : "upload-csv";

        String[] rawLines = csvContent.replace("\r\n", "\n").replace("\r", "\n").split("\n");
        List<String> lines = Arrays.stream(rawLines)
            .map(String::trim)
            .filter(l -> !l.isEmpty())
            .toList();

        if (lines.isEmpty()) {
            throw new DomainRuleException("CSV vazio", "Nenhuma linha encontrada no arquivo CSV.");
        }

        String headerRaw = lines.get(0).replace("\uFEFF", "");
        String delimiter = headerRaw.contains(";") ? ";" : ",";
        List<String> headers = Arrays.stream(headerRaw.split(delimiter, -1))
            .map(h -> h.trim().toLowerCase(Locale.ROOT))
            .toList();

        int idxAula = headers.indexOf("aula_id");
        int idxAluno = headers.indexOf("aluno_id");
        int idxStatus = headers.indexOf("status_presenca");
        int idxJust = headers.indexOf("justificativa");
        int idxObs = headers.indexOf("observacao");

        if (idxAula < 0 || idxAluno < 0 || idxStatus < 0) {
            throw new DomainRuleException(
                "Cabeçalho inválido",
                "O CSV deve conter as colunas obrigatórias: aula_id, aluno_id e status_presenca."
            );
        }

        Set<String> chavesNoArquivo = new HashSet<>();
        List<ErroLinhaImportacaoDTO> erros = new ArrayList<>();
        int totalLinhas = 0;
        int aceitos = 0;

        for (int i = 1; i < lines.size(); i++) {
            totalLinhas++;
            int lineNumber = i + 1;
            String raw = lines.get(i);
            String[] cols = raw.split(delimiter, -1);

            Long aulaId = parsePositiveLong(colAt(cols, idxAula));
            Long alunoId = parsePositiveLong(colAt(cols, idxAluno));
            String status = colAt(cols, idxStatus).trim().toUpperCase(Locale.ROOT);
            String justificativa = idxJust >= 0 ? colAt(cols, idxJust).trim() : "";
            String observacao = idxObs >= 0 ? colAt(cols, idxObs).trim() : "";

            List<String> motivos = new ArrayList<>();
            if (aulaId == null) {
                motivos.add("aula_id inválido");
            } else if (!aulaRepository.existsById(aulaId)) {
                motivos.add("aula_id " + aulaId + " não encontrada");
            }

            if (alunoId == null) {
                motivos.add("aluno_id inválido");
            } else if (!alunoRepository.existsById(alunoId)) {
                motivos.add("aluno_id " + alunoId + " não encontrado");
            }

            if (!STATUS_VALIDOS.contains(status)) {
                motivos.add("status_presenca inválido: " + status);
            } else if ("FALTA_JUSTIFICADA".equals(status) && justificativa.isBlank()) {
                motivos.add("justificativa obrigatória para FALTA_JUSTIFICADA");
            }

            if (aulaId != null && alunoId != null && !chavesNoArquivo.add(aulaId + ":" + alunoId)) {
                motivos.add("presença duplicada no CSV para aula_id=" + aulaId + " e aluno_id=" + alunoId);
            }

            if (!motivos.isEmpty()) {
                erros.add(new ErroLinhaImportacaoDTO(lineNumber, String.join("; ", motivos), raw));
                continue;
            }

            Frequencia freq = frequenciaRepository.findByAulaIdAndAlunoId(aulaId, alunoId)
                .map(existing -> {
                    existing.aplicarStatus(status, justificativa, existing.getChecklistAula(), observacao);
                    return existing;
                })
                .orElseGet(() -> new Frequencia(aulaId, alunoId, status, justificativa, "[]", observacao));

            frequenciaRepository.save(freq);
            aceitos++;
        }

        ImportacaoResultadoDTO resultado = new ImportacaoResultadoDTO(
            origem,
            totalLinhas,
            aceitos,
            erros.size(),
            erros
        );
        auditoriaService.registrar("importacao_frequencia", "IMPORT_CSV", null, Map.of(
            "origem", origem,
            "totalLinhas", totalLinhas,
            "aceitos", aceitos,
            "rejeitados", erros.size()
        ));
        return resultado;
    }

    private static String colAt(String[] cols, int idx) {
        if (idx < 0 || idx >= cols.length) return "";
        return cols[idx].trim();
    }

    private static Long parsePositiveLong(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            long val = Long.parseLong(raw.trim());
            return val > 0 ? val : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
