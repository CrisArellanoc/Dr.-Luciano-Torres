# Consultorio del Dr. Luciano Torres

Aplicación en español para un médico. Retoma del panel de Liz Care la agenda y el expediente cronológico.

- **Agenda.** Selección de fechas, filtro por estado y consulta de la próxima cita. Permite agendar, confirmar, reprogramar, cancelar y completar consultas. Comprueba que los horarios no se superpongan.
- **Pacientes.** Registro, búsqueda, ficha de contacto y antecedentes. El expediente reúne las próximas citas y el historial, con las notas registradas al completar una consulta.

## Abrir la demostración

Abre `public/index.html` en un navegador actual. La demostración incluye pacientes ficticios y guarda sus cambios en ese navegador. También puedes ejecutar `node server.js --demo` y abrir [la agenda de demostración](http://127.0.0.1:4173).

## Ejecutar en un equipo

Requiere Node.js 24 o posterior. Desde la carpeta del proyecto, ejecuta:

```bash
node server.js
```

Abre [el consultorio local](http://127.0.0.1:4173). Configura una contraseña al entrar por primera vez. La base SQLite arranca vacía y se guarda en `.data/consultorio.sqlite`. Los datos permanecen en ese equipo. Detén el servicio antes de copiar el archivo de base de datos como respaldo. Puedes cambiar el puerto con `CLINIC_PORT` y la ruta de la base con `CLINIC_DB_PATH`.

La aplicación usa el horario de Ciudad de México. Esta versión está pensada para evaluar el flujo en un equipo local. Para operar con expedientes reales, queda pendiente validar el entorno, los controles de acceso al equipo y el procedimiento de respaldo y recuperación.
