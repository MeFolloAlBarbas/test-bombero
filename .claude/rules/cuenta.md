---
paths:
  - "cuenta.js"
  - "progreso.js"
  - "firestore.rules"
---

# Cuenta y Firebase

- Dos documentos que dependen uno del otro se escriben en un `writeBatch`.
- `firestore.rules` no se publica sola: Pedro la pega en la consola.
- Firebase es de pago por uso: no añadir lecturas ni escrituras que se puedan evitar.
- Probar también: al día siguiente, en un segundo dispositivo con el primero abierto, sin red un momento y con la copia guardada de la versión anterior.
