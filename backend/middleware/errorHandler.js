function notFound(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}` });
  }
  return next();
}

function errorHandler(err, req, res, _next) {
  console.error('[API ERROR]', err);
  const status = err.status || (err.code === '22P02' ? 400 : 500);
  const message =
    err.code === '22P02'
      ? 'Format parameter atau data tidak valid.'
      : err.code === '23503'
        ? 'Data referensi yang dipilih tidak ditemukan.'
        : err.message || 'Terjadi kesalahan pada server.';
  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
