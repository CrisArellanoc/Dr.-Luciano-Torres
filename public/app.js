const M = globalThis.Clinic
const shell = document.querySelector('#shell')
const dialog = document.querySelector('#dialog')
const toast = document.querySelector('#toast')
const demoKey = 'luciano-torres-demo-v1'
const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2m-8 3h2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h8m-8 4h6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-9h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6"/>',
  edit: '<path d="m13.5 6.5 4 4m-13 9 4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11Z"/>',
  phone: '<path d="M22 17v3a2 2 0 0 1-2.2 2 18 18 0 0 1-7.7-2.7 18 18 0 0 1-5.4-5.5A18 18 0 0 1 4 6.1 2 2 0 0 1 6 4h3l2 5-2 2a14 14 0 0 0 4 4l2-2 5 2a2 2 0 0 1 2 2Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
}

let mode = 'demo'
let data = M.emptyState()
let day = M.today()
let month = day.slice(0, 7)
let calendarOpen = false
let filter = 'all'
let search = ''
let toastTimer
let returnFocus
let dialogSaving = false

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const person = (id) => data.patients.find((patient) => patient.id === id)
const initial = (name) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
const cap = (value) => value[0].toUpperCase() + value.slice(1)
const dateLabel = (iso, options) => new Intl.DateTimeFormat('es-MX', { ...options, timeZone: 'UTC' }).format(M.calendarDate(iso))
const longDate = (iso) => cap(dateLabel(iso, { weekday: 'long', day: 'numeric', month: 'long' }))
const shortDate = (iso) => dateLabel(iso, { day: 'numeric', month: 'short' }).replace('.', '')
const monthLabel = (iso) => cap(dateLabel(iso + '-01', { month: 'long', year: 'numeric' }))
const endTime = (appointment) => M.timeAt(M.minutes(appointment.time) + appointment.duration)
const pill = (status) => `<span class="pill ${status}"><i></i>${M.states[status]}</span>`
const avatar = (patient) => `<span class="avatar" aria-hidden="true">${escapeHtml(initial(patient.name))}</span>`
const option = (value, label, selected) => `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHtml(label)}</option>`
const iconButton = (action, glyph, label) => `<button type="button" class="icon-button" data-action="${action}" aria-label="${label}" title="${label}">${icon(glyph, 17)}</button>`
const button = (action, label, glyph, style = 'primary', id = '') => `<button type="button" class="button ${style}" data-action="${action}" ${id ? `data-id="${escapeHtml(id)}"` : ''}>${glyph ? icon(glyph, 19) : ''}${label}</button>`
const brand = () => `<img class="brand-logo" src="assets/logo.png" alt="" width="54" height="54"><span><strong>Dr. Luciano Torres</strong><small>Traumatología y ortopedia <span>Cirugía de mano</span></small></span>`
const mural = '<img class="mural" src="assets/manos.webp" width="1600" height="1200" alt="" fetchpriority="high">'

function route() {
  const [, id] = location.hash.slice(1).split('/')
  if (location.hash.startsWith('#pacientes')) return { page: 'patients', patient: id ? person(id) : null }
  return { page: 'agenda' }
}

function go(hash) {
  if (location.hash !== hash) location.hash = hash
  else render()
}

function showToast(message) {
  toast.textContent = message
  toast.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3700)
}

function render() {
  const { page, patient } = route()
  const current = page === 'agenda' ? 'Agenda' : 'Pacientes'
  document.title = `${patient ? patient.name : current} · Dr. Luciano Torres`
  shell.innerHTML = `
    <header class="masthead">
      <a href="#agenda" class="brand" aria-label="Dr. Luciano Torres. Ir a la agenda">${brand()}</a>
      <nav aria-label="Navegación principal">
        <a href="#agenda" ${page === 'agenda' ? 'aria-current="page"' : ''}>${icon('calendar')}<span>Agenda</span></a>
        <a href="#pacientes" ${page === 'patients' ? 'aria-current="page"' : ''}>${icon('users')}<span>Pacientes</span></a>
      </nav>
      <div class="account">
        <span class="mode-tag">${mode === 'demo' ? '<i></i>Demostración' : icon('lock', 14) + 'Sesión privada'}</span>
        ${mode === 'private' ? iconButton('logout', 'logout', 'Cerrar sesión') : ''}
      </div>
    </header>
    <div class="workspace">
      <main id="main" tabindex="-1">${page === 'agenda' ? agenda() : patient ? profile(patient) : directory()}</main>
    </div>`
}

function statusFilters(appointments) {
  const labels = { all: 'Todas', confirmed: 'Confirmadas', pending: 'Pendientes', completed: 'Completadas', cancelled: 'Canceladas' }
  const options = Object.entries(labels).map(([status, label]) => ({
    status, label, count: appointments.filter((item) => status === 'all' || item.status === status).length,
  }))
  return `<div class="filters" role="group" aria-label="Filtrar citas por estado">
    ${options.map(({ status, label, count }) => `
      <button type="button" data-action="filter" data-id="${status}" aria-pressed="${filter === status}">${label} <b>${count}</b></button>
    `).join('')}
    <select id="compact-filter" aria-label="Filtrar citas por estado">
      ${options.map(({ status, label, count }) => option(status, (status === 'all' ? 'Todas las citas' : label) + ' (' + count + ')', filter)).join('')}
    </select>
    <button type="button" data-action="toggle-calendar" aria-expanded="${calendarOpen}" aria-controls="calendar">
      ${icon('calendar', 17)} Calendario
    </button>
  </div>`
}

function agenda() {
  const appointments = data.appointments.filter((item) => item.date === day).sort(M.order)
  const displayed = filter === 'all' ? appointments : appointments.filter((item) => item.status === filter)
  const next = data.appointments.filter((item) => M.active(item) && item.date + endTime(item) > M.today() + M.clock()).sort(M.order)[0]
  return `
    <header class="cover">
      ${mural}
      <div class="cover-inner">
        <h1 id="agenda-title" aria-label="${longDate(day)} de ${day.slice(0, 4)}">
          <span class="month-line">${monthLabel(day.slice(0, 7))}</span>
          ${cap(dateLabel(day, { weekday: 'long' }))} ${Number(day.slice(8))}
        </h1>
        <div class="date-actions">
          ${iconButton('prev-day', 'back', 'Día anterior')}
          ${button('today', 'Hoy', '', 'secondary')}
          ${iconButton('next-day', 'arrow', 'Día siguiente')}
        </div>
      </div>
    </header>
    <div class="agenda-grid">
      <section class="agenda-card" aria-labelledby="day-title">
        <header class="card-heading">
          <h2 id="day-title">Citas del día</h2>
          ${button('new-appointment', 'Nueva cita', 'plus')}
        </header>
        ${statusFilters(appointments)}
        ${displayed.length ? `<div class="appointment-list">${displayed.map(appointmentRow).join('')}</div>`
          : empty('calendar', appointments.length ? 'Sin citas con este estado' : 'No hay citas para este día', appointments.length ? 'Elige otro estado para ver más citas.' : 'Selecciona otra fecha o agenda una cita.') }
      </section>
      <aside class="agenda-aside">${calendar()}${nextCard(next)}</aside>
    </div>`
}

function appointmentRow(item) {
  const patient = person(item.patientId)
  const dossier = 'Ver expediente de ' + escapeHtml(patient.name)
  return `<div class="appointment-row">
    <button type="button" class="visit" data-action="appointment" data-id="${escapeHtml(item.id)}">
      <span class="appointment-time"><strong>${item.time}</strong><small>${endTime(item)}</small></span>
      <span class="appointment-person"><strong>${escapeHtml(patient.name)}</strong><small>${escapeHtml(item.reason)}</small></span>
      ${pill(item.status)}
    </button>
    <a class="dossier" href="#pacientes/${encodeURIComponent(patient.id)}" aria-label="${dossier}" title="${dossier}">${icon('file', 19)}</a>
  </div>`
}

function calendar() {
  const first = month + '-01'
  const start = M.addDays(first, -((M.calendarDate(first).getUTCDay() + 6) % 7))
  const end = M.calendarDate(first)
  end.setUTCMonth(end.getUTCMonth() + 1)
  const dayCount = (end - M.calendarDate(start)) / 86_400_000
  const dates = Array.from({ length: Math.ceil(dayCount / 7) * 7 }, (_, index) => M.addDays(start, index))
  const currentDay = M.today()
  const marked = new Set(data.appointments.filter((item) => item.status !== 'cancelled').map((item) => item.date))
  return `<section id="calendar" class="calendar-card" aria-labelledby="calendar-title">
    <div class="calendar-month">
      <h2 id="calendar-title">${monthLabel(month)}</h2><div>
      ${iconButton('prev-month', 'left', 'Mes anterior')}${iconButton('next-month', 'right', 'Mes siguiente')}</div>
    </div>
    <div class="calendar-grid">
      ${['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((name) => `<span class="weekday" aria-hidden="true">${name}</span>`).join('')}
      ${dates.map((date) => `<button type="button" data-action="pick-day" data-id="${date}" aria-pressed="${date === day}" ${date === currentDay ? 'aria-current="date"' : ''} aria-label="${longDate(date)}${marked.has(date) ? ', con citas' : ''}" class="calendar-day${date.slice(0, 7) !== month ? ' other-month' : ''}${marked.has(date) ? ' has-appointments' : ''}">${Number(date.slice(8))}</button>`).join('')}
    </div>
  </section>`
}

function nextCard(next) {
  if (!next) return `<section class="next-card"><span class="next-label">${icon('clock', 18)}Próxima cita</span><p>No hay próximas citas programadas.</p></section>`
  return `<button type="button" class="next-card" data-action="appointment" data-id="${escapeHtml(next.id)}">
    <span class="next-label">${icon('clock', 16)}Próxima cita</span>
    <strong>${escapeHtml(person(next.patientId).name)}</strong>
    <span>${longDate(next.date)} · ${next.time}</span>
    <span class="row-arrow">${icon('arrow', 23)}</span>
  </button>`
}

function empty(glyph, title, hint) {
  return `<div class="empty"><span>${icon(glyph, 23)}</span><strong>${title}</strong><p>${hint}</p></div>`
}

function directory() {
  return `<header class="cover directory-cover">${mural}<div class="cover-inner"><h1>Pacientes</h1></div></header>
    <section class="card directory-card" aria-label="Directorio de pacientes">
      <div class="directory-tools">
        <label class="search">${icon('search', 19)}<input type="search" id="patient-search" placeholder="Buscar por nombre, correo o teléfono" aria-label="Buscar pacientes" value="${escapeHtml(search)}"></label>
        <span id="patient-count" role="status"></span>
        ${button('new-patient', 'Nuevo paciente', 'plus')}
      </div>
      <div id="patient-list"></div>
    </section>`
}

function renderDirectory() {
  const list = document.querySelector('#patient-list')
  if (!list) return
  const query = M.fold(search)
  const matching = data.patients.filter((p) => M.fold([p.name, p.email, p.phone].join(' ')).includes(query))
    .sort((a, b) => a.name.localeCompare(b.name, 'es-MX'))
  document.querySelector('#patient-count').textContent = `${matching.length} ${matching.length === 1 ? 'paciente' : 'pacientes'}`
  list.innerHTML = matching.length
    ? matching.map((patient) => {
      const completed = data.appointments.filter((item) => item.patientId === patient.id && item.status === 'completed').sort(M.order).at(-1)
      return `<a class="patient-row" href="#pacientes/${encodeURIComponent(patient.id)}">
        ${avatar(patient)}<span class="appointment-person"><strong>${escapeHtml(patient.name)}</strong><small>${escapeHtml(patient.email || patient.phone || 'Sin datos de contacto')}</small></span>
        <span class="patient-last">${completed ? 'Última consulta · ' + shortDate(completed.date) : 'Sin consultas completadas'}</span>
        <span class="row-arrow">${icon('right', 17)}</span>
      </a>`
    }).join('')
    : empty('users', search.trim() ? 'Sin resultados' : 'Aún no hay pacientes', search.trim() ? 'Prueba con otro nombre o dato de contacto.' : 'Registra un paciente para empezar a agendar sus citas.')
}

function profile(patient) {
  const own = data.appointments.filter((item) => item.patientId === patient.id).sort(M.order)
  const upcoming = own.filter((item) => M.active(item) && item.date + endTime(item) > M.today() + M.clock())
  const history = own.filter((item) => !upcoming.includes(item)).reverse()
  return `<div class="record">
    <a class="back-link" href="#pacientes">${icon('back', 17)}Pacientes</a>
    <header class="profile-hero">
      <div class="profile-identity"><p>Expediente del paciente</p><h1>${escapeHtml(patient.name)}</h1></div>
      <div class="profile-actions">${button('edit-patient', 'Editar ficha', 'edit', 'secondary', patient.id)}${button('new-appointment', 'Nueva cita', 'plus', 'primary', patient.id)}</div>
    </header>
    <div class="profile-grid">
      <div class="profile-main">
        <section class="card record-card"><header class="card-heading"><div><h2>Historial de consultas</h2><p>De la más reciente a la más antigua</p></div><span class="subtle-icon">${icon('file')}</span></header>
          ${history.length ? `<div class="timeline">${history.map((item) => `
            <article class="timeline-entry"><span class="timeline-icon">${icon(item.status === 'completed' ? 'check' : 'calendar', 19)}</span>
              <div><p class="timeline-date">${cap(shortDate(item.date))} ${item.date.slice(0, 4)} · ${item.time}</p>
                <button type="button" class="text-button timeline-title" data-action="appointment" data-id="${escapeHtml(item.id)}">${escapeHtml(item.reason)}</button>
                ${item.note ? `<p class="record-note">${escapeHtml(item.note)}</p>` : ''}</div>${pill(item.status)}
            </article>`).join('')}</div>` : empty('file', 'Sin consultas en el historial', 'Las citas completadas, canceladas o pasadas aparecerán aquí.')}
        </section>
        <section class="card record-card"><header class="card-heading"><div><h2>Próximas citas</h2></div></header>
          ${upcoming.length ? upcoming.map((item) => `<button type="button" class="upcoming-row" data-action="appointment" data-id="${escapeHtml(item.id)}">
            ${icon('calendar', 19)}<span><strong>${escapeHtml(item.reason)}</strong><small>${longDate(item.date)} · ${item.time}</small></span>${pill(item.status)}
          </button>`).join('') : empty('calendar', 'Sin citas próximas', 'Las citas activas de este paciente aparecerán aquí.')}
        </section>
      </div>
      <section class="card record-card patient-details"><header class="card-heading"><div><h2>Ficha del paciente</h2></div></header>
        <div class="details-body">
          <div class="contact">${icon('phone', 19)}<div><small>Teléfono</small><strong>${escapeHtml(patient.phone || 'Sin registrar')}</strong></div></div>
          <div class="contact">${icon('mail', 19)}<div><small>Correo</small><strong>${escapeHtml(patient.email || 'Sin registrar')}</strong></div></div>
          <div class="background"><h3>Antecedentes</h3><p>${escapeHtml(patient.background || 'Sin antecedentes registrados.')}</p></div>
        </div>
      </section>
    </div></div>`
}

function refresh() {
  render()
  renderDirectory()
}

function openDialog(title, content) {
  if (!dialog.open) returnFocus = document.activeElement
  dialog.innerHTML = `<header class="dialog-heading"><h2 id="dialog-title">${title}</h2>${iconButton('close', 'close', 'Cerrar')}</header>${content}`
  if (!dialog.open) dialog.showModal()
  const focusTarget = dialog.querySelector('[autofocus]') || dialog.querySelector('#dialog-title')
  focusTarget.tabIndex = focusTarget.matches('h2') ? -1 : 0
  focusTarget.focus()
}

function input(label, name, value = '', attributes = '') {
  return `<label class="field"><span>${label}</span><input name="${name}" value="${escapeHtml(value)}" ${attributes}></label>`
}

function form(kind, id, content, label) {
  return `<form data-kind="${kind}" data-id="${escapeHtml(id || '')}">${content}
    <p class="form-error" role="alert" hidden></p>
    <div class="dialog-actions">${button('close', 'Cerrar', '', 'secondary')}<button type="submit" class="button primary">${label}</button></div>
  </form>`
}

function patientForm(patient, forAppointment = false) {
  openDialog(patient ? 'Editar ficha' : 'Nuevo paciente', form('patient', patient?.id, `
    ${forAppointment ? '<input type="hidden" name="forAppointment" value="yes">' : ''}
    ${input('Nombre completo', 'name', patient?.name, 'required maxlength="120" autocomplete="off" autofocus')}
    <div class="form-grid">${input('Teléfono', 'phone', patient?.phone, 'type="tel" maxlength="40"')}${input('Correo electrónico', 'email', patient?.email, 'type="email" maxlength="160"')}</div>
    <label class="field"><span>Antecedentes</span><textarea name="background" maxlength="4000" rows="4" placeholder="Alergias, antecedentes o información pertinente">${escapeHtml(patient?.background)}</textarea></label>
  `, 'Guardar paciente'))
}

function appointmentForm(existing, patientId) {
  if (!data.patients.length) {
    openDialog('Nueva cita', `<p class="dialog-hint">Registra un paciente para poder agendar su cita.</p>
      <div class="dialog-actions">${button('close', 'Cerrar', '', 'secondary')}${button('patient-for-appointment', 'Registrar paciente', 'plus')}</div>`)
    return
  }
  const patient = existing ? person(existing.patientId) : null
  const selected = patientId || ''
  const date = existing?.date || (route().page === 'agenda' ? day : M.today())
  openDialog(existing ? 'Editar cita' : 'Nueva cita', form('appointment', existing?.id, `
    ${existing ? `<input type="hidden" name="patientId" value="${escapeHtml(patient.id)}"><div class="field"><span>Paciente</span><p class="static-field">${escapeHtml(patient.name)}</p></div>`
      : `<label class="field"><span>Paciente</span><select name="patientId" required autofocus>${option('', 'Selecciona un paciente', selected)}
        ${[...data.patients].sort((a, b) => a.name.localeCompare(b.name, 'es-MX')).map((item) => option(item.id, item.name, selected)).join('')}</select></label>`}
    <div class="form-grid">${input('Fecha', 'date', date, 'type="date" min="1900-01-01" max="9999-12-31" required')}${input('Hora (Centro de México)', 'time', existing?.time || '09:00', 'type="time" required' + (existing ? ' autofocus' : ''))}</div>
    <div class="form-grid">
      <label class="field"><span>Duración</span><select name="duration">${M.durations.map((duration) => option(duration, duration + ' min', existing?.duration || 30)).join('')}</select></label>
      <label class="field"><span>Estado</span><select name="status">${['pending', 'confirmed'].map((key) => option(key, M.states[key], existing?.status || 'pending')).join('')}</select></label>
    </div>
    ${input('Motivo de la consulta', 'reason', existing?.reason, 'required maxlength="160" placeholder="Por ejemplo, consulta de seguimiento"')}
  `, existing ? 'Guardar cambios' : 'Agendar cita'))
}

function appointmentDetail(item) {
  if (!item) return
  const patient = person(item.patientId)
  const canEdit = M.active(item)
  openDialog('Detalle de la cita', `
    <div class="detail-person">${avatar(patient)}<div><strong>${escapeHtml(patient.name)}</strong><a href="#pacientes/${encodeURIComponent(patient.id)}" data-action="open-profile">Ver expediente ${icon('arrow', 15)}</a></div>${pill(item.status)}</div>
    <div class="detail-line">${icon('calendar', 19)}<span>${longDate(item.date)} de ${item.date.slice(0, 4)}</span></div>
    <div class="detail-line">${icon('clock', 19)}<span>${item.time}–${endTime(item)} · ${item.duration} min</span></div>
    <div class="detail-text"><h3>Motivo de la consulta</h3><p>${escapeHtml(item.reason)}</p></div>
    ${item.note ? `<div class="detail-text"><h3>Nota de la consulta</h3><p>${escapeHtml(item.note)}</p></div>` : ''}
    ${canEdit ? `<div class="dialog-actions detail-actions">
      ${button('cancel-appointment', 'Cancelar cita', '', 'danger', item.id)}
      ${button('edit-appointment', 'Editar', 'edit', 'secondary', item.id)}
      ${item.status === 'pending' ? button('confirm-appointment', 'Confirmar', '', 'secondary', item.id) : ''}
      ${M.started(item) ? button('complete-appointment', 'Completar', '', 'primary', item.id) : ''}
    </div><p class="form-error" role="alert" hidden></p>` : ''}`)
}

function changeStatus(item, status) {
  const cancel = status === 'cancelled'
  const heading = cancel ? 'Cancelar cita' : 'Completar cita'
  const content = cancel
    ? `<p class="dialog-hint">La cita de <strong>${escapeHtml(person(item.patientId).name)}</strong> seguirá visible en su historial como cancelada y el horario se liberará.</p>`
    : '<label class="field"><span>Nota de la consulta (opcional)</span><textarea name="note" maxlength="4000" rows="5" placeholder="Resumen de la consulta" autofocus></textarea></label>'
  openDialog(heading, form('status', item.id, `<input type="hidden" name="status" value="${status}">${content}`, heading))
}

function chooseDay(value) {
  calendarOpen = false
  day = value
  month = value.slice(0, 7)
  filter = 'all'
  refresh()
}

function shiftMonth(offset) {
  const date = M.calendarDate(month + '-01')
  date.setUTCMonth(date.getUTCMonth() + offset)
  month = M.dateKey(date).slice(0, 7)
  refresh()
}

async function api(path, payload) {
  const response = await fetch('/api/' + path, payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
  let result
  try { result = await response.json() }
  catch { throw new Error('El servidor no devolvió una respuesta válida.') }
  if (!response.ok) {
    const error = new Error(result.error)
    error.status = response.status
    throw error
  }
  return result
}

function loadDemo() {
  const stored = localStorage.getItem(demoKey)
  return stored ? JSON.parse(stored) : M.demo()
}

async function save(command) {
  if (mode === 'private') {
    const result = await api('command', command)
    data = result.state
    return result.id
  }
  const commit = () => {
    const current = loadDemo()
    const result = M.apply(current, command, { id: crypto.randomUUID() })
    localStorage.setItem(demoKey, JSON.stringify(result.state))
    data = result.state
    return result.id
  }
  return navigator.locks ? navigator.locks.request(demoKey, commit) : commit()
}

function showError(formElement, error) {
  if (error.status === 401 && mode === 'private') {
    if (dialog.open) dialog.close()
    data = M.emptyState()
    auth('login', 'Tu sesión terminó. Ingresa de nuevo.')
    return
  }
  const errorText = formElement.querySelector('.form-error')
  errorText.textContent = error.message || 'Ocurrió un error. Intenta de nuevo.'
  errorText.hidden = false
}

function auth(step, message = '') {
  document.title = 'Acceso · Dr. Luciano Torres'
  const setup = step === 'setup'
  shell.innerHTML = `<main id="main" class="auth-page">${mural}<section class="card auth-card">
    <div class="brand">${brand()}</div><h1>${setup ? 'Configura tu acceso' : 'Ingresa al consultorio'}</h1>
    <p>${setup ? 'Crea una contraseña personal para abrir tu agenda en este equipo.' : 'Ingresa tu contraseña para abrir la agenda.'}</p>
    <form data-kind="${step}">
      ${input('Contraseña', 'password', '', `type="password" required maxlength="128" ${setup ? 'minlength="12" autocomplete="new-password"' : 'autocomplete="current-password"'}`)}
      ${setup ? input('Repite la contraseña', 'confirmation', '', 'type="password" required minlength="12" maxlength="128" autocomplete="new-password"') : ''}
      <p class="form-error" role="alert" ${message ? '' : 'hidden'}>${escapeHtml(message)}</p>
      <button type="submit" class="button primary">${setup ? 'Crear acceso' : 'Ingresar'}${icon('arrow', 18)}</button>
    </form></section></main>`
}

async function boot() {
  try {
    if (location.protocol !== 'file:') {
      const session = await api('session')
      mode = session.mode
      if (mode === 'private') {
        if (!session.authenticated) {
          auth(session.setup ? 'setup' : 'login')
          return
        }
        data = await api('data')
      }
    }
    if (mode === 'demo') data = loadDemo()
    refresh()
  } catch (error) {
    shell.innerHTML = `<main id="main" class="auth-page"><section class="card auth-card"><div class="brand">${brand()}</div><h1>No se pudo abrir la agenda</h1><p>${escapeHtml(error.message)}</p>${button('retry', 'Reintentar', 'arrow')}</section></main>`
  }
}

document.addEventListener('submit', async (event) => {
  const element = event.target
  const kind = element.dataset.kind
  if (!kind) return
  event.preventDefault()
  const submit = element.querySelector('[type="submit"]')
  if (submit.disabled) return
  const insideDialog = dialog.contains(element)
  const values = Object.fromEntries(new FormData(element))
  submit.disabled = true
  if (insideDialog) dialogSaving = true
  try {
    if (kind === 'setup' || kind === 'login') {
      if (kind === 'setup' && values.password !== values.confirmation) throw new Error('Las contraseñas no coinciden.')
      await api(kind, { password: values.password })
      data = await api('data')
      refresh()
      return
    }
    const id = await save({ ...values, kind, id: element.dataset.id })
    dialog.close()
    if (kind === 'appointment' && route().page === 'agenda') chooseDay(values.date)
    else refresh()
    if (kind === 'patient') {
      if (values.forAppointment) appointmentForm(null, id)
      else if (!element.dataset.id) go('#pacientes/' + encodeURIComponent(id))
      showToast('Ficha guardada')
    }
    if (kind === 'appointment') showToast(element.dataset.id ? 'Cita actualizada' : 'Cita agendada')
    if (kind === 'status') showToast(values.status === 'cancelled' ? 'Cita cancelada' : 'Consulta registrada')
  } catch (error) {
    showError(element, error)
  } finally {
    submit.disabled = false
    dialogSaving = false
  }
})

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]')
  if (!target || (dialogSaving && dialog.contains(target))) return
  const { action, id } = target.dataset
  const item = id ? data.appointments.find((entry) => entry.id === id) : null
  switch (action) {
    case 'new-appointment': appointmentForm(null, id); break
    case 'appointment': appointmentDetail(item); break
    case 'edit-appointment': if (item) appointmentForm(item); break
    case 'cancel-appointment': if (item) changeStatus(item, 'cancelled'); break
    case 'complete-appointment': if (item) changeStatus(item, 'completed'); break
    case 'new-patient': patientForm(); break
    case 'edit-patient': patientForm(person(id)); break
    case 'patient-for-appointment': patientForm(null, true); break
    case 'open-profile':
    case 'close': dialog.close(); break
    case 'today': chooseDay(M.today()); break
    case 'filter':
      filter = id
      refresh()
      shell.querySelector('.filters [aria-pressed="true"]').focus()
      break
    case 'toggle-calendar':
      calendarOpen = !calendarOpen
      target.setAttribute('aria-expanded', String(calendarOpen))
      break
    case 'pick-day':
      chooseDay(id)
      if (shell.querySelector('#compact-filter').offsetWidth) {
        shell.querySelector('[data-action="toggle-calendar"]').focus()
        return
      }
      break
    case 'prev-day': chooseDay(M.addDays(day, -1)); break
    case 'next-day': chooseDay(M.addDays(day, 1)); break
    case 'prev-month': shiftMonth(-1); break
    case 'next-month': shiftMonth(1); break
    case 'retry': boot(); break
    case 'confirm-appointment':
      if (!item) break
      dialogSaving = true
      target.disabled = true
      try {
        await save({ kind: 'status', id, status: 'confirmed' })
        dialog.close()
        refresh()
        showToast('Cita confirmada')
      } catch (error) { showError(dialog, error) }
      finally { dialogSaving = false; target.disabled = false }
      break
    case 'logout':
      target.disabled = true
      try {
        await api('logout', {})
        data = M.emptyState()
        search = ''
        auth('login')
      } catch { showToast('No se pudo cerrar la sesión. Vuelve a intentarlo.') }
      finally { target.disabled = false }
      break
  }
  if (['today', 'prev-day', 'next-day', 'prev-month', 'next-month', 'pick-day'].includes(action)) {
    shell.querySelector(`[data-action="${action}"]${id ? `[data-id="${id}"]` : ''}`)?.focus()
  }
})

document.addEventListener('change', (event) => {
  if (event.target.id !== 'compact-filter') return
  filter = event.target.value
  refresh()
  shell.querySelector('#compact-filter').focus()
})
document.addEventListener('input', (event) => {
  if (event.target.id !== 'patient-search') return
  search = event.target.value
  renderDirectory()
})
dialog.addEventListener('cancel', (event) => { if (dialogSaving) event.preventDefault() })
dialog.addEventListener('close', () => {
  if (dialog.open) return
  if (returnFocus?.isConnected) returnFocus.focus()
  else document.querySelector('#main')?.focus()
})
window.addEventListener('hashchange', () => {
  if (!shell.querySelector('.workspace')) return
  refresh()
  window.scrollTo(0, 0)
  document.querySelector('#main')?.focus()
})
window.addEventListener('storage', (event) => {
  if (mode === 'demo' && event.key === demoKey && shell.querySelector('.workspace') && !dialog.open) {
    data = loadDemo()
    refresh()
  }
})
boot()
