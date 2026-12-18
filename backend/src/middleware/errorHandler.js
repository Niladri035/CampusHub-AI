export const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${err.stack || err.message}`);

  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      status: 'error',
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size limit.'
        : err.message || 'File upload failed.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      status: 'error',
      message: 'Invalid JSON request body.',
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      status: 'error',
      message: err.message || 'Validation failed.',
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      status: 'error',
      message: 'Invalid identifier format.',
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      status: 'error',
      message: 'A record with that unique value already exists.',
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    status: 'error',
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
