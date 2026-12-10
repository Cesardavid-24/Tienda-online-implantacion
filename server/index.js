const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./db');
const { loginHandler, sessionHandler } = require('./login');
const { logoutHandler } = require('./logout');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos del proyecto
const publicDir = path.join(__dirname, '..');
app.use(express.static(publicDir));

// Ruta directa a la pantalla de login
app.get('/login', (req, res) => {
  res.sendFile(path.join(publicDir, 'login.html'));
});

// Endpoint de verificación del servidor y la base de datos
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.json({
      ok: true,
      server: 'running',
      database: 'connected',
    });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      server: 'running',
      database: 'disconnected',
      error: error.code || error.message,
    });
  }
});

// Rutas de autenticación (separadas por módulo)
app.post('/api/login', loginHandler);
app.get('/api/session', sessionHandler);
app.post('/api/logout', logoutHandler);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
  console.log(`Pantalla de login disponible en http://localhost:${PORT}/login.html`);
});
