// Un profesor no puede tener mas de este numero de examenes "en marcha" (sin
// finalizar) a la vez: al finalizar uno (o borrarlo), libera hueco para
// crear otro. Pensado para acotar cuanto puede crecer el almacenamiento
// compartido entre todos los profesores del centro.
export const MAXIMO_EXAMENES_ACTIVOS = 2;

// Vida util de un examen desde que se crea: pasado este plazo, un job
// programado (ver /api/cron/purgar-examenes-caducados) borra sus datos
// automaticamente, haya o no exportado ya el profesor el PDF.
export const DIAS_VIDA_UTIL_EXAMEN = 3;
