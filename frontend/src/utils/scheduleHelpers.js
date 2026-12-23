export const FULL_TIME_DOCTORS = [
  { name: 'Dr. Guru Prasad Burnwal', degrees: 'MBBS, PG Diploma, MBA', role: 'Chief Medical Officer' },
  { name: 'Dr. Anupama Rao', degrees: 'MBBS, CCEBDM, PDF', role: 'Dy. Chief Medical Officer' },
  { name: 'Dr. Sanjana R Bhat', degrees: 'MBBS, MD (Gynecologist)', role: 'Dy. Chief Medical Officer' },
  { name: 'Dr. Pyla Venkatesh', degrees: 'MBBS', role: 'Sr. Medical Officer' },
  { name: 'Dr. Sanjeet Kumar', degrees: 'MBBS', role: 'Medical Officer' },
  { name: 'Dr. Dany R Jose', degrees: 'MBBS', role: 'Medical Officer' },
  { name: 'Mr. Pankaj Sharma', degrees: 'MPT', role: 'Physiotherapist' },
];

export const normalizeDoctorKey = (name) =>
  String(name || '')
    .replace(/^(dr|mr|ms|mrs)\.?\s+/i, '')
    .replace(/\./g, '')
    .toLowerCase()
    .trim();

export const isFullTimeDoctor = (doc) => {
  if (!doc) return false;
  if (doc.employment_type === 'full_time') return true;
  const key = normalizeDoctorKey(doc.display_name || doc.name || doc.username);
  if (!key) return false;
  return FULL_TIME_DOCTORS.some((ft) => {
    const ftKey = normalizeDoctorKey(ft.name);
    return ftKey === key || ftKey.includes(key) || key.includes(ftKey);
  });
};

export const parseShiftTime = (timeStr) => {
  if (!timeStr) return '09:00';
  const parts = timeStr.split(' ');
  if (parts.length !== 2) return '09:00';
  const [time, modifier] = parts;
  let [hours, minutes] = time.split(':');
  if (!hours || !minutes) return '09:00';
  if (hours === '12') hours = '00';
  if (modifier.toUpperCase() === 'PM') hours = String(parseInt(hours, 10) + 12);
  return `${hours.padStart(2, '0')}:${minutes}`;
};

export const generateTimeSlots = (start, end) => {
  const slots = [];
  const [startH, startM] = start.split(':').map(Number);
  const [endH, endM] = end.split(':').map(Number);

  const current = new Date(2000, 0, 1, startH, startM);
  const endTime = new Date(2000, 0, 1, endH, endM);

  while (current <= endTime) {
    const hh = String(current.getHours()).padStart(2, '0');
    const mm = String(current.getMinutes()).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
    current.setMinutes(current.getMinutes() + 10);
  }
  return slots;
};
