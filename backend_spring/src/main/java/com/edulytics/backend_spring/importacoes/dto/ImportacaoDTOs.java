package com.edulytics.backend_spring.importacoes.dto;

import java.util.List;

public final class ImportacaoDTOs {
    private ImportacaoDTOs() {}

    public record ImportacaoCsvRequest(
        String csvContent,
        String origem
    ) {}

    public record ErroLinhaImportacaoDTO(
        int linha,
        String motivo,
        String conteudo
    ) {}

    public record ImportacaoResultadoDTO(
        String origem,
        int totalLinhas,
        int aceitos,
        int rejeitados,
        List<ErroLinhaImportacaoDTO> erros
    ) {}
}
