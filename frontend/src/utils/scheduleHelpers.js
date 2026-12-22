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
