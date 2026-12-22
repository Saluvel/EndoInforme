# EndoInforme — contrato de módulos (LEER COMPLETO)

App: un único HTML offline (sin internet, sin instalar) para redactar informes de Endoscopía Digestiva Alta (EDA) y Colonoscopía a punta de clicks. Español de Chile, lenguaje médico formal. Prioridad absoluta: **práctica, rápida, mínimos clicks** y redacción de altísima calidad.

El motor (core.js, lo escribe el integrador) renderiza la UI a partir de **datos declarativos** que registran los módulos. Tú escribes SOLO tu archivo `modules/<nombre>.js`. **JS puro ES2017, sin imports, sin dependencias, sin acceso a DOM.** Solo llamadas a `EndoApp.section(...)`, `EndoApp.finding(...)`, `EndoApp.preset(...)`.

## Secciones (ya acordadas; NO crees otras salvo que tu encargo lo diga)
| id | exam | order | título | dueño |
|---|---|---|---|---|
| `eda_datos` | eda | 0 | Datos del examen (header) | agente Esófago |
| `esofago` | eda | 20 | Esófago | agente Esófago |
| `estomago` | eda | 30 | Estómago | agente Estómago |
| `piloro` | eda | 40 | Píloro | agente Duodeno |
| `duodeno` | eda | 50 | Duodeno | agente Duodeno |
| `eda_proc` | eda | 60 | Procedimientos y test | agente Terapéutica |
| `col_datos` | colono | 0 | Datos del examen (header) | agente Colon-base |
| `ileon` | colono | 10 | Íleon | agente Colon-base |
| `colon` | colono | 20 | Colon | agente Colon-base |
| `recto` | colono | 30 | Recto y canal anal | agente Colon-base |
| `col_proc` | colono | 60 | Procedimientos | agente Terapéutica |
| `alta` | both | 90 | Indicaciones al alta (kind:'footer') | agente Conclusiones |

Biopsias (frascos) y Conclusión las maneja el motor (no las registres como sección).

## EndoApp.section(def)
```js
EndoApp.section({
  id: 'esofago', exam: 'eda', order: 20, title: 'Esófago',
  kind: 'body',            // 'header' (datos: se imprime arriba), 'body' (default), 'footer' (alta)
  locations: ['tercio superior','tercio medio','tercio inferior','unión esofagogástrica'], // para campos tipo loc/locs
  fields: [ /* campos de la sección, siempre visibles, ver "Campos" */ ],
  // Texto base de la sección. ctx.hasFindings indica si hay hallazgos agregados.
  // Debe sonar bien en ambos casos (sin hallazgos = descripción normal completa;
  // con hallazgos = descripción general sin contradecir, ej. "resto de la mucosa de aspecto normal").
  text: (v, h, ctx) => 'Paso fácil a través del esfínter esofágico superior. ...',
  // Conclusión de la sección cuando NO hay hallazgos (o null si no aporta). Ej: null
  conclNormal: (v, h, ctx) => null,
  // Opcional: líneas de conclusión extra derivadas de campos de sección (ej. Kimura/EGGIM, Boston)
  concl: (v, h, ctx) => [],
});
```
Para `kind:'header'`, `text` debe devolver líneas "Etiqueta: valor" separadas por `\n` (se imprimen arriba del informe).

## EndoApp.finding(def) — hallazgos
```js
EndoApp.finding({
  id: 'ulcera_peptica',            // único global, prefija con tu área si dudas (ej 'col_polipo')
  label: 'Úlcera péptica',         // texto del botón
  group: 'Úlceras y erosiones',    // agrupa en el selector
  where: ['estomago','duodeno'],   // secciones donde aparece
  keywords: 'forrest ulcera sangrado', // búsqueda rápida
  numbered: false,                 // true para LESIONES (pólipos, neoplasias, subepiteliales): el motor asigna nº global → v._tag = '(#3)'
  fields: [ ... ],
  text:  (v, h, ctx) => 'En la curvatura menor del antro se observa ...', // oración(es) del cuerpo
  concl: (v, h, ctx) => 'Úlcera gástrica Forrest III',   // UNA línea de conclusión (el motor la pasa a MAYÚSCULAS) o '' / null
  biopsy:(v, h, ctx) => 'úlcera de curvatura menor del antro',          // opcional: rótulo sugerido si el usuario manda a frasco
});
```
`ctx` = `{ section:'estomago', sectionTitle:'Estómago', exam:'eda' }`.

## Campos (fields)
```js
{ id:'forrest', label:'Forrest', type:'chips', options:[{v:'Ia',label:'Ia', hint:'sangrado en jet'}, ...], default:'III' }
```
Tipos:
- `chips`  elección única (botones). options: strings u objetos `{v,label,hint}`. Valor = string (o '' si nada).
- `multi`  elección múltiple → array de strings.
- `num`    número; usa `unit`, `min`,`max`,`step`. Valor = número o '' .
- `size`   tamaño en mm (motor muestra chips rápidos 3,5,10,15,20,30). Valor número o ''.
- `text`   texto libre corto. `placeholder`.
- `bool`   toggle → true/false.
- `select` desplegable (listas largas). options como chips.
- `loc`    una ubicación de `locations` de la sección actual (o `options` propio si das `options`).
- `locs`   varias ubicaciones → array.
Propiedades comunes: `default`, `show:(v)=>bool` (visibilidad condicional según otros valores), `wide:true`, `hint`. `defaultIn:{<sección>:valor}` reemplaza el `default` cuando el hallazgo se agrega en esa sección (ej. TNE en duodeno → tipo duodenal).
**Todo valor puede venir vacío** ('' / [] / undefined): tus funciones de texto deben manejarlo SIEMPRE sin romper y sin dejar huecos tipo "de  mm" o "undefined".
Pon `default` sensatos para que el caso típico salga con 1 click (filosofía: el hallazgo se agrega ya bien redactado y el usuario solo ajusta).

## Ayudantes h (disponibles en el motor y en el harness)
- `h.list(arr, conj='y')` → "a, b y c" (filtra vacíos)
- `h.cap(s)` primera mayúscula · `h.lc(s)` minúsculas
- `h.mm(n)` → "10 mm" o '' si vacío · `h.cm(n)` → "35 cm" o ''
- `h.opt(val, pre='', post='')` → pre+val+post si val no vacío, si no ''
- `h.sent(...parts)` → une partes no vacías con espacio, capitaliza, termina en punto. **Úsalo para cada oración**.
- `h.join(...sentences)` → une oraciones no vacías con espacio.
- `h.has(v.x)` → true si no vacío (array con elementos / string no vacío / número)
- `h.tag(v)` → v._tag ('(#3)') o ''

## EndoApp.preset(def) — plantillas de fábrica (solo agente Conclusiones)
```js
EndoApp.preset({ id:'eda_normal', label:'EDA normal', exam:'eda', state:{
  sections: { estomago: { v:{ toronto:'3+3+3+3' }, findings:[ { fid:'ulcera_peptica', v:{ forrest:'III' } } ] } },
  frascos: [ { sitio:'Antro e incisura (Sydney 1-3)', n:3 } ],
}});
```

- `group`: título bajo el que se muestra en el inicio y en Plantillas. `kw`: sinónimos para el buscador (sin tildes).
- `ask` (en un hallazgo o en una sección): campos que la plantilla no puede saber, p. ej. `{ fid:'hem_ulcera', ask:['forrest','size'], v:{ forrest:'IIa', size:'' } }`. Vacío = «Falta por llenar»; con valor de ejemplo = «por confirmar» hasta que el médico lo cambie o confirme. Los sí/no y las listas de signos nunca «faltan»: se confirman.
- Ninguna plantilla trae medidas, número de bandas o clips, volúmenes ni puntajes: se piden con `ask` (caso 141).

## Estilo de redacción (estándar de calidad)
- Cuerpo descriptivo, impersonal ("se observa", "se aprecia", "se identifica"), preciso, con medidas en mm/cm, ubicación anatómica exacta (pared, curvatura, tercio, cm desde arcada dentaria / margen anal), clasificaciones nombradas con su tipo exacto ("París 0-IIa", "Forrest IIb", "Los Ángeles B", "Kimura-Takemoto C-2", "Boston 3+3+3=9").
- Terapéutica en la misma descripción: técnica, insumos, resultado ("Se realiza polipectomía con asa fría, resección en bloque, lecho sin sangrado ni lesión residual; se recupera pieza para estudio histológico").
- Conclusión: corta, una línea por diagnóstico, con clasificación y nº de lesión (#n) cuando aplique, ej "PÓLIPO SÉSIL 0-Is DE 8 MM EN COLON SIGMOIDES (#1), RESECADO CON ASA FRÍA".
- Nada de datos de pacientes reales. Nunca.

## Probar
`node tools/harness.js modules/tuarchivo.js` → valida esquema, ejecuta cada hallazgo con valores por defecto, vacíos y cada opción, e imprime textos. Debe terminar sin ERRORES. Revisa que los textos impresos se lean como un informe de excelencia.
