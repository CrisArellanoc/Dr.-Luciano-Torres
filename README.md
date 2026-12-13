# Consultorio del Dr. Luciano Torres Sánchez

Aplicación en español para un médico. Retoma del panel de Liz Care la agenda y el expediente cronológico.

- **Agenda.** Alterna entre la lista diaria y la vista por hora. Elige la sede al crear o editar una cita. Los filtros por sede y estado conservan los horarios ocupados en las demás ubicaciones. La vista por hora parte de las 08:00 a las 19:00 y se amplía para incluir citas fuera de ese intervalo. Selecciona un espacio libre para agendar. La sincronización con Google Calendar queda pendiente.
- **Pacientes.** El expediente muestra la edad calculada, sexo, mano dominante, ocupación, estado de salud, alergias, medicamentos y antecedentes. En «Editar ficha» puedes completar o actualizar los datos. Al completar una cita puedes registrar diagnóstico, notas y plan de seguimiento. Los datos faltantes de registros anteriores se identifican como pendientes de registro.

## Abrir la demostración

Abre `public/index.html` en un navegador actual. La demostración incluye pacientes ficticios y guarda sus cambios en ese navegador. También puedes ejecutar `node server.js --demo` y abrir [la agenda de demostración](http://127.0.0.1:4173).

## Ejecutar en un equipo

Requiere Node.js 24 o posterior. Desde la carpeta del proyecto, ejecuta:

```bash
node server.js
```

Abre [el consultorio local](http://127.0.0.1:4173). Configura una contraseña al entrar por primera vez. La base SQLite arranca vacía y se guarda en `.data/consultorio.sqlite`. Los datos permanecen en ese equipo. Detén el servicio antes de copiar el archivo de base de datos como respaldo. Puedes cambiar el puerto con `CLINIC_PORT` y la ruta de la base con `CLINIC_DB_PATH`.

La aplicación usa el horario de Ciudad de México. Esta versión está pensada para evaluar el flujo en un equipo local. Para operar con expedientes reales, queda pendiente validar el entorno, los controles de acceso al equipo y el procedimiento de respaldo y recuperación.
