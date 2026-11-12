import Joi from 'joi';

export const configValidationSchema = Joi.object({
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),

  PORT: Joi.number().port().default(3000),
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),

  FORTYTWO_CLIENT_ID: Joi.string().required(),
  FORTYTWO_CLIENT_SECRET: Joi.string().required(),
  FORTYTWO_CALLBACK_URL: Joi.string().uri().required(),

  FRONTEND_URL: Joi.string().uri().required(),
  CORS_ORIGIN: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .custom((value: string, helpers) =>
      new URL(value).origin === value ? value : helpers.error('any.invalid'),
    )
    .required(),
  UPLOAD_DIR: Joi.string().required(),

  ROOM_CUSTOM_PARAGRAPH_MIN: Joi.number().integer().min(1).default(20),
  ROOM_CUSTOM_PARAGRAPH_MAX: Joi.number()
    .integer()
    .min(Joi.ref('ROOM_CUSTOM_PARAGRAPH_MIN'))
    .default(1000),

  ROOM_MAX_TIME_MIN: Joi.number().integer().min(1).default(15),
  ROOM_MAX_TIME_MAX: Joi.number()
    .integer()
    .min(Joi.ref('ROOM_MAX_TIME_MIN'))
    .default(300),

  ELO_PRIVATE_MATCHES: Joi.boolean().default(false),
});
