# Voz local (beta) de «Dictar examen»

Esta carpeta permite dictar **sin enviar el audio a nadie**: el reconocimiento (Whisper) corre en el propio computador, dentro del navegador.

- `worker.js`: el motor (propio de EndoInforme). Recibe audio y devuelve texto.
- [transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 (Apache-2.0, ver `LICENSE-transformers.txt`): `worker.js` lo baja de jsDelivr en esa versión exacta y solo lo ejecuta si su SHA-256 calza (abajo). No está en el repositorio porque el detector de secretos de GitHub confunde un nombre de clase del archivo minificado («Mistral3ForConditionalGeneration») con una clave.
- `ort-wasm-simd-threaded.asyncify.mjs` / `.wasm`: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.0-dev.20260914, licencia MIT.

El modelo de voz (`onnx-community/whisper-base`, o `whisper-small` si se elige «más preciso») se descarga **una sola vez** desde Hugging Face la primera vez que se usa la voz local, y queda guardado en el navegador. Desde ahí funciona sin internet. Solo se descargan archivos del modelo: el audio y el texto no salen del equipo.

Requisitos: Chrome o Edge actuales (WebAssembly SIMD). En Safari anterior a 16.4 (macOS Monterey o anterior) no funciona: ahí se usa la voz del navegador. En la app de escritorio la voz local llegará con un motor nativo (whisper.cpp).

SHA-256 (para verificar que no cambiaron):

```
8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb  transformers.min.js (jsDelivr, verificado por worker.js)
0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611  ort-wasm-simd-threaded.asyncify.mjs
49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082  ort-wasm-simd-threaded.asyncify.wasm
```
