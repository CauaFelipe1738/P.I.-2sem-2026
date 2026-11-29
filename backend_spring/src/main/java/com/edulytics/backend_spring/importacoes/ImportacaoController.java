package com.edulytics.backend_spring.importacoes;

import com.edulytics.backend_spring.importacoes.dto.ImportacaoDTOs.*;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/v1/importacoes")
public class ImportacaoController {

    private final ImportacaoService importacaoService;

    public ImportacaoController(ImportacaoService importacaoService) {
        this.importacaoService = importacaoService;
    }

    @PostMapping("/frequencias")
    @PreAuthorize("hasRole('PROFESSOR')")
    public ResponseEntity<ImportacaoResultadoDTO> importarFrequenciasJson(@RequestBody ImportacaoCsvRequest req) {
        String csv = req != null ? req.csvContent() : null;
        String origem = req != null ? req.origem() : null;
        return ResponseEntity.ok(importacaoService.importarFrequenciasCsv(csv, origem));
    }

    @PostMapping(value = "/frequencias/arquivo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('PROFESSOR')")
    public ResponseEntity<ImportacaoResultadoDTO> importarFrequenciasMultipart(
        @RequestParam("file") MultipartFile file,
        @RequestParam(required = false) String origem
    ) throws IOException {
        String csv = new String(file.getBytes(), StandardCharsets.UTF_8);
        String resolvedOrigin = (origem != null && !origem.isBlank()) ? origem : file.getOriginalFilename();
        return ResponseEntity.ok(importacaoService.importarFrequenciasCsv(csv, resolvedOrigin));
    }
}
