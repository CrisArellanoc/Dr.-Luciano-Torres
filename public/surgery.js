// The bundled template is the unfilled two-page AcroForm. Each copy starts from
// the original bytes, including when two appointments are opened in succession.
async function surgeryPDF(patient, visit, physician) {
  const { PDFDocument, StandardFonts } = globalThis.PDFLib
  const pdf = await PDFDocument.load(globalThis.ugTemplate)
  const form = pdf.getForm()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const [year, month, day] = visit.date.split('-')
  const [issuedYear, issuedMonth, issuedDay] = Clinic.today().split('-')
  const age = Clinic.age(patient.birth, visit.date)
  const values = {
    Nombre_del_paciente: patient.name,
    Nombre_del_trabajador: patient.worker,
    Numero_de_empleado: patient.employee,
    Ciudad: patient.city,
    Estado: patient.region,
    Edad: age === 'Menor de 1 año' ? '< 1 año' : age,
    Telefono: patient.phone,
    Cirugia_Fecha_Dia: issuedDay,
    Cirugia_Fecha_Mes: issuedMonth,
    Cirugia_Fecha_Anio: issuedYear,
    Fecha_cirugia_Dia: day,
    Fecha_cirugia_Mes: month,
    Fecha_cirugia_Anio: year,
    Hora_cirugia: visit.time,
    Tiempo_estimado_cirugia: visit.duration == null ? '' : visit.duration + ' min',
    Cirugia_programada: visit.reason,
    Diagnostico_preoperatorio: visit.preop,
    Hospital: visit.hospital,
    Cirujanos: physician,
    Medico_tratante: physician,
  }
  const review = []
  for (const [key, value] of Object.entries(values)) {
    if (!value) continue
    const field = form.getTextField(key)
    const widgets = field.acroField.getWidgets()
    const width = Math.min(...widgets.map((widget) => widget.getRectangle().width)) - 4
    const limit = field.getMaxLength() || Infinity
    const text = value.normalize('NFC')
    let size
    try {
      size = Math.min(9, width / font.widthOfTextAtSize(text, 1))
    } catch {
      review.push(key)
      continue
    }
    // Do not silently truncate a name, phone number or clinical description.
    if (size < 5 || text.length > limit) {
      review.push(key)
      continue
    }
    field.setText(text)
    field.acroField.setDefaultAppearance('/Helv ' + size.toFixed(2) + ' Tf 0 g')
    field.updateAppearances(font)
  }
  const bytes = await pdf.save({ updateFieldAppearances: false })
  return { bytes, review }
}
