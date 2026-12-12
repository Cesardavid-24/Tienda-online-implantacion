const { clearSessionCookie } = require('./cookies');

// Lógica de cierre de sesión: elimina la cookie de sesión
function logoutHandler(req, res) {
  clearSessionCookie(res);

  return res.status(200).json({
    ok: true,
    message: 'Sesión cerrada correctamente.',
  });
}

module.exports = {
  logoutHandler,
};
