import type { ErrorHandler } from 'hono'

export const errorHandler: ErrorHandler = async (err, c) => {
  console.error('[error]', err)

  if (err.name === 'ZodError') {
    return c.json(
      {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Données invalides',
          details: (err as { errors: Array<{ path: string[]; message: string }> }).errors.map(
            (e) => ({ field: e.path.join('.'), message: e.message }),
          ),
        },
      },
      400,
    )
  }

  return c.json(
    {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Une erreur interne est survenue',
      },
    },
    500,
  )
}
