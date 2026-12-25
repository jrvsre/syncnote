const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-email": "El correo electrónico no es válido.",
  "auth/missing-password": "Escribe tu contraseña.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/email-already-in-use":
    "Ya existe una cuenta con ese correo. Inicia sesión.",
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/user-not-found": "Correo o contraseña incorrectos.",
  "auth/too-many-requests":
    "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  "auth/user-disabled": "Esta cuenta está desactivada.",
  "auth/popup-blocked":
    "El navegador bloqueó la ventana de Google. Inténtalo de nuevo o usa correo y contraseña.",
  "auth/popup-closed-by-user": "Se canceló el inicio de sesión con Google.",
  "auth/cancelled-popup-request": "Se canceló el inicio de sesión con Google.",
  "auth/account-exists-with-different-credential":
    "Ese correo ya está registrado con otro método de acceso.",
  "auth/network-request-failed":
    "No hay conexión. Revisa tu internet e inténtalo de nuevo.",
  "auth/operation-not-allowed":
    "El método de acceso no está activado en Firebase.",
  "auth/unauthorized-domain":
    "Este dominio no está autorizado en Firebase Authentication.",
  "auth/credential-already-in-use": "Esa cuenta ya está vinculada a otro usuario.",
  "auth/missing-email": "Escribe tu correo electrónico.",
};

export function getAuthErrorCode(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return "";
}

export function authErrorMessage(error: unknown, fallback: string): string {
  const code = getAuthErrorCode(error);
  return AUTH_ERROR_MESSAGES[code] ?? fallback;
}
