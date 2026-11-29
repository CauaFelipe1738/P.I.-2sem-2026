# Amostras de Dados Sintéticos (`data/sample/`)

Este diretório disponibiliza na raiz do repositório um conjunto completo de arquivos CSV sintéticos (100% fictícios, em conformidade com a LGPD) para demonstração rápida do pipeline ETL e dos indicadores analíticos do EDULYTICS.

## Arquivos incluídos

| Arquivo | Conteúdo | Casos de qualidade incluídos |
| --- | --- | --- |
| `turmas.csv` | Turmas de exemplo (`TSI-1A`, `ADS-2B`) | Registros válidos com coluna `origem` |
| `alunos.csv` | Alunos fictícios vinculados às turmas | Identificador, data de ingresso e `origem` |
| `aulas.csv` | Aulas registradas com status `REALIZADA` | Datas ISO e horários válidos |
| `frequencias.csv` | Chamadas (`PRESENTE`, `ATRASO`, `AUSENTE`, `FALTA_JUSTIFICADA`) | Inclui 5 rejeições controladas (duplicidade, status inválido, FK ausente, data inválida e `FALTA_JUSTIFICADA` sem justificativa `#133`) |
| `avaliacoes.csv` | Avaliações com `valor_total` e `peso` positivos | Datas e pesos válidos |
| `notas.csv` | Notas dos estudantes por avaliação | Inclui 4 rejeições controladas (`nota < 0`, `nota > valor_total`, duplicidade e FK ausente) |
| `comentarios.csv` | Registros pedagógicos com flag `visivel_aluno` | Inclui registro sigiloso `SAUDE` com `visivel_aluno=false` |

## Como executar o pipeline usando esta amostra

```bash
PYTHONPATH=data_science/src python -m edulytics_ds.pipeline --raw-dir data/sample --output-dir data_science/data/sample_run
```
