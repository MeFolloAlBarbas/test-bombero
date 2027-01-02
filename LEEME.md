# Talleres guardados

Programas para corregir mazos, sacados el 2/1/2027 de las ramas de trabajo ya borradas. Una carpeta por rama; cada `tarjetas.yml.txt` es su flujo, sin activar. Esta rama no lanza nada y no va a `main`.

Para usar uno: rama nueva desde `main`, copiar sus archivos a `.github/tarjetas/` y el flujo a `.github/workflows/tarjetas.yml`, y cambiar en él el nombre de la rama (en `on: push`) y el de la rama de datos (`ref`). Siempre con el permiso de Pedro para abrir los mazos.

- `calor-agua-taller`: el `mete.py` más completo de la serie de diciembre: textos, color, tarjetas nuevas y retiradas, y orden.
- `azul-taller`: lo mismo sin el orden, con los informes de morado y amarillo.
- `articulo-taller`: artículo a la línea gris, cifras, NO y SIN, y listas en vertical (`reglas.py`).
- `notas-26f-taller`: cambios de notas y mazos sin `monkey-manifest.json`. Su parche iba cifrado con un certificado que no se guarda aquí.
- `notas-26-taller`: saca unas tarjetas para verlas, cifradas con un certificado que hay que crear cada vez.
