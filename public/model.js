(() => {
  const zone = 'America/Mexico_City'
  const states = {
    confirmed: 'Confirmada',
    pending: 'Pendiente',
    completed: 'Completada',
    cancelled: 'Cancelada',
  }
  const durations = [15, 30, 45, 60, 90, 120]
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

  class ValidationError extends Error {}

  function field(value, label, maximum, required = false) {
    if (typeof value !== 'string' || value.trim().length > maximum || (required && !value.trim())) {
      throw new ValidationError('Revisa el campo «' + label + '».')
    }
    return value.trim()
  }

  function apply(state, command, { id, now = new Date() }) {
    if (!command || typeof command !== 'object') throw new ValidationError('La solicitud no es válida.')
    if (command.kind === 'patient') {
      const existing = state.patients.find((patient) => patient.id === command.id)
      if (command.id && !existing) throw new ValidationError('El paciente ya no está disponible.')
      const patient = {
        id: existing?.id ?? id,
        name: field(command.name, 'Nombre completo', 120, true),
        phone: field(command.phone, 'Teléfono', 40),
        email: field(command.email, 'Correo', 160),
        background: field(command.background, 'Antecedentes', 4000),
      }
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
    if ((command.id && !existing) || (existing && !active(existing))) {
      throw new ValidationError('Esta cita ya no se puede modificar.')
    }
    let appointment
    if (command.kind === 'status') {
      if (!existing || !['confirmed', 'completed', 'cancelled'].includes(command.status)) {
        throw new ValidationError('El cambio de estado no es válido.')
      }
      if (command.status === 'completed' && !started(existing, now)) {
        throw new ValidationError('Puedes completar la cita a partir de su hora de inicio.')
      }
      appointment = { ...existing, status: command.status }
      if (command.status === 'completed') appointment.note = field(command.note, 'Nota de la consulta', 4000)
    } else if (command.kind === 'appointment') {
      const patientId = command.patientId
      const date = field(command.date, 'Fecha', 10, true)
      const time = field(command.time, 'Hora', 5, true)
      const duration = Number(command.duration)
      if (!state.patients.some((p) => p.id === patientId) || (existing && existing.patientId !== patientId)) {
        throw new ValidationError('Selecciona un paciente válido.')
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(calendarDate(date).valueOf()) || dateKey(calendarDate(date)) !== date) {
        throw new ValidationError('Selecciona una fecha válida.')
      }
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) || !durations.includes(duration) || minutes(time) + duration > 1440) {
        throw new ValidationError('La hora y la duración deben quedar dentro del mismo día.')
      }
      if (!['pending', 'confirmed'].includes(command.status)) throw new ValidationError('Selecciona un estado válido.')
      appointment = {
        id: existing?.id ?? id, patientId, date, time, duration, status: command.status,
        reason: field(command.reason, 'Motivo', 160, true), note: '',
      }
      const start = minutes(time)
      const conflict = state.appointments.some((item) => {
        const otherStart = minutes(item.time)
        return item.id !== appointment.id && item.date === date && item.status !== 'cancelled'
          && start < otherStart + item.duration && start + duration > otherStart
      })
      if (conflict) throw new ValidationError('El horario coincide con otra cita. Elige otra hora.')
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
      ['Mariana Torres', 'Consulta inicial de demostración. Prefiere contacto por correo.'],
      ['Carlos Méndez', 'Antecedentes de demostración registrados.'],
      ['Sofía Ramírez', 'Sin antecedentes consignados en la ficha de ejemplo.'],
      ['Diego Navarro', ''],
      ['Elena García', ''],
      ['Valeria Ortiz', ''],
    ].map(([name, background], index) => ({
      id: 'p' + index, name, background, phone: '', email: name.split(' ')[0].toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') + '@example.com',
    }))
    const appointments = [
      [0, 0, '09:00', 30, 'completed', 'Consulta de seguimiento', 'Consulta de ejemplo registrada para ilustrar la vista de historial.'],
      [1, 0, '10:00', 45, 'confirmed', 'Primera consulta'],
      [2, 0, '11:30', 30, 'pending', 'Revisión de resultados'],
      [3, 0, '13:00', 30, 'confirmed', 'Consulta de seguimiento'],
      [4, 0, '16:00', 30, 'pending', 'Consulta general'],
      [0, -14, '09:30', 30, 'completed', 'Primera consulta', 'Nota ficticia. Se programó una consulta de seguimiento.'],
      [1, -8, '13:00', 30, 'cancelled', 'Primera consulta'],
      [2, -5, '12:00', 30, 'completed', 'Consulta general', 'Nota ficticia de consulta.'],
      [5, 1, '09:30', 30, 'confirmed', 'Consulta general'],
      [0, 4, '11:30', 30, 'confirmed', 'Consulta de seguimiento'],
      [4, 6, '10:30', 30, 'pending', 'Revisión de resultados'],
      [3, 9, '13:00', 30, 'confirmed', 'Consulta general'],
    ].map(([patient, days, time, duration, status, reason, note = ''], index) => ({
      id: 'a' + index, patientId: 'p' + patient, date: addDays(date, days), time, duration, status, reason, note,
    }))
    return { patients, appointments }
  }

  const model = { states, durations, emptyState, calendarDate, dateKey, addDays, today, clock, minutes, timeAt, order, active, started, fold, ValidationError, apply, demo }
  if (typeof module === 'object' && module.exports) module.exports = model
  else globalThis.Clinic = model
})()
