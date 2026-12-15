// Plantillas de fábrica (agente revisor). Solo ids y valores de campo existentes en los módulos.
// state = { sections: { <secId>: { v:{...}, findings:[{ fid, v:{...} }], on? } }, frascos:[{ sitio, n }] }
(function () {
  'use strict';

  // Sydney en 1 frasco por defecto (preferencia de Lucho, v1.2.8); 2, 3 o 5 frascos se eligen en Biopsias
  var SYDNEY = [
    { sitio: 'protocolo Sydney: antro (Sydney 1-2), incisura angularis/ángulo (Sydney 3) y cuerpo (Sydney 4-5)', n: 5 }
  ];
  var EGGIM0 = { eggim_on: true, eg_ame: '0', eg_ama: '0', eg_inc: '0', eg_cme: '0', eg_cma: '0' };
  // Indicaciones al alta de colonoscopia: las de fábrica + intervalo de control redactado según hallazgos
  var ALTA_COL = { on: true, v: { ind: ['liviano', 'sedacion', 'urgencia', 'control'], control: 'auto' } };
  var PEG = { prep: 'polietilenglicol (PEG)', prep_reg: 'en dosis fraccionada' }; // Boston vacío: lo marca el médico en cada examen (Lucho, 2026-11-28)
  function merge() {
    var o = {};
    for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k]; }
    return o;
  }

  // Plantillas por ESCENARIO: nombre genérico + entre paréntesis lo que trae. Se ajustan con clics
  // y cada una se puede "Editar" desde el inicio para guardar la versión propia.

// EDA 1. Tamizaje de cáncer gástrico
  EndoApp.preset({
    id: 'pre_eda_screening_normal', label: 'Tamizaje gástrico (Kimura, EGGIM, Kyoto, Yagi)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['screening'], tecnica: ['luz blanca HD', 'NBI'] } },
        estomago: { v: merge(EGGIM0, { kimura: 'C-0', rac: 'presente' }) },
        eda_proc: { v: { ureasa: '', ureasa_sitio: ['antro', 'cuerpo'] } }
      },
      frascos: SYDNEY
    }
  });

  // EDA. Dispepsia / ERGE
  EndoApp.preset({
    id: 'pre_eda_dispepsia', label: 'Dispepsia o ERGE (Sydney, ureasa)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['dispepsia'] } },
        eda_proc: { v: { ureasa: '', ureasa_sitio: ['antro', 'cuerpo'] } }
      },
      frascos: SYDNEY
    }
  });

  // EDA. Anemia / sospecha de enfermedad celíaca
  EndoApp.preset({
    id: 'pre_eda_anemia_celiaca', label: 'Anemia o sospecha celíaca (Sydney, biopsias duodenales)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['anemia', 'celiaca'] } }
      },
      // v1.2.45 (Lucho): también Sydney (orden del recorrido: estómago antes que duodeno)
      frascos: SYDNEY.concat([
        { sitio: 'bulbo duodenal', n: 2 },
        { sitio: 'segunda porción duodenal', n: 4 }
      ])
    }
  });

// EDA 2. Hemorragia digestiva alta: una plantilla por sitio de la fuente (v1.2.50, Lucho: no asumir duodeno).
  // Cada una trae la lesión ya en su órgano; si la fuente resulta estar en otro, el selector «Órgano» de la tarjeta la mueve.
  var ALTA_HOSP = { on: true, v: { paciente: 'hosp', auto_tx: true } };
  var RIESGO = { v: {}, findings: [{ fid: 'hem_riesgo', v: {} }] };
  EndoApp.preset({
    id: 'pre_eda_hda_ulcera_gastrica', label: 'Sangrado digestivo alto: úlcera gástrica (Forrest, hemostasia)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'] } },
        estomago: {
          v: { contenido: 'hematina', tor_ep: '2', tor_a: '2' },
          findings: [{ fid: 'hem_ulcera', v: { forrest: 'IIa', loc: 'antro', pared_g: 'curvatura menor', size: 15, numero: 'unica', prof: 'excavada', etiol: 'peptica', tx: ['adrenalina', 'clips'], adr_dil: '1:10.000', adr_ml: '', clips_n: '', tx_res: 'hemostasia' } }]
        },
        eda_proc: RIESGO,
        alta: ALTA_HOSP
      },
      frascos: []
    }
  });
  // (conserva el id antiguo: las versiones propias guardadas desde esta plantilla siguen funcionando)
  EndoApp.preset({
    id: 'pre_eda_hda_forrest_iia', label: 'Sangrado digestivo alto: úlcera duodenal (Forrest, hemostasia)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'] } },
        estomago: { v: { contenido: 'hematina', tor_ep: '2', tor_a: '2' } },
        duodeno: {
          v: { inmersion: false },
          findings: [{ fid: 'hem_ulcera', v: { forrest: 'IIa', loc: 'bulbo cara posterior', size: 12, numero: 'unica', prof: 'excavada', etiol: 'peptica', tx: ['adrenalina', 'clips'], adr_dil: '1:10.000', adr_ml: '', clips_n: '', tx_res: 'hemostasia' } }]
        },
        eda_proc: RIESGO,
        alta: ALTA_HOSP
      },
      frascos: []
    }
  });
  // Fuente aún no definida: solo la sangre en el estómago; al agregar la lesión donde esté, desaparece "no se identifica fuente"
  EndoApp.preset({
    id: 'pre_eda_hda_sin_fuente', label: 'Sangrado digestivo alto: fuente por definir (restos hemáticos, sin lesión marcada)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'] } },
        estomago: { v: {}, findings: [{ fid: 'hem_sangrado', v: { tipo: ['restos hemáticos'], cant: 'moderada' } }] },
        eda_proc: RIESGO,
        alta: ALTA_HOSP
      },
      frascos: []
    }
  });

// EDA 3. Hemorragia variceal (esofágica y gástrica)
  EndoApp.preset({
    id: 'pre_eda_varices_ligadura', label: 'Sangrado variceal esofágico (várices, ligadura)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'] } },
        esofago: {
          v: {},
          findings: [{ fid: 'hem_varices_eso', v: { tam: 'grandes', ext: 'tercios medio e inferior', cordones: '4', rojos: [], color: '', txv: ['ligadura'], bandas: 6 } }]
        },
        estomago: { v: {}, findings: [{ fid: 'est_gph', v: { sev: 'leve' } }] },
        eda_proc: RIESGO,
        alta: ALTA_HOSP
      },
      frascos: []
    }
  });
  EndoApp.preset({
    id: 'pre_eda_varices_gastricas', label: 'Sangrado variceal gástrico (Sarin, cianoacrilato)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'] } },
        estomago: { v: {}, findings: [{ fid: 'hem_varices_gas', v: { sarin: 'GOV2', sangrado: 'pezon', txg: ['ciano'], ciano_ml: 1 } }, { fid: 'est_gph', v: { sev: 'leve' } }] },
        eda_proc: RIESGO,
        alta: ALTA_HOSP
      },
      frascos: []
    }
  });

  // EDA. Urgencia / UCI: HDA en paciente intubado
  EndoApp.preset({
    id: 'pre_eda_urgencia_uci', label: 'Urgencia / UCI (HDA, intubado)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['HDA'], contexto: 'UCI', intubado: true, sed_anest: 'equipo UCI', eritro: true, sedacion: [] } },
        estomago: { v: {}, findings: [{ fid: 'hem_sangrado', v: { tipo: ['restos hemáticos'], cant: 'moderada' } }] },
        eda_proc: { v: {}, findings: [{ fid: 'hem_riesgo', v: {} }] },
        alta: { on: true, v: { paciente: 'hosp', auto_tx: true } }
      },
      frascos: []
    }
  });

  // EDA. Ligadura programada (ambulatoria)
  EndoApp.preset({
    id: 'pre_eda_ligadura_programada', label: 'Ligadura programada de várices (sesión, bandas)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['varices_ctrl'] } },
        esofago: {
          v: {},
          findings: [{ fid: 'hem_varices_eso', v: { estado: 'remanentes', tam: 'medianas', ext: 'tercio inferior', txv: ['ligadura'], bandas: '', sesion: '' } }]
        },
        alta: { on: true, v: { paciente: 'amb', auto_tx: true } }
      },
      frascos: []
    }
  });

  // EDA. Tamizaje de várices negativo
  EndoApp.preset({
    id: 'pre_eda_tamizaje_varices', label: 'Tamizaje de várices / pre-trasplante (Sarin, GPH)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['varices'] } },
        esofago: { v: { sinVarices: true } }
      },
      frascos: []
    }
  });

// EDA 6. Esófago de Barrett
  EndoApp.preset({
    id: 'pre_eda_barrett_seattle', label: 'Esófago de Barrett (Praga, Seattle)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['metaplasia'], tecnica: ['luz blanca HD', 'NBI'] } },
        esofago: {
          v: { lineaZ: 36, relacion: 'barrett' },
          findings: [{ fid: 'eso_barrett', v: { c: 2, m: 4, pliegues: 40, lesion: 'no', biopsias: 'seattle' } }]
        }
      },
      frascos: [
        // coherente con eso_barrett.biopsy(): M4, cada 2 cm → 3 niveles × 4 = 12 muestras
        { sitio: 'esófago de Barrett, protocolo de Seattle', n: 12 }
      ]
    }
  });

  // EDA. Cuerpo extraño / impactación
  EndoApp.preset({
    id: 'pre_eda_cuerpo_extrano', label: 'Cuerpo extraño (bolo, pila, extracción)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['cuerpo'] } },
        esofago: {
          v: {},
          findings: [{ fid: 'eso_cuerpo_extrano', v: { tipo: 'bolo', loc: 'tercio inferior', manejo: 'push', mucosa: 'indemne' } }]
        }
      },
      // impactación alimentaria: biopsias esofágicas para descartar esofagitis eosinofílica (ESGE 2016 / guías EoE)
      frascos: [{ sitio: 'Esófago proximal y distal (descartar esofagitis eosinofílica)', n: 6 }]
    }
  });

// EDA. Ingesta de cáusticos
  EndoApp.preset({
    id: 'pre_eda_causticos', label: 'Ingesta de cáusticos (Zargar esófago y estómago)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['causticos'] } },
        esofago: { v: {}, findings: [{ fid: 'eso_caustica', v: { grado: 'IIa', locs: ['tercio medio', 'tercio inferior'] } }] },
        estomago: { v: {}, findings: [{ fid: 'est_caustica', v: { grado: 'I', locs: ['antro'] } }] },
        alta: { on: true, v: { paciente: 'hosp', ind: ['urgencia', 'control'] } }
      },
      frascos: []
    }
  });

// EDA 4. Instalación de sonda nasogástrica / nasoyeyunal
  EndoApp.preset({
    id: 'pre_eda_sonda', label: 'Colocación de sonda (nasogástrica, nasoyeyunal)', exam: 'eda',
    state: {
      sections: {
        eda_proc: { v: {}, findings: [{ fid: 'tx_sny', v: { tipo: 'ng' } }] },
        alta: { on: true, v: { paciente: 'hosp' } }
      },
      frascos: []
    }
  });

// EDA 5. Paciente con cirugía bariátrica: bypass en Y de Roux (sin antro, píloro ni duodeno accesibles) y manga
  EndoApp.preset({
    id: 'pre_eda_bypass_ryg', label: 'Bypass gástrico en Y de Roux', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['bariatrica'] } },
        estomago: { v: {}, findings: [{ fid: 'est_bypass', v: {} }] }
      },
      frascos: []
    }
  });
  EndoApp.preset({
    id: 'pre_eda_bypass_ulcera_marginal', label: 'Gastrectomía en manga (sleeve)', exam: 'eda',
    state: {
      sections: {
        eda_datos: { v: { indicacion: ['bariatrica'] } },
        estomago: { v: {}, findings: [{ fid: 'est_manga', v: {} }] }
      },
      frascos: []
    }
  });

  // COLONO 7. Reservorio ileoanal (pouch) tras proctocolectomía por colitis ulcerosa
  EndoApp.preset({
    id: 'pre_col_pouch', label: 'Reservorio ileoanal / pouch (PDAI, cuff, asa aferente)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: { indic: ['Control de reservorio ileoanal'], alcance: 'reservorio', eii_tipo: 'pouch' } },
        recto: { title: 'Reservorio ileoanal', v: {}, findings: [{ fid: 'eii_pouch', v: {} }] },
        colon: { hide: true, v: {} }, ileon: { hide: true, v: {} }
      },
      frascos: []
    }
  });
  // COLONO 8. Hartmann: por colostomía y luego muñón rectal, antes de reconstituir el tránsito
  EndoApp.preset({
    id: 'pre_col_hartmann', label: 'Hartmann pre-reconstitución (colostomía + muñón rectal)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: { indic: ['Evaluación previa a reconstitución del tránsito'] } },
        colon: { v: {}, findings: [{ fid: 'cb_colostomia', v: {} }] },
        recto: { v: {}, findings: [{ fid: 'cb_hartmann', v: {} }] }
      },
      frascos: []
    }
  });

  // COLONO 1. Tamizaje o vigilancia sin hallazgos
  EndoApp.preset({
    id: 'pre_col_tamizaje_normal', label: 'Tamizaje o vigilancia (Boston, tiempo de retiro)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: merge(PEG, { indic: ['Tamizaje de cáncer colorrectal'] }) },
        alta: ALTA_COL
      },
      frascos: []
    }
  });

  // COLONO 2. Resección de pólipo(s)
  EndoApp.preset({
    id: 'pre_col_polipo_asa_fria', label: 'Resección de pólipo(s) (asa fría, caliente, pinza)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: merge(PEG, { indic: ['Tamizaje de cáncer colorrectal'] }) },
        colon: {
          v: {},
          findings: [{ fid: 'col_polipo', v: { loc: 'colon sigmoides', paris: '0-Is', size: 6, reseccion: 'asa fría', bloque: 'en bloque', margen: 'sin lesión residual', lecho: 'limpio', recup: 'sí' } }]
        },
        alta: ALTA_COL
      },
      frascos: []
    }
  });

  // COLONO 3. Lesión de extensión lateral
  EndoApp.preset({
    id: 'pre_col_lst', label: 'Lesión extensa / LST (mucosectomía, tatuaje)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: merge(PEG, { indic: ['Tamizaje de cáncer colorrectal'] }) },
        colon: { v: {}, findings: [{ fid: 'col_lst', v: { loc: 'colon ascendente', manejo: 'EMRp', margen: 'STSC', tatuaje: 'distal' } }] },
        alta: ALTA_COL
      },
      frascos: []
    }
  });

  // COLONO 4. Colitis ulcerosa
  EndoApp.preset({
    id: 'pre_col_cu_control', label: 'Colitis ulcerosa (Mayo, UCEIS, biopsias)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: { indic: ['Control de enfermedad inflamatoria intestinal'], eii_tipo: 'cu' } },
        colon: {
          v: {},
          findings: [{ fid: 'eii_cu', v: { hasta: 'colon sigmoides', mayo: '', uceis: true, montreal: 'auto', contexto: 'control', continuo: true, limite: 'nítido', biop: 'tomadas' } },
            { fid: 'eii_hallazgos', v: {}, _min: true }]
        },
        alta: ALTA_COL
      },
      frascos: [] // los frascos (biopsias escalonadas) los arma el hallazgo: siguen a «Sugerir»/ileoscopia/eliminar (EII-2)
    }
  });

  // COLONO 5. Enfermedad de Crohn
  EndoApp.preset({
    id: 'pre_col_crohn_sescd', label: 'Enfermedad de Crohn (SES-CD, Rutgeerts)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: { indic: ['Control de enfermedad inflamatoria intestinal'], eii_tipo: 'cd' } },
        colon: { v: {}, findings: [{ fid: 'eii_hallazgos', v: {}, _min: true }] },
        ileon: {
          v: {},
          findings: [{ fid: 'eii_crohn', v: {
            segs: ['íleon', 'colon derecho'],
            s_il_u: '2', s_il_s: '2', s_il_a: '2', s_il_e: '0',
            s_cd_u: '1', s_cd_s: '1', s_cd_a: '1', s_cd_e: '0',
            lesiones: ['úlceras serpiginosas', 'úlceras aftoides', 'áreas de mucosa respetada (skip lesions)', 'compromiso de la válvula ileocecal'],
            contexto: 'control', biop: 'tomadas'
          } }]
        },
        alta: ALTA_COL
      },
      frascos: [] // los frascos (biopsias escalonadas) los arma el hallazgo: siguen a «Sugerir»/ileoscopia/eliminar (EII-2)
    }
  });

  // COLONO 6. Hemorragia digestiva baja
  EndoApp.preset({
    id: 'pre_col_hdb', label: 'Sangrado digestivo bajo (divertículos, angiodisplasias)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: merge(PEG, { indic: ['Rectorragia'] }) },
        colon: { v: {}, findings: [{ fid: 'hem_diverticular', v: { loc: 'colon sigmoides' } }] },
        alta: ALTA_COL
      },
      frascos: []
    }
  });
  // COLONO. Urgencia: vólvulo de sigmoides / descompresión
  EndoApp.preset({
    id: 'pre_col_urgencia_volvulo', label: 'Urgencia (vólvulo, descompresión)', exam: 'colono',
    state: {
      sections: {
        col_datos: { v: { indic: ['Distensión abdominal / sospecha de vólvulo'], contexto: 'urgencia', prep: 'sin preparación' } },
        col_proc: { v: {}, findings: [{ fid: 'tx_descompresion', v: { dx: 'sigmoides', mucosa: 'viable', logrado: true, sonda: true } }] },
        alta: { on: true, v: { paciente: 'hosp', ind: ['urgencia'] } }
      },
      frascos: []
    }
  });
})();
