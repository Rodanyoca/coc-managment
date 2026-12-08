import { LOGIN_MESSAGES } from "./login-form.ts"

export function describeAuthenticationFailure(_error: unknown) {
  void _error
  return { status: 503, message: LOGIN_MESSAGES.service }
}
