(() => {
  const zone = 'America/Mexico_City'
  const states = {
    confirmed: 'Confirmada',
    pending: 'Pendiente',
    completed: 'Completada',
    cancelled: 'Cancelada',
  }
  const durations = [15, 30, 45, 60, 90, 120]
  // An open-ended visit reserves the minimum slot without recording an estimated end.
  const reservedMinutes = (item) => item.duration ?? durations[0]
  const sites = {
    purisima: 'Secretaría de Salud de Guanajuato · Purísima del Rincón, Gto.',
    consultorio: 'Consultorio San Francisco del Rincón',
    medimac: 'Medimac Guanajuato',
    aranda: 'Hospital Aranda de la Parra · Puerto Interior',
    ug: 'Red Médica UG',
  }
  const sexes = ['Femenino', 'Masculino', 'Intersexual', 'Otro']
  const hands = ['Derecha', 'Izquierda', 'Ambas']
  const emptyState = () => ({ patients: [], appointments: [] })
  const calendarDate = (iso) => new Date(iso + 'T12:00:00Z')
  const dateKey = (date) => date.toISOString().slice(0, 10)
  const addDays = (iso, days) => {
    const date = calendarDate(iso)
    date.setUTCDate(date.getUTCDate() + days)
    return dateKey(date)
  }
  const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(now)
  const clock = (now = new Date()) => new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(now)
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const timeAt = (value) => String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
  const order = (a, b) => (a.date + a.time).localeCompare(b.date + b.time)
  const active = (appointment) => appointment.status === 'pending' || appointment.status === 'confirmed'
  const started = (appointment, now = new Date()) => appointment.date + appointment.time <= today(now) + clock(now)
  const fold = (value) => value.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

  function surgeryReason(reason) {
    const text = fold(reason)
    if (/\b(sin|no requiere|descartar|valoracion|evaluacion|seguimiento|revision|control|post?|previa|consulta|preoperatori[oa]|posoperatori[oa]|postoperatori[oa])\b/.test(text)) return false
    return /\b(cirugias?|intervencion quirurgica|procedimiento quirurgico|operacion)\b/.test(text)
  }

  class ValidationError extends Error {}

  function validDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(calendarDate(value).valueOf()) && dateKey(calendarDate(value)) === value
  }

  function age(birth, date = today()) {
    if (!birth || !validDate(birth) || birth > date) return ''
    const years = Number(date.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(date.slice(5) < birth.slice(5))
    if (years) return years === 1 ? '1 año' : years + ' años'
    return 'Menor de 1 año'
  }

  function field(value, label, maximum, required = false) {
    if (typeof value !== 'string' || value.trim().length > maximum || (required && !value.trim())) {
      throw new ValidationError('Revisa el campo «' + label + '».')
    }
    return value.trim()
  }

  function addSite(state, value, id) {
    const name = field(value, 'Nombre de la sede', 150, true).replace(/\s+/g, ' ')
    const existing = Object.entries({ ...sites, ...state.customSites }).find(([, label]) => fold(label) === fold(name))
    if (existing) return { state, id: existing[0] }
    const key = 'site-' + id
    return { state: { ...state, customSites: { ...state.customSites, [key]: name } }, id: key }
  }

  function apply(state, command, { id, now = new Date() }) {
    if (!command || typeof command !== 'object') throw new ValidationError('La solicitud no es válida.')
    if (command.kind === 'site') return addSite(state, command.customSite, id)
    if (command.kind === 'activity') {
      const current = state.patients.find((p) => p.id === command.id)
      if (!current || !['active', 'inactive'].includes(command.activity)) {
        throw new ValidationError('Revisa el paciente y su estado.')
      }
      const patients = state.patients.map((p) => p === current ? { ...p, active: command.activity === 'active' } : p)
      return { state: { ...state, patients }, id: current.id }
    }
    if (command.kind === 'patient') {
      const existing = state.patients.find((patient) => patient.id === command.id)
      if (command.id && !existing) throw new ValidationError('El paciente ya no está disponible.')
      const optional = (key, label, length) => field(command[key] ?? existing?.[key] ?? '', label, length)
      const patient = {
        id: existing?.id ?? id,
        active: existing?.active !== false,
        name: field(command.name, 'Nombre completo', 120, true),
        phone: field(command.phone, 'Teléfono', 40),
        email: field(command.email, 'Correo', 160),
        birth: optional('birth', 'Fecha de nacimiento', 10),
        sex: optional('sex', 'Sexo', 30),
        hand: optional('hand', 'Mano dominante', 20),
        occupation: optional('occupation', 'Ocupación', 120),
        worker: optional('worker', 'Nombre del trabajador', 80),
        employee: optional('employee', 'Número de empleado', 25),
        city: optional('city', 'Ciudad', 40),
        region: optional('region', 'Estado', 25),
        health: optional('health', 'Estado de salud', 1500),
        allergies: optional('allergies', 'Alergias', 1000),
        medication: optional('medication', 'Medicamentos actuales', 1500),
        background: optional('background', 'Antecedentes', 4000),
      }
      if (patient.birth && (!validDate(patient.birth) || patient.birth > today(now) || patient.birth < '1900-01-01')) {
        throw new ValidationError('Revisa la fecha de nacimiento. Debe ser una fecha válida hasta hoy.')
      }
      if (patient.sex && !sexes.includes(patient.sex)) throw new ValidationError('Revisa el sexo registrado.')
      if (patient.hand && !hands.includes(patient.hand)) throw new ValidationError('Revisa la mano dominante.')
      patient.healthDate = patient.health ? today(now) : ''
      if (existing && patient.health === existing.health) patient.healthDate = existing.healthDate
      if (patient.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.email)) {
        throw new ValidationError('Escribe un correo válido.')
      }
      if (patient.email && state.patients.some((p) => p.id !== patient.id && p.email.toLowerCase() === patient.email.toLowerCase())) {
        throw new ValidationError('Ya existe un paciente con ese correo.')
      }
      const patients = existing ? state.patients.map((item) => item.id === patient.id ? patient : item) : [...state.patients, patient]
      return { state: { ...state, patients }, id: patient.id }
    }

    const existing = state.appointments.find((item) => item.id === command.id)
    const closed = existing && !active(existing)
    const editingNotes = command.kind === 'surgery-notes' && existing?.endedAt
    if ((command.id && !existing) || (closed && !editingNotes && (command.kind !== 'appointment' || command.status !== existing.status))) {
      throw new ValidationError('Esta cita ya no se puede modificar.')
    }
    if (existing?.startedAt && !existing.endedAt && command.kind !== 'finish-surgery') {
      throw new ValidationError('La cirugía está en curso. Finalízala antes de modificar la cita.')
    }
    let appointment
    if (command.kind === 'start-surgery') {
      if (!existing || existing.duration !== null || existing.date !== today(now)) {
        throw new ValidationError('Solo puedes iniciar una cirugía de hoy con duración sin definir.')
      }
      if (state.appointments.some((item) => item.startedAt && !item.endedAt)) {
        throw new ValidationError('Ya hay una cirugía en curso. Finalízala antes de iniciar otra.')
      }
      appointment = { ...existing, startedAt: now.toISOString(), status: 'confirmed' }
    } else if (command.kind === 'finish-surgery') {
      if (!existing?.startedAt || existing.endedAt || now.getTime() < Date.parse(existing.startedAt)) {
        throw new ValidationError('No se pudo registrar el fin. Revisa la hora de inicio.')
      }
      appointment = { ...existing, status: 'completed', endedAt: now.toISOString(),
        actualDurationMs: now.getTime() - Date.parse(existing.startedAt) }
    } else if (editingNotes) {
      appointment = { ...existing, note: field(command.note, 'Nota de la consulta', 4000),
        diagnosis: field(command.diagnosis, 'Diagnóstico', 500), plan: field(command.plan, 'Plan y seguimiento', 1500) }
    } else if (command.kind === 'status') {
      if (!existing || !['confirmed', 'completed', 'cancelled'].includes(command.status)) {
        throw new ValidationError('El cambio de estado no es válido.')
      }
      if (command.status === 'completed' && !started(existing, now)) {
        throw new ValidationError('Puedes completar la cita a partir de su hora de inicio.')
      }
      appointment = { ...existing, status: command.status }
      if (command.status === 'completed') {
        appointment.note = field(command.note, 'Nota de la consulta', 4000)
        appointment.diagnosis = field(command.diagnosis ?? '', 'Diagnóstico', 500)
        appointment.plan = field(command.plan ?? '', 'Plan y seguimiento', 1500)
      }
    } else if (command.kind === 'appointment') {
      const patientId = command.patientId
      const date = field(command.date, 'Fecha', 10, true)
      const time = field(command.time, 'Hora', 5, true)
      const duration = command.duration === 'open' || command.duration === null ? null : Number(command.duration)
      if (!state.patients.some((p) => p.id === patientId) || (existing && existing.patientId !== patientId)) {
        throw new ValidationError('Selecciona un paciente válido.')
      }
      if (!validDate(date)) {
        throw new ValidationError('Selecciona una fecha válida.')
      }
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) || (duration !== null && !durations.includes(duration)) || minutes(time) + reservedMinutes({ duration }) > 1440) {
        throw new ValidationError('La hora y la duración deben quedar dentro del mismo día.')
      }
      if (!closed && !['pending', 'confirmed'].includes(command.status)) throw new ValidationError('Selecciona un estado válido.')
      if (existing?.endedAt && (duration !== null || date !== existing.date || time !== existing.time)) {
        throw new ValidationError('La cirugía ya tiene tiempos registrados. Conserva su fecha, hora y duración originales.')
      }
      if (command.status === 'completed' && !existing?.endedAt && !started({ date, time }, now)) {
        throw new ValidationError('Una consulta completada debe tener una fecha y hora pasadas.')
      }
      let site = command.site ?? existing?.site
      if (site === 'custom') {
        const created = addSite(state, command.customSite, id)
        site = created.id
        state = created.state
      }
      if (typeof site !== 'string' || !Object.hasOwn({ ...sites, ...state.customSites }, site)) {
        throw new ValidationError('Selecciona la sede de la cita.')
      }
      appointment = {
        ...existing,
        id: existing?.id ?? id, patientId, date, time, duration, site, status: command.status,
        reason: field(command.reason, 'Motivo', 160, true), note: existing?.note ?? '',
      }
      const surgical = command.surgery === undefined ? surgeryReason(appointment.reason) : command.surgery === 'yes'
      appointment.surgical = surgical
      appointment.hospital = surgical ? field(command.hospital ?? existing?.hospital ?? '', 'Hospital', 130) : ''
      appointment.preop = surgical ? field(command.preop ?? existing?.preop ?? '', 'Diagnóstico preoperatorio', 150) : ''
      const start = minutes(time)
      const conflict = state.appointments.some((item) => {
        const otherStart = minutes(item.time)
        return item.id !== appointment.id && item.date === date && item.status !== 'cancelled'
          && start < otherStart + reservedMinutes(item) && start + reservedMinutes(appointment) > otherStart
      })
      if (conflict && appointment.status !== 'cancelled') throw new ValidationError('El horario coincide con otra cita del médico. Elige otra hora, incluso si cambias de sede.')
    } else {
      throw new ValidationError('La operación no es válida.')
    }
    const appointments = existing
      ? state.appointments.map((item) => item.id === appointment.id ? appointment : item)
      : [...state.appointments, appointment]
    return { state: { ...state, appointments }, id: appointment.id }
  }

  function demo(date = today()) {
    const patients = [
      ['Mariana Torres', '1991-05-18', 'Femenino', 'Derecha', 'Diseñadora gráfica', 'En seguimiento por dolor en la muñeca derecha. Refiere mejoría al escribir.', 'Látex', 'Ninguno referido', 'Fractura de radio derecho en 2022.'],
      ['Carlos Méndez', '1978-11-22', 'Masculino', 'Izquierda', 'Carpintero', 'Dolor en el pulgar izquierdo.'],
      ['Sofía Ramírez', '1986-03-14', 'Femenino', 'Derecha', 'Docente', 'En revisión por rigidez de dedos.'],
      ['Diego Navarro', '2002-09-08', 'Masculino', 'Derecha', 'Estudiante', 'En seguimiento por lesión de mano.'],
      ['Elena García', '1961-04-20', 'Femenino', 'Ambas', 'Jubilada', 'Pendiente de valoración inicial.'],
      ['Valeria Ortiz', '1996-01-09', 'Femenino', 'Izquierda', 'Arquitecta', 'Molestia al sujetar objetos.'],
    ].map(([name, birth, sex, hand, occupation, health, allergies, medication, background = ''], index) => ({
      birth, sex, hand, occupation, health, healthDate: date, allergies, medication,
      id: 'p' + index, name, background, phone: '', email: name.split(' ')[0].toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') + '@example.com',
    }))
    const appointments = [
      [0, 0, '09:00', 30, 'confirmed', 'purisima', 'Revisión de muñeca derecha'],
      [1, 0, '10:00', 45, 'confirmed', 'purisima', 'Primera consulta'],
      [2, 0, '11:30', 30, 'pending', 'consultorio', 'Revisión de resultados'],
      [3, 0, '13:00', 30, 'confirmed', 'consultorio', 'Consulta de seguimiento'],
      [4, 0, '16:00', 30, 'pending', 'medimac', 'Consulta general'],
      [0, -14, '09:30', 30, 'completed', 'aranda', 'Primera consulta', 'Dolor al realizar movimientos repetitivos con la mano derecha.'],
      [1, -8, '13:00', 30, 'cancelled', 'purisima', 'Primera consulta'],
      [2, -5, '12:00', 30, 'completed', 'consultorio', 'Consulta general', 'Nota ficticia de consulta.'],
      [5, 1, '09:30', 30, 'confirmed', 'aranda', 'Consulta general'],
      [0, 4, '11:30', 30, 'confirmed', 'medimac', 'Consulta de seguimiento'],
      [4, 6, '10:30', 30, 'pending', 'aranda', 'Revisión de resultados'],
      [3, 9, '13:00', 30, 'confirmed', 'consultorio', 'Consulta general'],
      [0, -6, '12:00', 30, 'completed', 'medimac', 'Seguimiento de muñeca', 'Refiere menor molestia durante la jornada de trabajo.'],
    ].map(([patient, days, time, duration, status, site, reason, note = ''], index) => ({
      id: 'a' + index, patientId: 'p' + patient, date: addDays(date, days), time, duration, status, site, reason, note,
    }))
    return { patients, appointments }
  }

  const model = { sites, sexes, hands, age, states, durations, reservedMinutes, emptyState, calendarDate, dateKey, addDays, today, clock, minutes, timeAt, order, active, started, fold, surgeryReason, ValidationError, apply, demo }
  if (typeof module === 'object' && module.exports) module.exports = model
  else globalThis.Clinic = model
})()
