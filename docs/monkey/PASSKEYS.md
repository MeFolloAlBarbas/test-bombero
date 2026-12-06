# Passkeys en Monkey — análisis y opciones

Fecha: 6 de diciembre de 2026. Estado: **decisión pendiente**. No hay código escrito.

---

## 1. Lo que se ha verificado

- **Firebase Authentication no ofrece passkey/WebAuthn como método de acceso nativo**
  (comprobado en la documentación y en el estado público de 2026). Firebase cubre
  anonymous, email, teléfono, proveedores federados y MFA, pero no passkeys.
- Para un login real con passkey hacen falta dos piezas que hoy no existen en el
  proyecto: un **backend de confianza** que genere y verifique el reto WebAuthn, y una
  forma de emitir sesión de Firebase (custom token).
- La extensión `firebase-web-authn` existe, pero se apoya en **Cloud Functions** y
  exige activar facturación (plan Blaze), aunque el consumo quede dentro del tramo
  gratuito. Eso contradice la regla de "sin costes obligatorios".
- Servicios externos de passkeys (Corbado, Hanko y similares) tienen planes gratuitos,
  pero añaden dependencia, envían datos a terceros y sus condiciones pueden cambiar.
  No se adoptan sin aprobación.

Conclusión: **un passkey que sustituya al PIN en el servidor no es viable hoy a coste
cero** con la arquitectura actual (GitHub Pages + Firebase Spark).

---

## 2. Opciones

### A. Desbloqueo local con WebAuthn (gratis, sin backend)

- El dispositivo registra una credencial de plataforma (huella, cara o PIN del sistema).
- La credencial sirve para **desbloquear la sesión ya iniciada en ese dispositivo**,
  no para autenticarse contra Firebase.
- El PIN sigue existiendo como respaldo y para entrar en un dispositivo nuevo.
- Límite honesto: protege frente a alguien que coge el móvil o el ordenador, pero no
  frente a un atacante que conozca el nombre y el PIN. No es "seguridad de cuenta".
- Requiere cifrar localmente la clave del perfil con un secreto derivado de la
  credencial (por ejemplo, la extensión PRF de WebAuthn, si el navegador y el
  autenticador la soportan). Sin eso, el desbloqueo sería solo una cortina.
- Compatibilidad: buena en Chrome Android y escritorio; hay que probar Safari/iOS y
  el comportamiento cuando no hay biometría.

**Coste:** 0 €. **Riesgo:** medio (complejidad y compatibilidad). **Utilidad:** alta en
dispositivos compartidos; nula frente a un atacante con el PIN.

### B. Passkey real con Firebase + Cloud Functions

- WebAuthn completo con verificación en servidor y custom tokens.
- Exige plan Blaze y mantenimiento de funciones, secretos y recuperación.
- Es la única opción que sustituye de verdad al PIN.

**Coste:** requiere facturación. **Riesgo:** alto. **Utilidad:** alta.

### C. Proveedor externo de passkeys

- Corbado, Hanko u otro, con plan gratuito limitado.
- Añade una dependencia externa y saca datos de autenticación del entorno actual.

**Coste:** 0 € con límites, pero no garantizado. **Riesgo:** alto por dependencia.

---

## 3. Recomendación

1. Si el objetivo es **comodidad y protección en un dispositivo compartido**: opción A,
   presentada como "desbloqueo con huella" y no como "passkey de la cuenta".
2. Si el objetivo es **seguridad real de la cuenta**: opción B, pero antes hay que
   aprobar la facturación y diseñar la recuperación (no dejar a nadie fuera si pierde
   el dispositivo).
3. No hacer una maqueta que parezca segura y no lo sea. Si no se puede verificar en
   servidor, debe decirse claramente en la interfaz.

---

## 4. Requisitos mínimos si se aprueba la opción A

- Registrar al menos una credencial y permitir borrarla.
- PIN de respaldo siempre disponible; nunca bloquear la cuenta.
- Cifrado local de la clave del perfil; sin secreto en claro.
- Aviso claro de que el desbloqueo es de este dispositivo.
- Pruebas en Chrome Android, Chrome escritorio y Safari/iOS.
- Sin telemetría ni datos biométricos: la biometría la gestiona el sistema operativo.
