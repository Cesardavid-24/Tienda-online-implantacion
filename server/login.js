const crypto = require('crypto');
const db = require('./db');
const { setSessionCookie, getSessionFromCookie } = require('./cookies');

// Lógica de inicio de sesión (comparando solo correo y password en MD5)
async function loginHandler(req, res) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Debes ingresar tu correo electrónico y contraseña.',
      });
    }

    // Cifrar la contraseña con MD5
    const passwordHash = crypto.createHash('md5').update(password).digest('hex');

    // Comparar únicamente correo y password_hash en la tabla `usuarios`
    const [rows] = await db.execute(
      `SELECT id_usuario, id_rol, nombre_completo, correo
       FROM usuarios
       WHERE correo = ? AND password_hash = ?
       LIMIT 1`,
      [email, passwordHash]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        message: 'Correo o contraseña incorrectos.',
      });
    }

    const user = {
      id_usuario: rows[0].id_usuario,
      id_rol: rows[0].id_rol,
      nombre_completo: rows[0].nombre_completo,
      correo: rows[0].correo,
    };

    // Crear la cookie de sesión
    setSessionCookie(res, user);

    return res.status(200).json({
      ok: true,
      message: 'Inicio de sesión exitoso.',
      user,
    });
  } catch (error) {
    console.error('Error en POST /api/login:', error);

    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({
        ok: false,
        message: 'No se pudo conectar con la base de datos. Verifica que MySQL/XAMPP esté encendido.',
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Ocurrió un error interno en el servidor.',
    });
  }
}

// Verifica si existe una sesión activa a partir de la cookie
function sessionHandler(req, res) {
  const user = getSessionFromCookie(req);
  if (!user) {
    return res.status(401).json({
      ok: false,
      authenticated: false,
      user: null,
    });
  }

  return res.status(200).json({
    ok: true,
    authenticated: true,
    user,
  });
}

module.exports = {
  loginHandler,
  sessionHandler,
};
