const M = globalThis.Clinic
const shell = document.querySelector('#shell')
const dialog = document.querySelector('#dialog')
const toast = document.querySelector('#toast')
const demoKey = 'luciano-torres-demo-v1'
const icons = {
  doctor: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M12 16v5m-2.5-2.5h5"/>',
  location: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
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
let siteFilter = ''
let agendaView = 'list'
let search = ''
let patientFilter = 'active'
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
const monthLabel = (iso) => cap(dateLabel(iso + '-01', { month: 'long', year: 'numeric' }))
const reservedUntil = (appointment) => M.timeAt(M.minutes(appointment.time) + M.reservedMinutes(appointment))
const durationNotice = 'Las citas con duración sin definir solo reservan los primeros 15 minutos. Revisa la disponibilidad antes de agendar otra cita.'
const dated = (date) => dateLabel(date, { day: 'numeric', month: 'short', year: 'numeric' })
const locationName = (item) => escapeHtml(M.sites[item.site] || data.customSites?.[item.site] || 'Sede sin registrar')
const shortSites = {
  purisima: 'Salud · Purísima del Rincón',
  consultorio: 'Consultorio · San Francisco',
  medimac: 'Medimac Guanajuato',
  aranda: 'Aranda · Puerto Interior',
}
function locationLine(item) {
  const full = locationName(item)
  return `<span class="location" title="${full}">${icon('location', 14)}<span class="full-site">${full}</span><span class="short-site">${shortSites[item.site] || full}</span></span>`
}
const matchesSite = (item) => !siteFilter || (item.site || 'unknown') === siteFilter
const demographics = (patient) => [M.age(patient.birth), patient.sex].filter(Boolean).join(' · ')
const pill = (status) => `<span class="pill ${status}"><i></i>${M.states[status]}</span>`
const avatar = (patient) => `<span class="avatar" aria-hidden="true">${escapeHtml(initial(patient.name))}</span>`
const option = (value, label, selected) => `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHtml(label)}</option>`
const iconButton = (action, glyph, label) => `<button type="button" class="icon-button" data-action="${action}" aria-label="${label}" title="${label}">${icon(glyph, 17)}</button>`
const button = (action, label, glyph, style = 'primary', id = '') => `<button type="button" class="button ${style}" data-action="${action}" ${id ? `data-id="${escapeHtml(id)}"` : ''}>${glyph ? icon(glyph, 19) : ''}${label}</button>`
const doctor = 'Dr. Luciano Torres Sánchez'
const brand = () => `<img class="brand-logo" src="assets/logo.png" alt="" width="54" height="54"><span><strong>${doctor}</strong><small>Traumatología y ortopedia <span>Cirugía de mano</span></small></span>`
const mural = '<img class="mural" src="assets/manos.webp" width="1600" height="1200" alt="" fetchpriority="high">'

function route() {
  if (location.hash === '#perfil') return { page: 'doctor' }
  const [, id] = location.hash.slice(1).split('/')
  if (location.hash.startsWith('#pacientes')) return { page: 'patients', patient: id ? person(id) : null }
  return { page: 'agenda' }
}

function go(hash) {
  if (location.hash !== hash) location.hash = hash
  else refresh()
}

function showToast(message) {
  toast.textContent = message
  toast.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3700)
}

function render() {
  const { page, patient } = route()
  const running = data.appointments.find((item) => item.startedAt && !item.endedAt)
  const current = { agenda: 'Agenda', patients: 'Pacientes', doctor: 'Perfil profesional' }[page]
  document.title = `${patient ? patient.name : current} · ${doctor}`
  shell.innerHTML = `
    <header class="masthead">
      <a href="#agenda" class="brand" aria-label="${doctor}. Ir a la agenda">${brand()}</a>
      <nav aria-label="Navegación principal">
        <a href="#agenda" ${page === 'agenda' ? 'aria-current="page"' : ''}>${icon('calendar')}<span>Agenda</span></a>
        <a href="#pacientes" ${page === 'patients' ? 'aria-current="page"' : ''}>${icon('users')}<span>Pacientes</span></a>
        <a href="#perfil" ${page === 'doctor' ? 'aria-current="page"' : ''}>${icon('doctor')}<span>Perfil</span></a>
      </nav>
      <div class="account">
        <span class="mode-tag">${mode === 'demo' ? '<i></i>Demostración' : icon('lock', 14) + 'Sesión privada'}</span>
        ${mode === 'private' ? iconButton('logout', 'logout', 'Cerrar sesión') : ''}
      </div>
    </header>
    ${running ? `<button type="button" class="running-surgery" data-action="appointment" data-id="${escapeHtml(running.id)}">
      ${icon('clock', 18)} Cirugía en curso ${elapsedTimer(running)} · Ver cita ${icon('arrow', 16)}
    </button>` : ''}
    <div class="workspace">
      <main id="main" tabindex="-1">${page === 'agenda' ? agenda() : page === 'doctor' ? doctorProfile() : patient ? profile(patient) : directory()}</main>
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

function siteOptions(selected, placeholder, includeUnknown = false) {
  const sites = { ...M.sites, ...data.customSites }
  if (includeUnknown) sites.unknown = 'Sede sin registrar'
  sites.custom = 'Personalizar sede…'
  return option('', placeholder, selected) + Object.entries(sites).map(([key, name]) => option(key, name, selected)).join('')
}

function editButton(item) {
  if (item.startedAt && !item.endedAt) return ''
  const label = 'Editar cita de ' + escapeHtml(person(item.patientId).name) + ' · ' + item.time
  return `<button type="button" class="icon-button edit-visit" data-action="edit-appointment" data-id="${escapeHtml(item.id)}" aria-label="${label}" title="${label}">${icon('edit', 17)}</button>`
}

function agendaTools() {
  return `<div class="agenda-tools">
    <div class="view-switch" role="group" aria-label="Vista de agenda">
      <button type="button" data-action="view" data-id="list" aria-pressed="${agendaView === 'list'}">${icon('list', 17)}Lista</button>
      <button type="button" data-action="view" data-id="hours" aria-pressed="${agendaView === 'hours'}">${icon('clock', 17)}Por hora</button>
    </div>
    <label class="site-filter">${icon('location', 16)}
      <select id="site-filter" aria-label="Filtrar por sede" title="${siteFilter ? locationName({site:siteFilter}) : 'Filtrar por sede'}">
        ${siteOptions(siteFilter, 'Todas las sedes', data.appointments.some((item) => !item.site) || siteFilter === 'unknown')}
      </select>
    </label>
  </div>`
}

function agenda() {
  const daily = data.appointments.filter((item) => item.date === day).sort(M.order)
  const appointments = daily.filter(matchesSite)
  const displayed = filter === 'all' ? appointments : appointments.filter((item) => item.status === filter)
  const now = M.today() + M.clock()
  const next = data.appointments.filter((item) => matchesSite(item) && M.active(item) && item.date + reservedUntil(item) > now).sort(M.order)[0]
  return `
    <header class="cover">
      ${mural}
      <div class="cover-inner">
        <h1 id="agenda-title" aria-label="${longDate(day)} de ${day.slice(0, 4)}">
          <span class="month-line">${monthLabel(day.slice(0, 7))}</span>
          ${cap(dateLabel(day, { weekday: 'long' }))} ${Number(day.slice(8))}
        </h1>
        <div class="date-bar">
          <div class="date-actions">
            ${iconButton('prev-day', 'back', 'Día anterior')}
            ${button('today', 'Hoy', '', 'secondary')}
            ${iconButton('next-day', 'arrow', 'Día siguiente')}
          </div>
          <div class="local-clock" title="Hora actual en Guanajuato">
            ${icon('clock', 18)}<span>Hora actual<time id="current-time"></time></span>
          </div>
        </div>
      </div>
    </header>
    <div class="agenda-grid">
      <section class="agenda-card" aria-labelledby="day-title">
        <header class="card-heading">
          <h2 id="day-title">Citas del día</h2>
          ${button('new-appointment', 'Nueva cita', 'plus')}
        </header>
        ${agendaTools()}
        ${statusFilters(appointments)}
        ${agendaView === 'hours' ? hourlyView(daily, displayed) : appointmentList(displayed)}
      </section>
      <aside class="agenda-aside">${calendar()}${nextCard(next)}</aside>
    </div>`
}

function appointmentList(items) {
  if (items.length) return `<div class="appointment-list">${items.map(appointmentRow).join('')}</div>`
  if (filter !== 'all' || siteFilter) return empty('calendar', 'Sin citas para estos filtros', 'Prueba con otra sede, fecha o estado.')
  return empty('calendar', 'No hay citas para este día', 'Selecciona otra fecha o agenda una cita.')
}

function hourlyView(daily, displayed) {
  const booked = daily.filter((item) => item.status !== 'cancelled')
  const cancelled = displayed.filter((item) => item.status === 'cancelled')
  if (filter === 'cancelled') return appointmentList(cancelled)
  const first = Math.min(480, ...booked.map((item) => Math.floor(M.minutes(item.time) / 60) * 60))
  const last = Math.max(1140, ...booked.map((item) => Math.ceil(M.minutes(reservedUntil(item)) / 60) * 60))
  const hours = []
  for (let minute = first; minute < last; minute += 60) {
    hours.push(`<div class="hour-line"><time>${M.timeAt(minute)}</time></div>`)
  }
  // Filtered visits still occupy the doctor's time across all locations.
  const blocks = []
  let cursor = first
  function addGap(until) {
    for (let start = cursor; start + 15 <= until;) {
      const gap = until - start
      const time = M.timeAt(start)
      const toHalfHour = 30 - start % 30
      const length = Math.min(gap, toHalfHour < 15 ? toHalfHour + 30 : toHalfHour)
      blocks.push(`<button type="button" class="hour-block free-time" data-action="slot" data-id="${time}"
        data-offset="${start - first}" data-length="${length}" aria-label="Agendar a las ${time}, libre hasta las ${M.timeAt(until)}">
        ${icon('plus', 15)}<span>${time} · Agendar cita</span></button>`)
      start += length
    }
  }
  for (const item of booked) {
    const start = M.minutes(item.time)
    addGap(start)
    const position = `data-offset="${start - first}" data-length="${M.reservedMinutes(item)}"`
    const range = item.time + (item.startedAt ? (item.endedAt ? ' · ' + elapsed(item.actualDurationMs) : ' · En curso') : item.duration === null ? ' · Sin fin definido' : ' – ' + reservedUntil(item))
    if (displayed.includes(item)) {
      const name = escapeHtml(person(item.patientId).name)
      const label = `${range} · ${name} · ${locationName(item)} · ${M.states[item.status]}`
      blocks.push(`<div class="hour-block scheduled ${item.status}" ${position}>
        <button class="event-details" type="button" data-action="appointment"
        data-id="${escapeHtml(item.id)}" title="${label}" aria-label="${label}">
        <span class="event-title"><time>${range}</time><strong>${name}</strong>${pill(item.status)}</span>
        ${locationLine(item)}
        ${item.duration >= 45 ? `<span class="event-reason">${escapeHtml(item.reason)}</span>` : ''}
        </button>${editButton(item)}</div>`)
    } else {
      blocks.push(`<div class="hour-block busy" ${position}>${range} · Ocupado</div>`)
    }
    cursor = start + M.reservedMinutes(item)
  }
  addGap(last)
  return `<div class="hourly">
    ${booked.some((item) => item.duration === null && M.active(item)) ? `<p class="no-matches">${durationNotice}</p>` : ''}
    ${!displayed.length && (filter !== 'all' || siteFilter) ? '<p class="no-matches">No hay citas que coincidan con los filtros.</p>' : ''}
    <div class="hour-grid" aria-label="Horario del día">${hours.join('')}${blocks.join('')}
      <time class="now-line" data-first="${first}" data-last="${last}" hidden></time>
    </div>
    ${cancelled.length ? `<h3>Canceladas</h3>${appointmentList(cancelled)}` : ''}
  </div>`
}

function appointmentRow(item) {
  const patient = person(item.patientId)
  const dossier = 'Ver expediente de ' + escapeHtml(patient.name)
  return `<div class="appointment-row">
    <button type="button" class="visit" data-action="appointment" data-id="${escapeHtml(item.id)}">
      <span class="appointment-time"><strong>${item.time}</strong><small>${item.startedAt ? (item.endedAt ? elapsed(item.actualDurationMs) : 'En curso') : item.duration === null ? 'Sin definir' : reservedUntil(item)}</small></span>
      <span class="appointment-person"><strong>${escapeHtml(patient.name)}</strong><small>${escapeHtml(item.reason)}</small>${locationLine(item)}</span>
      ${pill(item.status)}
    </button>
    <div class="visit-actions">${editButton(item)}
      <a class="dossier" href="#pacientes/${encodeURIComponent(patient.id)}" aria-label="${dossier}" title="${dossier}">${icon('file', 19)}</a>
    </div>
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
  const marked = new Set(data.appointments.filter((item) => matchesSite(item) && item.status !== 'cancelled').map((item) => item.date))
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
    ${locationLine(next)}
    <span class="row-arrow">${icon('arrow', 23)}</span>
  </button>`
}

function empty(glyph, title, hint) {
  return `<div class="empty"><span>${icon(glyph, 23)}</span><strong>${title}</strong><p>${hint}</p></div>`
}

function doctorProfile() {
  return `<header class="cover doctor-cover">${mural}<div class="cover-inner">
    <p class="month-line">Traumatología y ortopedia</p>
    <h1>${doctor}</h1><p>Cirugía de mano y microcirugía</p>
  </div></header>
  <div class="record doctor-bio">
    <section><h2>Formación médica</h2>
      <dl>
        <dt>Alta especialidad en cirugía de mano y microcirugía</dt>
        <dd>Hospital Regional de Alta Especialidad del Bajío · UNAM</dd>
        <dt>Especialidad en traumatología y ortopedia</dt>
        <dd>Hospital General Dr. Manuel Gea González · UNAM<br>Jefe de residentes de ortopedia</dd>
        <dt>Médico cirujano</dt>
        <dd>Universidad Nacional Autónoma de México</dd>
      </dl>
      <p class="certification">Certificación del Consejo Mexicano de Ortopedia y Traumatología, A.C.<br>Junio de 2022 a junio de 2027</p>
    </section>
    <section><h2>Cirugía extramuros y docencia</h2>
      <dl>
        <dt>Mazatlán, Sinaloa · 2026</dt>
        <dd>Cirujano invitado en la jornada de cirugía de lesiones de nervio periférico.</dd>
        <dt>Jaltenango de la Paz, Chiapas · 2022 y 2023</dt>
        <dd>Participó como fundador, coordinador y cirujano en las campañas de cirugía de mano en el Hospital Básico Comunitario Ángel Albino Corzo.</dd>
        <dt>Purísima del Rincón, Guanajuato</dt>
        <dd>Profesor de médicos internos de pregrado de la Universidad Quetzalcóatl en Irapuato en el Hospital General de Purísima del Rincón.</dd>
      </dl>
    </section>
  </div>`
}

function directory() {
  return `<header class="cover directory-cover">${mural}<div class="cover-inner"><h1>Pacientes</h1></div></header>
    <section class="card directory-card" aria-label="Directorio de pacientes">
      <div class="directory-tools">
        <label class="search">${icon('search', 19)}<input type="search" id="patient-search" placeholder="Buscar por nombre, correo o teléfono" aria-label="Buscar pacientes" value="${escapeHtml(search)}"></label>
        <span id="patient-count" role="status"></span>
        ${button('new-patient', 'Nuevo paciente', 'plus')}
      </div>
      <div class="view-switch patient-filter" role="group" aria-label="Estado del paciente">
        ${Object.entries({ active: 'Activos', inactive: 'Inactivos', all: 'Todos' }).map(([key, label]) =>
          `<button type="button" data-action="patient-filter" data-id="${key}" aria-pressed="${key === patientFilter}">${label}</button>`).join('')}
      </div>
      <div id="patient-list"></div>
    </section>`
}

function renderDirectory() {
  const list = document.querySelector('#patient-list')
  if (!list) return
  const query = M.fold(search)
  const matching = data.patients
    .filter((p) => patientFilter === 'all' || (p.active === false ? 'inactive' : 'active') === patientFilter)
    .filter((p) => M.fold([p.name, p.email, p.phone].join(' ')).includes(query))
    .sort((a, b) => a.name.localeCompare(b.name, 'es-MX'))
  document.querySelector('#patient-count').textContent = `${matching.length} ${matching.length === 1 ? 'paciente' : 'pacientes'}`
  list.innerHTML = matching.length
    ? matching.map((patient) => {
      const completed = data.appointments.filter((item) => item.patientId === patient.id && item.status === 'completed').sort(M.order).at(-1)
      return `<a class="patient-row" href="#pacientes/${encodeURIComponent(patient.id)}">
        ${avatar(patient)}<span class="appointment-person"><strong>${escapeHtml(patient.name)}</strong><small>${patient.active === false ? 'Inactivo · ' : ''}${escapeHtml([demographics(patient), patient.phone || patient.email].filter(Boolean).join(' · ') || 'Ficha por completar')}</small></span>
        <span class="patient-last">${completed ? 'Última consulta · ' + dated(completed.date) : 'Sin consultas completadas'}</span>
        <span class="row-arrow">${icon('right', 17)}</span>
      </a>`
    }).join('')
    : data.patients.length ? empty('users', 'Sin pacientes en esta vista', 'Prueba con otra búsqueda o selecciona Todos.')
      : empty('users', 'Aún no hay pacientes', 'Registra un paciente para empezar a agendar sus citas.')
}

function fact(label, value) {
  return `<div><dt>${label}</dt><dd>${escapeHtml(value || 'Sin registrar')}</dd></div>`
}

function clinicalSummary(patient, completed) {
  const last = completed.at(-1)
  return `<dl class="patient-facts">
    ${fact('Edad', M.age(patient.birth))}
    ${fact('Sexo', patient.sex)}
    ${fact('Mano dominante', patient.hand)}
    ${fact('Consultas realizadas', String(completed.length))}
    ${fact('Última consulta', last ? dated(last.date) : 'Sin consultas')}
  </dl>
  <section class="clinical-summary">
    <header class="card-heading"><h2>Resumen clínico</h2></header>
    <dl class="clinical-fields">
      ${fact('Estado de salud' + (patient.healthDate ? ' · ' + dated(patient.healthDate) : ''), patient.health)}
      ${fact('Alergias', patient.allergies)}
      ${fact('Medicamentos actuales', patient.medication)}
      ${fact('Antecedentes y cirugías', patient.background)}
    </dl>
  </section>`
}

function elapsed(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0')).join(':')
}

function elapsedTimer(item) {
  const start = Date.parse(item.startedAt)
  return `<strong data-start-ms="${start}">${elapsed(Date.now() - start)}</strong>`
}

setInterval(() => {
  document.querySelectorAll('[data-start-ms]').forEach((timer) => {
    timer.textContent = elapsed(Date.now() - Number(timer.dataset.startMs))
  })
}, 1000)

function surgeryRecord(item) {
  if (!item.startedAt) return ''
  const stamp = (iso) => dated(M.today(new Date(iso))) + ' · ' + M.clock(new Date(iso)) + ':' + iso.slice(17, 19)
  return `<div class="surgery-record">
    <strong>${item.endedAt ? 'Duración real · ' + elapsed(item.actualDurationMs) : 'Cirugía en curso · ' + elapsedTimer(item)}</strong>
    <span>Inicio · ${stamp(item.startedAt)}</span>
    ${item.endedAt ? `<span>Fin · ${stamp(item.endedAt)}</span>` : ''}
  </div>`
}

function consultationNotes(item) {
  return [['Diagnóstico', item.diagnosis], ['Nota de la consulta', item.note], ['Plan y seguimiento', item.plan]]
    .filter(([, value]) => value)
    .map(([name, value]) => `<p class="record-note"><strong>${name}</strong> ${escapeHtml(value)}</p>`).join('')
}

function profile(patient) {
  const own = data.appointments.filter((item) => item.patientId === patient.id).sort(M.order)
  const upcoming = own.filter((item) => M.active(item) && item.date + (item.duration === null ? '24:00' : reservedUntil(item)) > M.today() + M.clock())
  const history = own.filter((item) => !upcoming.includes(item)).reverse()
  return `<div class="record">
    <a class="back-link" href="#pacientes">${icon('back', 17)}Pacientes</a>
    <header class="profile-hero">
      <div class="profile-identity"><p>Expediente · Paciente ${patient.active === false ? 'inactivo' : 'activo'}</p><h1>${escapeHtml(patient.name)}</h1></div>
      <div class="profile-actions">${button('edit-patient', 'Editar ficha', 'edit', 'secondary', patient.id)}${button('new-appointment', 'Nueva cita', 'plus', 'primary', patient.id)}</div>
    </header>
    ${clinicalSummary(patient, own.filter((item) => item.status === 'completed'))}
    <div class="profile-grid">
      <div class="profile-main">
        <section class="card record-card"><header class="card-heading"><div><h2>Historial de consultas</h2><p>De la más reciente a la más antigua</p></div><span class="subtle-icon">${icon('file')}</span></header>
          ${history.length ? `<div class="timeline">${history.map((item) => `
            <article class="timeline-entry"><span class="timeline-icon">${icon(item.status === 'completed' ? 'check' : 'calendar', 19)}</span>
              <div><p class="timeline-date">${dated(item.date)} · ${item.time}</p>
                <button type="button" class="text-button timeline-title" data-action="appointment" data-id="${escapeHtml(item.id)}">${escapeHtml(item.reason)}</button>
                ${locationLine(item)}${surgeryRecord(item)}${consultationNotes(item)}</div><div class="visit-actions">${pill(item.status)}${editButton(item)}</div>
            </article>`).join('')}</div>` : empty('file', 'Sin consultas en el historial', 'Las citas completadas, canceladas o pasadas aparecerán aquí.')}
        </section>
        <section class="card record-card"><header class="card-heading"><div><h2>Próximas citas</h2></div></header>
          ${upcoming.length ? upcoming.map((item) => `<div class="upcoming"><button type="button" class="upcoming-row" data-action="appointment" data-id="${escapeHtml(item.id)}">
            ${icon('calendar', 19)}<span><strong>${escapeHtml(item.reason)}</strong><small>${longDate(item.date)} de ${item.date.slice(0, 4)} · ${item.time}</small>${locationLine(item)}</span>${pill(item.status)}
          </button>${editButton(item)}</div>`).join('') : empty('calendar', 'Sin citas próximas', 'Las citas activas de este paciente aparecerán aquí.')}
        </section>
      </div>
      <section class="card record-card patient-details"><header class="card-heading"><div><h2>Ficha del paciente</h2></div></header>
        <div class="details-body">
          ${button('activity', patient.active === false ? 'Reactivar paciente' : 'Marcar como inactivo', '', 'secondary', patient.id)}
          <div class="contact">${icon('phone', 19)}<div><small>Teléfono</small><strong>${escapeHtml(patient.phone || 'Sin registrar')}</strong></div></div>
          <div class="contact">${icon('mail', 19)}<div><small>Correo</small><strong>${escapeHtml(patient.email || 'Sin registrar')}</strong></div></div>
          <dl class="personal-facts">${fact('Fecha de nacimiento', patient.birth ? dated(patient.birth) : '')}${fact('Ocupación', patient.occupation)}
            ${patient.city || patient.region ? fact('Ciudad y estado', [patient.city, patient.region].filter(Boolean).join(', ')) : ''}
            ${patient.worker || patient.employee ? fact('Trabajador · Red Médica UG', patient.worker) + fact('Número de empleado', patient.employee) : ''}
          </dl>
        </div>
      </section>
    </div></div>`
}

function updateClockLine() {
  const clock = document.querySelector('#current-time')
  if (!clock) return
  const time = M.clock()
  clock.textContent = time
  const today = document.querySelector('[data-action="today"]')
  if (today) {
    if (day === M.today()) today.setAttribute('aria-current', 'date')
    else today.removeAttribute('aria-current')
  }
  const line = document.querySelector('.now-line')
  if (!line) return
  const minute = M.minutes(time)
  const first = Number(line.dataset.first)
  line.hidden = day !== M.today() || minute < first || minute >= Number(line.dataset.last)
  line.textContent = time
  line.style.top = 'calc(var(--minute) * ' + (minute - first) + ')'
}
let clockTimer
function syncClock() {
  clearTimeout(clockTimer)
  updateClockLine()
  clockTimer = setTimeout(syncClock, 60000 - Date.now() % 60000)
}
document.addEventListener('visibilitychange', syncClock)
window.addEventListener('pageshow', syncClock)
syncClock()

function refresh() {
  render()
  updateClockLine()
  renderDirectory()
  document.querySelectorAll('.hour-block').forEach((block) => {
    block.style.top = 'calc(var(--minute) * ' + block.dataset.offset + ')'
    block.style.height = 'calc(var(--minute) * ' + block.dataset.length + ' - 3px)'
  })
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

function dropdown(label, name, choices, value) {
  return `<label class="field"><span>${label}</span><select name="${name}">${option('', 'Sin registrar', value)}
    ${choices.map((choice) => option(choice, choice, value)).join('')}</select></label>`
}

function notesField(label, name, value, limit, placeholder = '') {
  return `<label class="field"><span>${label}</span><textarea name="${name}" maxlength="${limit}" rows="2" placeholder="${placeholder}">${escapeHtml(value)}</textarea></label>`
}

function patientForm(patient, forAppointment = false, time = '') {
  openDialog(patient ? 'Editar ficha' : 'Nuevo paciente', form('patient', patient?.id, `
    ${forAppointment ? `<input type="hidden" name="forAppointment" value="${time || '09:00'}">` : ''}
    ${input('Nombre completo', 'name', patient?.name, 'required maxlength="120" autocomplete="off" autofocus')}
    <div class="form-grid">
      ${input('Fecha de nacimiento', 'birth', patient?.birth, `type="date" min="1900-01-01" max="${M.today()}"`)}
      ${dropdown('Sexo', 'sex', M.sexes, patient?.sex)}
      ${dropdown('Mano dominante', 'hand', M.hands, patient?.hand)}
      ${input('Ocupación', 'occupation', patient?.occupation, 'maxlength="120"')}
    </div>
    <div class="form-grid">${input('Teléfono', 'phone', patient?.phone, 'type="tel" maxlength="40"')}${input('Correo electrónico', 'email', patient?.email, 'type="email" maxlength="160"')}</div>
    <details class="ug-patient"><summary>Datos de Red Médica UG</summary>
      <div class="form-grid">
        ${input('Nombre del trabajador', 'worker', patient?.worker, 'maxlength="80"')}
        ${input('Número de empleado', 'employee', patient?.employee, 'maxlength="25"')}
        ${input('Ciudad', 'city', patient?.city, 'maxlength="40"')}
        ${input('Estado', 'region', patient?.region, 'maxlength="25"')}
      </div>
    </details>
    <h3 class="form-section">Resumen clínico</h3>
    ${notesField('Estado de salud', 'health', patient?.health, 1500, 'Situación actual, síntomas y evolución')}
    <div class="form-grid">
      ${notesField('Alergias', 'allergies', patient?.allergies, 1000)}
      ${notesField('Medicamentos actuales', 'medication', patient?.medication, 1500)}
    </div>
    ${notesField('Antecedentes y cirugías', 'background', patient?.background, 4000, 'Enfermedades, lesiones y operaciones previas')}
  `, 'Guardar paciente'))
}

function customSiteInput(hidden = false) {
  return `<label class="field custom-site" ${hidden ? 'hidden' : ''}><span>Nombre de la sede</span>
    <input name="customSite" maxlength="150" placeholder="Nombre del consultorio o dirección" ${hidden ? 'disabled' : 'autofocus'} required>
  </label>`
}

function appointmentForm(existing, patientId, slot) {
  if (!data.patients.length) {
    openDialog('Nueva cita', `<p class="dialog-hint">Registra un paciente para poder agendar su cita.</p>
      <div class="dialog-actions">${button('close', 'Cerrar', '', 'secondary')}${button('patient-for-appointment', 'Registrar paciente', 'plus', 'primary', slot?.time)}</div>`)
    return
  }
  const patient = existing ? person(existing.patientId) : null
  const selected = patientId || ''
  const date = existing?.date || (route().page === 'agenda' ? day : M.today())
  const site = existing ? existing.site : route().page === 'agenda' ? siteFilter : ''
  const duration = existing?.duration === null ? 'open' : existing?.duration || slot?.duration || 30
  const surgical = existing && isSurgery(existing)
  openDialog(existing ? 'Editar cita' : 'Nueva cita', form('appointment', existing?.id, `
    ${existing ? `<input type="hidden" name="patientId" value="${escapeHtml(patient.id)}"><div class="field"><span>Paciente</span><p class="static-field">${escapeHtml(patient.name)}</p></div>`
      : `<label class="field"><span>Paciente</span><select name="patientId" required autofocus>${option('', 'Selecciona un paciente', selected)}
        ${[...data.patients].sort((a, b) => a.name.localeCompare(b.name, 'es-MX')).map((item) => option(item.id, item.name + (item.active === false ? ' · Inactivo' : ''), selected)).join('')}</select></label>`}
    <label class="field"><span>Sede de la cita</span><select name="site" required>${siteOptions(site, 'Selecciona una sede')}</select></label>
    ${customSiteInput(true)}
    <div class="form-grid">${input('Fecha', 'date', date, 'type="date" min="1900-01-01" max="9999-12-31" required')}${input('Hora (Centro de México)', 'time', existing?.time || slot?.time || '09:00', 'type="time" required' + (existing ? ' autofocus' : ''))}</div>
    <div class="form-grid">
      <label class="field"><span>Duración</span><select name="duration" aria-describedby="duration-note">${M.durations.map((value) => option(value, value + ' min', duration)).join('')}${option('open', 'No definido', duration)}</select></label>
      <label class="field"><span>Estado</span><select name="status">${(existing && !M.active(existing) ? [existing.status] : ['pending', 'confirmed']).map((key) => option(key, M.states[key], existing?.status || 'pending')).join('')}</select></label>
    </div>
    <p class="dialog-hint" id="duration-note" ${duration === 'open' ? '' : 'hidden'}>${durationNotice}</p>
    ${input('Motivo de la consulta', 'reason', existing?.reason, 'required maxlength="160" placeholder="Por ejemplo, consulta de seguimiento"')}
    <div class="ug-settings">
      <label><input type="checkbox" name="surgery" value="yes" ${surgical ? 'checked' : ''}> Generar PDF de cirugía y egreso · Red Médica UG</label>
      <div class="ug-fields" ${surgical ? '' : 'hidden'}>
        ${input('Hospital de la cirugía', 'hospital', existing?.hospital, 'maxlength="130" placeholder="Hospital donde se realizará"')}
        ${input('Diagnóstico preoperatorio', 'preop', existing?.preop, 'maxlength="150"')}
        <p>Al guardar se llenará el formato editable con los datos del paciente, la fecha, la hora y la duración de la cita.</p>
      </div>
    </div>
  `, existing ? 'Guardar cambios' : 'Agendar cita'))
  if (existing?.endedAt) {
    for (const field of dialog.querySelectorAll('[name=date], [name=time]')) field.readOnly = true
    for (const choice of dialog.querySelector('[name=duration]').options) choice.disabled = !choice.selected
    dialog.querySelector('#duration-note').hidden = true
  }
}

function isSurgery(item) {
  return item.status !== 'cancelled' && (item.surgical ?? M.surgeryReason(item.reason))
}

let pdfUrl
function releasePDF() {
  if (pdfUrl) URL.revokeObjectURL(pdfUrl)
  pdfUrl = null
}

async function preparePDF(item, panel) {
  const patient = person(item.patientId)
  if (!globalThis.ugTemplate) {
    panel.innerHTML = `<label class="field"><span>Selecciona el formato editable de cirugía y egreso en blanco de Red Médica UG</span>
      <input type="file" accept="application/pdf,.pdf"></label><p role="alert"></p>`
    panel.querySelector('input').onchange = async ({ target }) => {
      const file = target.files[0]
      if (!file) return
      try {
        const bytes = await file.arrayBuffer()
        const pdf = await PDFLib.PDFDocument.load(bytes)
        const fields = pdf.getForm().getFields()
        if (pdf.getPageCount() !== 2 || fields.length !== 72 || !fields.some(f => f.getName() === 'Cirugia_programada')
            || fields.some(f => f.getText?.() || f.getSelected?.() || f.isChecked?.())) {
          throw new Error()
        }
        if (!panel.isConnected || !dialog.open) return
        globalThis.ugTemplate = bytes
        preparePDF(item, panel)
      } catch {
        panel.querySelector('p').textContent = 'Selecciona la plantilla original de dos páginas, editable y sin datos.'
      }
    }
    return
  }
  try {
    const { bytes, review } = await surgeryPDF(patient, item, doctor)
    if (!panel.isConnected || !dialog.open) return
    releasePDF()
    pdfUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    const fields = review.map((key) => key.replaceAll('_', ' ')).join(', ')
    panel.innerHTML = `<a class="button primary" href="${pdfUrl}" download="Cirugia-UG-${item.date}-${item.time.replace(':', '')}.pdf">${icon('file', 17)} Descargar PDF de cirugía y egreso</a>
      <p>Red Médica UG · Dos páginas editables. Revisa el formato antes de firmar.</p>
      ${fields ? `<p class="form-error">Completa en el PDF los campos que exceden el espacio o usan caracteres incompatibles: ${escapeHtml(fields)}.</p>` : ''}`
  } catch {
    if (panel.isConnected) panel.innerHTML = `<p>No se pudo generar el PDF. La cita está guardada.</p>${button('appointment','Reintentar','file','secondary',item.id)}`
  }
}

function appointmentDetail(item) {
  if (!item) return
  const patient = person(item.patientId)
  const running = item.startedAt && !item.endedAt
  const canEdit = M.active(item) && !running
  openDialog('Detalle de la cita', `
    <div class="detail-person">${avatar(patient)}<div><strong>${escapeHtml(patient.name)}</strong><small>${escapeHtml(demographics(patient))}</small><a href="#pacientes/${encodeURIComponent(patient.id)}" data-action="open-profile">Ver expediente ${icon('arrow', 15)}</a></div>${pill(item.status)}</div>
    <div class="detail-line">${icon('calendar', 19)}<span>${longDate(item.date)} de ${item.date.slice(0, 4)}</span></div>
    <div class="detail-line">${icon('clock', 19)}<span>${item.time}${item.startedAt ? ' · Hora programada' : item.duration === null ? ' · Duración sin definir' : '–' + reservedUntil(item) + ' · ' + item.duration + ' min'}</span></div>
    <div class="detail-line">${icon('location', 19)}<span>${locationName(item)}</span></div>
    <div class="detail-text"><h3>Motivo de la consulta</h3><p>${escapeHtml(item.reason)}</p></div>
    ${surgeryRecord(item)}
    ${running ? button('finish-surgery', 'Finalizar cirugía', 'check', 'primary', item.id)
      : canEdit && item.duration === null && item.date === M.today()
        ? button('start-surgery', 'Iniciar cirugía', 'clock', 'primary', item.id) : ''}
    ${item.endedAt ? button('surgery-notes', 'Notas de cirugía', 'edit', 'secondary', item.id) : ''}
    <p class="form-error" role="alert" hidden></p>
    ${consultationNotes(item)}
    ${isSurgery(item) ? '<div class="ug-download" role="status">Preparando el PDF de Red Médica UG…</div>' : ''}
    ${canEdit ? `<div class="dialog-actions detail-actions">
      ${button('cancel-appointment', 'Cancelar cita', '', 'danger', item.id)}
      ${button('edit-appointment', 'Editar', 'edit', 'secondary', item.id)}
      ${item.status === 'pending' ? button('confirm-appointment', 'Confirmar', '', 'secondary', item.id) : ''}
      ${M.started(item) ? button('complete-appointment', 'Completar', '', 'primary', item.id) : ''}
    </div>` : running ? '' : `<div class="dialog-actions">${button('edit-appointment','Editar cita','edit','secondary', item.id)}</div>`}`)
  if (isSurgery(item)) preparePDF(item, dialog.querySelector('.ug-download'))
}

function changeStatus(item, status) {
  const cancel = status === 'cancelled'
  const heading = cancel ? 'Cancelar cita' : 'Completar cita'
  const content = cancel
    ? `<p class="dialog-hint">La cita de <strong>${escapeHtml(person(item.patientId).name)}</strong> seguirá visible en su historial como cancelada y el horario se liberará.</p>`
    : `<p class="visit-summary">${escapeHtml(person(item.patientId).name)} · ${dated(item.date)} · ${item.time}${locationLine(item)}</p>
      ${input('Diagnóstico', 'diagnosis', '', 'maxlength="500" autofocus')}
      ${notesField('Nota de la consulta', 'note', '', 4000)}
      ${notesField('Plan y seguimiento', 'plan', '', 1500)}`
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
  document.title = 'Acceso · ' + doctor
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
  if (kind === 'appointment' && !values.surgery) values.surgery = 'no'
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
    if (kind === 'activity') {
      showToast(values.activity === 'active' ? 'Paciente reactivado' : 'Paciente marcado como inactivo')
    }
    if (kind === 'patient' && !element.dataset.id) {
      patientFilter = 'active'
      search = ''
    }
    dialog.close()
    if (kind === 'site') {
      siteFilter = id
      filter = 'all'
      refresh()
      showToast('Sede seleccionada')
    } else if (kind === 'appointment' && route().page === 'agenda') {
      if (siteFilter) siteFilter = data.appointments.find((entry) => entry.id === id).site
      chooseDay(values.date)
    }
    else refresh()
    if (kind === 'patient') {
      if (values.forAppointment) appointmentForm(null, id, { time: values.forAppointment })
      else if (!element.dataset.id) go('#pacientes/' + encodeURIComponent(id))
      showToast('Ficha guardada')
    }
    if (kind === 'appointment') {
      const saved = data.appointments.find((entry) => entry.id === id)
      if (isSurgery(saved)) appointmentDetail(saved)
      showToast(element.dataset.id ? 'Cita actualizada' : 'Cita agendada')
    }
    if (kind === 'surgery-notes') showToast('Notas guardadas en el historial')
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
    case 'view':
      agendaView = id
      refresh()
      shell.querySelector('.view-switch [aria-pressed="true"]').focus({ preventScroll: true })
      break
    case 'slot':
      appointmentForm(null, '', { time: id, duration: Number(target.dataset.length) < 30 ? 15 : 30 })
      break
    case 'new-appointment': appointmentForm(null, id); break
    case 'appointment': appointmentDetail(item); break
    case 'edit-appointment': if (item) appointmentForm(item); break
    case 'cancel-appointment': if (item) changeStatus(item, 'cancelled'); break
    case 'complete-appointment': if (item) changeStatus(item, 'completed'); break
    case 'new-patient': patientForm(); break
    case 'patient-filter':
      patientFilter = id
      document.querySelectorAll('[data-action="patient-filter"]').forEach((tab) => tab.setAttribute('aria-pressed', String(tab === target)))
      renderDirectory()
      break
    case 'activity': {
      const patient = person(id)
      const next = patient.active === false ? 'active' : 'inactive'
      openDialog(target.textContent, form('activity', id, `
        <input type="hidden" name="activity" value="${next}">
        <p>${escapeHtml(patient.name)} pasará a la lista de pacientes ${next === 'active' ? 'activos' : 'inactivos'}. Se conservarán todas sus citas y su historial.</p>`, target.textContent))
      break
    }
    case 'edit-patient': patientForm(person(id)); break
    case 'patient-for-appointment': patientForm(null, true, id); break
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
    case 'surgery-notes':
      openDialog('Notas de cirugía', form('surgery-notes', id, `${surgeryRecord(item)}
        ${input('Diagnóstico', 'diagnosis', item.diagnosis, 'maxlength="500"')}
        ${notesField('Nota de la consulta', 'note', item.note, 4000)}
        ${notesField('Plan y seguimiento', 'plan', item.plan || '', 1500)}`, 'Guardar notas'))
      break
    case 'start-surgery':
    case 'finish-surgery':
      if (!item) break
      dialogSaving = true
      target.disabled = true
      try {
        await save({ kind: action, id })
        refresh()
        if (dialog.open) appointmentDetail(data.appointments.find((entry) => entry.id === id))
        showToast(action === 'start-surgery' ? 'Inicio registrado' : 'Duración guardada en el historial')
      } catch (error) { showError(dialog, error) }
      finally { dialogSaving = false; target.disabled = false }
      break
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
        patientFilter = 'active'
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
  if (event.target.name === 'duration') {
    dialog.querySelector('#duration-note').hidden = event.target.value !== 'open'
  }
  if (event.target.name === 'site') {
    const custom = event.target.value === 'custom'
    const field = dialog.querySelector('.custom-site')
    field.hidden = !custom
    field.querySelector('input').disabled = !custom
    if (custom) field.querySelector('input').focus()
    return
  }
  if (event.target.id === 'site-filter') {
    if (event.target.value === 'custom') {
      event.target.value = siteFilter
      openDialog('Personalizar sede', form('site', '', customSiteInput(), 'Guardar y seleccionar'))
      return
    }
    siteFilter = event.target.value
    filter = 'all'
    refresh()
    shell.querySelector('#site-filter').focus({ preventScroll: true })
    return
  }
  if (event.target.id !== 'compact-filter') return
  filter = event.target.value
  refresh()
  shell.querySelector('#compact-filter').focus()
})
document.addEventListener('input', (event) => {
  const field = event.target
  if (field.form?.dataset.kind === 'appointment' && ['reason', 'surgery'].includes(field.name)) {
    const checkbox = field.form.elements.surgery
    if (field.name === 'reason' && !checkbox.dataset.manual) checkbox.checked = M.surgeryReason(field.value)
    if (field.name === 'surgery') checkbox.dataset.manual = 'true'
    field.form.querySelector('.ug-fields').hidden = !checkbox.checked
    return
  }
  if (event.target.id !== 'patient-search') return
  search = event.target.value
  renderDirectory()
})
dialog.addEventListener('cancel', (event) => { if (dialogSaving) event.preventDefault() })
dialog.addEventListener('close', () => {
  if (dialog.open) return
  releasePDF()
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
