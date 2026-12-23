import {
  isFullTimeDoctor,
  normalizeDoctorKey,
  parseShiftTime,
  generateTimeSlots,
} from './scheduleHelpers';

describe('scheduleHelpers', () => {
  it('identifies full-time doctors vs visiting specialists', () => {
    expect(isFullTimeDoctor({ display_name: 'Dr. Guru Prasad Burnwal' })).toBe(true);
    expect(isFullTimeDoctor({ display_name: 'Dr. Sanjeet Kumar' })).toBe(true);
    expect(isFullTimeDoctor({ display_name: 'Dr. External Specialist', employment_type: 'full_time' })).toBe(true);
    expect(isFullTimeDoctor({ display_name: 'Dr. Kishore Singh' })).toBe(false);
    expect(isFullTimeDoctor(null)).toBe(false);
  });

  it('normalizes honorific prefixes cleanly', () => {
    expect(normalizeDoctorKey('Dr. Preety Maan')).toBe('preety maan');
    expect(normalizeDoctorKey('Mr. Pankaj Sharma')).toBe('pankaj sharma');
  });

  it('parses shift times and generates 10-minute slots', () => {
    expect(parseShiftTime('02:30 PM')).toBe('14:30');
    expect(parseShiftTime('12:00 PM')).toBe('12:00');
    expect(parseShiftTime('12:00 AM')).toBe('00:00');
    expect(generateTimeSlots('09:00', '09:20')).toEqual(['09:00', '09:10', '09:20']);
  });
});
