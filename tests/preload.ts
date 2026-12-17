Object.assign(process.env, { NODE_ENV: 'test' })
process.env.SECRET_KEY = 'security-tests-only-secret-key'
process.env.ALGORITHM = 'HS256'
process.env.ACCESS_TOKEN_EXPIRE_MINUTES = '30'
