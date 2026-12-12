const crypto = require('crypto');

const COOKIE_NAME = 'bodyloveu_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'bodyloveu_dev_secret_key';
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 horas

function signValue(encodedPayload) {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (!rawKey) continue;
    cookies[rawKey] = decodeURIComponent(rawVal.join('='));
  }

  return cookies;
}

// Crea y guarda la cookie de sesión firmada
function setSessionCookie(res, user) {
  const payload = {
    id_usuario: user.id_usuario,
    id_rol: user.id_rol,
    nombre_completo: user.nombre_completo,
    correo: user.correo,
    exp: Date.now() + SESSION_MAX_AGE_MS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signValue(encoded);
  const token = `${encoded}.${signature}`;

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  });
}

// Lee y valida la cookie de sesión desde la petición
function getSessionFromCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;

  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expectedSignature = signValue(encoded);
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.id_usuario || payload.exp < Date.now()) {
      return null;
    }
    return {
      id_usuario: payload.id_usuario,
      id_rol: payload.id_rol,
      nombre_completo: payload.nombre_completo,
      correo: payload.correo,
    };
  } catch {
    return null;
  }
}

// Elimina la cookie de sesión
function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

module.exports = {
  COOKIE_NAME,
  setSessionCookie,
  getSessionFromCookie,
  clearSessionCookie,
};
