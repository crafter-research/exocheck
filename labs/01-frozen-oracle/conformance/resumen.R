#!/usr/bin/env Rscript
# Language-agnostic conformance implementation of Lab 01 in base R (zero CRAN dependencies).
# Reads the exact same frozen CSV slices and emits out-r/<scenario>.json for verification
# against the identical SHA-256 pinned ExoCheck oracle.

args <- commandArgs(trailingOnly = TRUE)
data_dir <- if (length(args) >= 1) args[1] else "labs/01-frozen-oracle/work/data"
out_dir <- if (length(args) >= 2) args[2] else "out-r"

dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

json_quote <- function(s) {
  escaped <- gsub("\\\\", "\\\\\\\\", s)
  escaped <- gsub("\"", "\\\\\"", escaped)
  paste0("\"", escaped, "\"")
}

json_int <- function(n) {
  sprintf("%.0f", n)
}

json_str_array <- function(vec) {
  if (length(vec) == 0) return("[]")
  paste0("[", paste(vapply(vec, json_quote, character(1)), collapse = ", "), "]")
}

summarize_csv <- function(csv_path, target_pliego_key = "E.11.011") {
  df <- read.csv(
    csv_path,
    colClasses = c(
      as_of = "character",
      source_feed = "character",
      nivel = "character",
      sector = "character",
      pliego = "character",
      entity_name = "character",
      categoria = "character",
      generica_code = "character",
      generica_label = "character",
      pia_c = "numeric",
      pim_c = "numeric",
      certificacion_c = "numeric",
      comp_anual_c = "numeric",
      comp_mensual_c = "numeric",
      devengado_c = "numeric",
      girado_c = "numeric"
    ),
    stringsAsFactors = FALSE
  )

  keys <- paste(df$nivel, df$sector, df$pliego, sep = ".")
  sel <- df[keys == target_pliego_key, , drop = FALSE]

  if (nrow(sel) == 0) {
    return('{\n  "error": "EMPTY_SLICE",\n  "as_of_dates": []\n}\n')
  }

  cutoffs <- sort(unique(sel$as_of))
  if (length(cutoffs) != 1) {
    return(paste0(
      '{\n  "error": "MIXED_CUTOFF",\n  "as_of_dates": ',
      json_str_array(cutoffs),
      '\n}\n'
    ))
  }

  pim_c <- sum(sel$pim_c)
  certificacion_c <- sum(sel$certificacion_c)
  comp_anual_c <- sum(sel$comp_anual_c)
  comp_mensual_c <- sum(sel$comp_mensual_c)
  devengado_c <- sum(sel$devengado_c)
  girado_c <- sum(sel$girado_c)

  por_certificar_c <- pim_c - certificacion_c
  certificado_sin_comprometer_c <- certificacion_c - comp_anual_c
  comp_anual_sin_mensual_c <- comp_anual_c - comp_mensual_c
  comprometido_sin_devengar_c <- comp_mensual_c - devengado_c
  devengado_sin_girar_c <- devengado_c - girado_c
  saldo_por_devengar_c <- pim_c - devengado_c

  inverted <- any(c(
    por_certificar_c,
    certificado_sin_comprometer_c,
    comp_anual_sin_mensual_c,
    comprometido_sin_devengar_c,
    devengado_sin_girar_c
  ) < 0)

  flags <- if (inverted) c("SECUENCIA_INVERTIDA") else character(0)

  cuello_json <- "null"
  if (!inverted && pim_c > 0) {
    cand_names <- c("por_certificar", "certificado_sin_comprometer", "comprometido_sin_devengar")
    cand_vals <- c(por_certificar_c, certificado_sin_comprometer_c, comprometido_sin_devengar_c)
    idx <- which.max(cand_vals)
    if (cand_vals[idx] > 0) {
      cuello_json <- json_quote(cand_names[idx])
    }
  }

  paste0(
    "{\n",
    '  "as_of": ', json_quote(cutoffs[1]), ",\n",
    '  "pliego_key": ', json_quote(target_pliego_key), ",\n",
    '  "metrics_c": {\n',
    '    "pim_c": ', json_int(pim_c), ",\n",
    '    "certificacion_c": ', json_int(certificacion_c), ",\n",
    '    "comp_anual_c": ', json_int(comp_anual_c), ",\n",
    '    "comp_mensual_c": ', json_int(comp_mensual_c), ",\n",
    '    "devengado_c": ', json_int(devengado_c), ",\n",
    '    "girado_c": ', json_int(girado_c), ",\n",
    '    "por_certificar_c": ', json_int(por_certificar_c), ",\n",
    '    "certificado_sin_comprometer_c": ', json_int(certificado_sin_comprometer_c), ",\n",
    '    "comp_anual_sin_mensual_c": ', json_int(comp_anual_sin_mensual_c), ",\n",
    '    "comprometido_sin_devengar_c": ', json_int(comprometido_sin_devengar_c), ",\n",
    '    "devengado_sin_girar_c": ', json_int(devengado_sin_girar_c), ",\n",
    '    "saldo_por_devengar_c": ', json_int(saldo_por_devengar_c), "\n",
    "  },\n",
    '  "flags": ', json_str_array(flags), ",\n",
    '  "cuello": ', cuello_json, "\n",
    "}\n"
  )
}

scenarios <- c("consistent", "mixed_cutoff", "inverted_sequence", "pliego_011")
for (sc in scenarios) {
  in_file <- file.path(data_dir, paste0(sc, ".csv"))
  out_file <- file.path(out_dir, paste0(sc, ".json"))
  writeLines(summarize_csv(in_file, "E.11.011"), con = out_file, sep = "")
}
cat("Wrote", length(scenarios), "R conformance artifacts to", out_dir, "\n")
