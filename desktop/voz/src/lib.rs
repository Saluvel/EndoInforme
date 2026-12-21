//! Dictado local de EndoInforme (app de escritorio). Todo corre en el equipo: sin API key, sin tokens, sin enviar audio.
//! - segmentador: corta el micrófono en frases (pausa o botón)
//! - oido: Whisper (whisper.cpp) + Silero VAD
//! - dictado: micrófono (cpal) y los hilos que transcriben
//! - modelos: descarga verificada (SHA-256) de modelos y motores la primera vez
//! - puente: «Chrome como micrófono» (servidor solo en 127.0.0.1) cuando Windows no le da el micrófono a la app
//! - interprete: Qwen3-4B con llama.cpp (llama-server) y salida restringida a las opciones de la app
pub mod dictado;
pub mod interprete;
pub mod modelos;
pub mod oido;
pub mod puente;
pub mod segmentador;
