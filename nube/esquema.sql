-- Cuentas de EndoInforme. a/ra: hash de la llave de ingreso y de la de recuperación. w/rw: llave del perfil, envuelta.
-- d: perfil cifrado en el navegador (ilegible aquí). id: hash del nombre de usuario.
CREATE TABLE IF NOT EXISTS cuentas (id TEXT PRIMARY KEY, a TEXT NOT NULL, ra TEXT NOT NULL, w TEXT NOT NULL, rw TEXT NOT NULL, d TEXT NOT NULL, rev INTEGER NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sesiones (t TEXT PRIMARY KEY, id TEXT NOT NULL, vence INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sesiones_id ON sesiones (id);
CREATE TABLE IF NOT EXISTS intentos (k TEXT PRIMARY KEY, n INTEGER NOT NULL, hasta INTEGER NOT NULL) WITHOUT ROWID;
