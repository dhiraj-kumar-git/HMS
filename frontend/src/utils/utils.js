export const calculateAge = (dob) => {
  if (!dob) return 'N/A';
  if (!isNaN(dob) && !dob.toString().includes('-')) return dob;
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return dob;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};



export const formatDateTimeIST = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
};

export const formatReceptionistDateTime = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = String(d.getFullYear()).slice(-2);
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${day}/${month}/${year}, ${hours}:${minutes} ${ampm}`;
};

export const formatReceptionistDate = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = String(d.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
};

export const formatDateIST = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

export const formatDateIST_Short = (dateInput) => {
  const d = new Date(dateInput || new Date());
  if (isNaN(d.getTime())) return '';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  });
  const parts = formatter.formatToParts(d);
  const partMap = {};
  parts.forEach(p => partMap[p.type] = p.value);
  return `${partMap.day}-${partMap.month.substring(0, 3)}-${partMap.year}`;
};

export const formatDateTime12H = (dateInput) => {
  const d = new Date(dateInput || new Date());
  if (isNaN(d.getTime())) return '';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  const parts = formatter.formatToParts(d);
  const partMap = {};
  parts.forEach(p => partMap[p.type] = p.value);
  const day = partMap.day;
  const month = partMap.month.substring(0, 3);
  const year = partMap.year;
  const hour = String(parseInt(partMap.hour, 10));
  const minute = partMap.minute;
  const ampm = partMap.dayPeriod ? partMap.dayPeriod.toLowerCase() : '';
  return `${day}-${month}-${year}    ${hour}:${minute} ${ampm}`;
};

export const getPaymentNo = (patient, invoiceNo) => {
  const pDate = patient.payment_date ? new Date(patient.payment_date) : new Date();
  const yyyymmdd = pDate.getFullYear() + String(pDate.getMonth() + 1).padStart(2, '0') + String(pDate.getDate()).padStart(2, '0');
  let serial = '0001';
  if (invoiceNo) {
    const match = invoiceNo.match(/\d+$/);
    if (match) {
      serial = match[0].slice(-4).padStart(4, '0');
    }
  }
  return `${yyyymmdd}${serial}`;
};

export const getWeekdayIST = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long'
  });
};

export const getDateISTString = (dateInput) => {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(date.getTime())) return '';
  // To get YYYY-MM-DD in IST, we can extract parts:
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find(p => p.type === 'year').value;
  const month = parts.find(p => p.type === 'month').value;
  const day = parts.find(p => p.type === 'day').value;
  return `${year}-${month}-${day}`;
};

export const toTitleCase = (str) => {
  if (!str) return '';
  return str.split(' ').map(word =>
    word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  ).join(' ');
};

export const numberToWords = (num) => {
  const a = [
    'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (num < 20) return a[num];
  if (num < 100) return b[Math.floor(num / 10)] + (num % 10 ? ' ' + a[num % 10] : '');
  if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + numberToWords(num % 100) : '');
  return a[Math.floor(num / 1000)] + ' Thousand' + (num % 1000 ? ' ' + numberToWords(num % 1000) : '');
};

export const amountToWords = (amount) => {
  if (amount === 0) return 'Zero Rupees';
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  let rupeeStr = rupees > 0 ? `${numberToWords(rupees)} Rupees` : '';
  let paiseStr = paise > 0 ? `${numberToWords(paise)} Paise` : '';

  if (rupeeStr && paiseStr) {
    return `${rupeeStr} and ${paiseStr}`;
  } else if (rupeeStr) {
    return rupeeStr;
  } else {
    return paiseStr;
  }
};

const RELATION_CODE_MAP = {
  "Daughter": "D",
  "Son": "S",
  "Spouse": "Spouse",
  "Wife": "W",
  "Husband": "H",
  "Mother": "M",
  "Father": "F",
  "Self": "Self"
};

const isFacultyOrStaffPatient = (patient) =>
  ['Faculty', 'Staff', 'Dependant'].includes(patient?.patient_type || '');

const getRelationSuffix = (patient, isFaculty) => {
  const relation = patient?.relation || 'Self';
  const relAbbrev = RELATION_CODE_MAP[relation] || relation;
  return isFaculty ? ` (${relAbbrev})` : '';
};

const formatGenderLabel = (gender) => {
  const g = (gender || '').toUpperCase();
  if (g === 'M') return 'MALE';
  if (g === 'F') return 'FEMALE';
  return g;
};

const getSponsorText = (patient) =>
  `${patient.sponsor_name || patient.patient_name || patient.name || ''} - ${patient.sponsor_psrn || patient.primary_psrn_id || patient.institute_id || ''}`;

const splitInvoiceNumbers = (invoiceNo) => {
  if (invoiceNo && invoiceNo.includes(',')) {
    const parts = invoiceNo.split(',');
    return [parts[0].trim(), parts[1].trim()];
  }
  return [invoiceNo, invoiceNo];
};

const computeSubBillDetails = (items, isFaculty) => {
  const total_unrounded = parseFloat(items.reduce((sum, item) => sum + item.item_total, 0).toFixed(2));
  const total_rounded = Math.round(total_unrounded);
  const round_off = parseFloat((total_rounded - total_unrounded).toFixed(2));

  let reimbursed = 0;
  let self_paid = total_rounded;
  if (isFaculty) {
    reimbursed = parseFloat((total_unrounded * 0.90).toFixed(2));
    self_paid = parseFloat((total_rounded - reimbursed).toFixed(2));
  }
  return {
    items,
    unrounded_total: total_unrounded,
    round_off,
    total_amount: total_rounded,
    reimbursed_amount: reimbursed,
    self_paid_amount: self_paid
  };
};

const computeLabReceiptSummary = (items, isFaculty) => {
  let totalGross = 0;
  let totalDisc = 0;
  let totalRemb = 0;
  let totalFinal = 0;

  const rows = (items || []).map((item, i) => {
    const gross = item.gross || 0;
    const discPerc = 50.00;
    const discAmt = gross * 0.50;
    const rembPerc = isFaculty ? 90.00 : 0.00;
    const rembAmt = isFaculty ? (gross - discAmt) * 0.90 : 0.00;
    const finalAmt = gross - discAmt - rembAmt;

    totalGross += gross;
    totalDisc += discAmt;
    totalRemb += rembAmt;
    totalFinal += finalAmt;
    return { index: i + 1, name: item.name, gross, discPerc, discAmt, rembPerc, rembAmt, finalAmt };
  });

  return { rows, totalGross, totalDisc, totalRemb, totalFinal };
};

const buildSplitBoxHtml = (subBill, isFaculty, { isPrint = false } = {}) => {
  const reimbursed = (subBill.reimbursed_amount || 0).toFixed(2);
  const selfPaid = (subBill.self_paid_amount || 0).toFixed(2);
  const inner = isFaculty
    ? `REIMBURSED: Rs. ${reimbursed} (90%)<br/>SELF PAID (SALARY DEDUCTION): Rs. ${selfPaid} (10%)`
    : `REIMBURSED: Rs. 0.00 (0%)<br/>SELF PAID (UPI/CASH/CARD): Rs. ${selfPaid} (100%)`;

  if (isPrint) {
    return `<div class="split-box" style="text-align: left;">${inner}</div>`;
  }
  return `<div style="border: 1px solid #000; padding: 5px; margin: 6px 0; font-size: 10px; font-weight: bold;">${inner}</div>`;
};

const buildLabReceiptSection = (patient, subBill, invoiceNoForSubBill, isFaculty, { logoUrl, paymentMode, createdBy, isEmail = false }) => {
  const { rows, totalGross, totalDisc, totalRemb, totalFinal } = computeLabReceiptSummary(subBill.items, isFaculty);
  const pDate = patient.payment_date ? new Date(patient.payment_date) : new Date();
  const formattedDateShort = formatDateIST_Short(pDate);
  const formattedDateTime12HStr = formatDateTime12H(pDate);
  const paymentNoVal = getPaymentNo(patient, invoiceNoForSubBill);
  const docNameVal = (patient.doctor_name || patient.doctor_assigned || 'DR. ASSIGNED').toUpperCase();
  const ageStr = calculateAge(patient.age || patient.date_of_birth);
  const genderStr = formatGenderLabel(patient.gender);

  const itemsHtml = rows.map((row) => isEmail ? `
    <tr style="font-family: monospace; font-size: 9px;">
      <td style="padding: 4px 2px; text-align: left; border-bottom: 1px solid #eee; font-size: 9px;">${row.index}</td>
      <td style="padding: 4px 2px; text-align: left; text-transform: uppercase; border-bottom: 1px solid #eee; font-weight: bold; font-size: 9px;">${row.name}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-size: 9px;">${row.gross.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-size: 9px;">${row.discPerc.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-size: 9px;">${row.discAmt.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-size: 9px;">${row.rembPerc.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-size: 9px;">${row.rembAmt.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right; border-bottom: 1px solid #eee; font-weight: bold; font-size: 9px;">${row.finalAmt.toFixed(2)}</td>
    </tr>
  ` : `
    <tr style="font-family: monospace; font-size: 9px;">
      <td style="padding: 4px 2px; text-align: left;">${row.index}</td>
      <td style="padding: 4px 2px; text-align: left; text-transform: uppercase;">${row.name}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.gross.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.discPerc.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.discAmt.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.rembPerc.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.rembAmt.toFixed(2)}</td>
      <td style="padding: 4px 2px; text-align: right;">${row.finalAmt.toFixed(2)}</td>
    </tr>
  `).join('');

  if (isEmail) {
    return `
      <div style="font-family: monospace, Arial, sans-serif; max-width: 600px; margin: 10px auto; padding: 20px; border: 2px double #000; background-color: #fff; color: #000; font-size: 11px; line-height: 1.4; box-sizing: border-box;">
        <div style="text-align: center; margin-bottom: 10px;">
          <div style="text-align: center;">
            <div style="font-weight: bold; font-size: 14px; font-family: monospace, Arial, sans-serif;">Birla Institute of Technology & Science</div>
            <div style="font-weight: bold; font-size: 11px; font-family: monospace, Arial, sans-serif; letter-spacing: 1px; margin-top: 2px;">MEDICAL CENTRE</div>
            <div style="font-size: 9px; font-family: monospace, Arial, sans-serif; margin-top: 1px;">Vidya Vihar, Pilani, RAJASTHAN</div>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; font-family: monospace, Arial, sans-serif; border-top: 1px dashed gray; padding-top: 4px; margin-top: 5px;">
          <tr>
            <td style="text-align: left; width: 50%; font-family: monospace, Arial, sans-serif;">Contact No.: 01596-515525 / Fax: 01596-244183</td>
            <td style="text-align: right; width: 50%; font-family: monospace, Arial, sans-serif;">Date: ${formattedDateShort}</td>
          </tr>
        </table>
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; font-family: monospace, Arial, sans-serif; border-bottom: 1px dashed gray; padding-bottom: 4px; margin-bottom: 10px;">
          <tr>
            <td style="text-align: left; width: 50%; font-family: monospace, Arial, sans-serif;">E-Mail : medc@pilani.bits-pilani.ac.in</td>
            <td style="text-align: right; width: 50%; font-family: monospace, Arial, sans-serif;">WebSite : www.bits-pilani.ac.in</td>
          </tr>
        </table>
        <div style="text-align: center; font-weight: bold; font-size: 12px; margin: 10px 0;">* PAYMENT RECEIPT *</div>
        <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; border-top: 1px solid black; border-bottom: 1px solid black; padding: 5px 0;">
          <tr>
            <td style="width: 20%; padding: 2px 0;"><strong>Invoice No.</strong></td>
            <td style="width: 30%; padding: 2px 0;">: ${invoiceNoForSubBill}</td>
            <td style="width: 20%; padding: 2px 0;"><strong>Date/Time</strong></td>
            <td style="width: 30%; padding: 2px 0;">: ${formattedDateTime12HStr}</td>
          </tr>
          <tr>
            <td style="padding: 2px 0;"><strong>UHID</strong></td>
            <td style="padding: 2px 0;">: ${patient.uhid_no || patient.institute_id || ''}</td>
            <td style="padding: 2px 0;"><strong>Age/Gender</strong></td>
            <td style="padding: 2px 0;">: ${ageStr}Yr / ${genderStr}</td>
          </tr>
          <tr>
            <td style="padding: 2px 0;"><strong>Patient</strong></td>
            <td style="padding: 2px 0;">: ${(patient.patient_name || patient.name || '').toUpperCase()}</td>
            <td style="padding: 2px 0;"><strong>PSRN/ID No</strong></td>
            <td style="padding: 2px 0;">: ${patient.institute_id || ''}</td>
          </tr>
          <tr>
            <td style="padding: 2px 0;"><strong>Payment No.</strong></td>
            <td style="padding: 2px 0;">: ${paymentNoVal}</td>
            <td style="padding: 2px 0;"><strong>Ref. Doctor</strong></td>
            <td style="padding: 2px 0;">: ${docNameVal}</td>
          </tr>
        </table>
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-top: 5px;">
          <thead>
            <tr style="border-top: 1px solid black; border-bottom: 1px solid black; font-weight: bold;">
              <th style="padding: 4px 2px; text-align: left; font-size: 8px; width: 5%;">S.No.</th>
              <th style="padding: 4px 2px; text-align: left; font-size: 8px; width: 25%;">Service</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 12%;">Gross</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 11%;">Disc%</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 11%;">Disc</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 12%;">Remb%</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 12%;">Remb</th>
              <th style="padding: 4px 2px; text-align: right; font-size: 8px; width: 12%;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
            <tr style="border-top: 1px solid black; border-bottom: 1px solid black; font-weight: bold; font-size: 9px;">
              <td colspan="2" style="padding: 4px 2px;">Total :</td>
              <td style="padding: 4px 2px; text-align: right;">${totalGross.toFixed(2)}</td>
              <td></td>
              <td style="padding: 4px 2px; text-align: right;">${totalDisc.toFixed(2)}</td>
              <td></td>
              <td style="padding: 4px 2px; text-align: right;">${totalRemb.toFixed(2)}</td>
              <td style="padding: 4px 2px; text-align: right;">${totalFinal.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
        <table style="width: 100%; font-size: 9px; margin-top: 10px; border-collapse: collapse;">
          <tr>
            <td style="width: 60%; vertical-align: top; text-align: left;">
              <strong>Payment Detail (s)</strong><br/>
              Paymode &nbsp; &nbsp; &nbsp; &nbsp; : ${paymentMode || patient.payment_mode || 'Cash'}
            </td>
            <td style="width: 40%; vertical-align: top; text-align: right;">
              <table style="width: 100%; border-collapse: collapse; float: right;">
                <tr style="font-weight: bold;">
                  <td style="text-align: right; padding: 2px 0;">Gross Amount: Rs</td>
                  <td style="text-align: right; width: 45%; padding: 2px 0;">${totalGross.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style="text-align: right; padding: 2px 0;">Discount (50%):</td>
                  <td style="text-align: right; padding: 2px 0;">${totalDisc.toFixed(2)}</td>
                </tr>
                ${totalRemb > 0 ? `<tr>
                  <td style="text-align: right; padding: 2px 0;">Reimbursed (90%):</td>
                  <td style="text-align: right; padding: 2px 0;">${totalRemb.toFixed(2)}</td>
                </tr>` : ''}
                <tr style="font-weight: bold; border-top: 1px solid #000; border-bottom: 2px double #000;">
                  <td style="text-align: right; padding: 2px 0;">Net Amount: Rs</td>
                  <td style="text-align: right; padding: 2px 0;">${totalFinal.toFixed(2)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <div style="font-weight: bold; text-transform: uppercase; margin-top: 15px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0; font-size: 9px; text-align: left;">
          ${amountToWords(totalFinal).toUpperCase()} ONLY
        </div>
        <div style="font-size: 9px; margin-top: 5px; text-align: left;">
          Created By : ${createdBy || patient.created_by || 'counter1'}
        </div>
        <div style="text-align: right; margin-top: 15px; font-size: 9px;">
          <span style="border-top: 1px dashed #000; padding-top: 4px; display: inline-block; width: 100px; text-align: center;">Authorised Signature</span>
        </div>
        <div style="text-align: center; margin-top: 20px; font-weight: bold; font-size: 9px; letter-spacing: 0.5px;">
          * PLEASE KEEP YOUR HOSPITAL CLEAN *
        </div>
        <div style="text-align: right; font-size: 9px; margin-top: 5px;">Page 1 of 1</div>
      </div>
    `;
  }

  return `
    <div class="receipt-section lab-tests-receipt" style="font-family: monospace, Arial, sans-serif; font-size: 11px; color: #000; line-height: 1.3;">
      <div style="display: flex; align-items: center; justify-content: center; position: relative; margin-bottom: 5px; height: 60px;">
        ${logoUrl ? `<img src="${logoUrl}" style="width: 48px; height: 48px; position: absolute; left: 10px; top: 5px;" />` : ''}
        <div style="text-align: center;">
          <div style="font-size: 14px; font-weight: bold; font-family: monospace, Arial, sans-serif;">Birla Institute of Technology & Science</div>
          <div style="font-size: 11px; font-weight: bold; font-family: monospace, Arial, sans-serif; letter-spacing: 1px; margin-top: 2px;">MEDICAL CENTRE</div>
          <div style="font-size: 10px; font-family: monospace, Arial, sans-serif; margin-top: 1px;">Vidya Vihar, Pilani, RAJASTHAN</div>
        </div>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 10px; font-family: monospace, Arial, sans-serif; margin-top: 5px; border-top: 1px dashed #000; padding-top: 4px;">
        <div>Contact No.: 01596-515525</div>
        <div>Fax: 01596-244183</div>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 10px; font-family: monospace, Arial, sans-serif; margin-bottom: 2px;">
        <div>E-Mail : medc@pilani.bits-pilani.ac.in</div>
        <div>Date: ${formattedDateShort}</div>
      </div>
      <div style="font-size: 10px; font-family: monospace, Arial, sans-serif; margin-bottom: 5px; border-bottom: 1px dashed #000; padding-bottom: 4px;">
        WebSite : www.bits-pilani.ac.in
      </div>
      <div style="text-align: center; font-weight: bold; font-size: 12px; margin: 4px 0; letter-spacing: 0.5px;">* PAYMENT RECEIPT *</div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin: 5px 0; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0;">
        <tr>
          <td style="width: 15%; padding: 2px 0; text-align: left; font-weight: normal;">Invoice No.</td>
          <td style="width: 35%; padding: 2px 0; text-align: left;">: ${invoiceNoForSubBill}</td>
          <td style="width: 15%; padding: 2px 0; text-align: left; font-weight: normal;">Date/Time</td>
          <td style="width: 35%; padding: 2px 0; text-align: left;">: ${formattedDateTime12HStr}</td>
        </tr>
        <tr>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">UHID</td>
          <td style="padding: 2px 0; text-align: left;">: ${patient.uhid_no || patient.institute_id || ''}</td>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">Age/Gender</td>
          <td style="padding: 2px 0; text-align: left;">: ${ageStr}Yr &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; /${genderStr}</td>
        </tr>
        <tr>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">Patient</td>
          <td style="padding: 2px 0; text-align: left;">: ${(patient.patient_name || patient.name || '').toUpperCase()}</td>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">PSRN No/ID No</td>
          <td style="padding: 2px 0; text-align: left;">: ${patient.institute_id || ''}</td>
        </tr>
        <tr>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">Payment No.</td>
          <td style="padding: 2px 0; text-align: left;">: ${paymentNoVal}</td>
          <td style="padding: 2px 0; text-align: left;"></td>
          <td style="padding: 2px 0; text-align: left;"></td>
        </tr>
        <tr>
          <td style="padding: 2px 0; text-align: left; font-weight: normal;">Ref. Doctor</td>
          <td style="padding: 2px 0; text-align: left;" colspan="3">: ${docNameVal}</td>
        </tr>
      </table>
      <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-top: 5px;">
        <thead>
          <tr style="border-bottom: 1px solid #000; border-top: 1px solid #000;">
            <th style="width: 5%; padding: 4px 2px; text-align: left;">S.No.</th>
            <th style="text-align: left; width: 25%; padding: 4px 2px;">Service</th>
            <th style="text-align: right; width: 12%; padding: 4px 2px;">Gross Amt</th>
            <th style="text-align: right; width: 11%; padding: 4px 2px;">Disc(%)</th>
            <th style="text-align: right; width: 11%; padding: 4px 2px;">Disc</th>
            <th style="text-align: right; width: 12%; padding: 4px 2px;">Remb(%)</th>
            <th style="text-align: right; width: 12%; padding: 4px 2px;">Remb Amt</th>
            <th style="text-align: right; width: 12%; padding: 4px 2px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          <tr style="border-top: 1px solid #000; border-bottom: 1px solid #000; font-weight: bold;">
            <td></td>
            <td style="text-align: left;">Total :</td>
            <td style="text-align: right;">${totalGross.toFixed(2)}</td>
            <td></td>
            <td style="text-align: right;">${totalDisc.toFixed(2)}</td>
            <td></td>
            <td style="text-align: right;">${totalRemb.toFixed(2)}</td>
            <td style="text-align: right;">${totalFinal.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <table style="width: 100%; font-size: 9px; margin-top: 10px; border-collapse: collapse;">
        <tr>
          <td style="width: 60%; vertical-align: top; text-align: left;">
            <strong>Payment Detail (s)</strong><br/>
            Paymode &nbsp; &nbsp; &nbsp; &nbsp; : ${paymentMode || patient.payment_mode || 'Cash'}
          </td>
          <td style="width: 40%; vertical-align: top; text-align: right;">
            <table style="width: 100%; border-collapse: collapse; float: right;">
              <tr style="font-weight: bold;">
                <td style="text-align: right; padding: 2px 0;">Gross Amount: Rs</td>
                <td style="text-align: right; width: 45%; padding: 2px 0;">${totalGross.toFixed(2)}</td>
              </tr>
              <tr>
                <td style="text-align: right; padding: 2px 0;">Discount (50%):</td>
                <td style="text-align: right; padding: 2px 0;">${totalDisc.toFixed(2)}</td>
              </tr>
              ${totalRemb > 0 ? `<tr>
                <td style="text-align: right; padding: 2px 0;">Reimbursed (90%):</td>
                <td style="text-align: right; padding: 2px 0;">${totalRemb.toFixed(2)}</td>
              </tr>` : ''}
              <tr style="font-weight: bold; border-top: 1px solid #000; border-bottom: 2px double #000;">
                <td style="text-align: right; padding: 2px 0;">Net Amount: Rs</td>
                <td style="text-align: right; padding: 2px 0;">${totalFinal.toFixed(2)}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
      <div style="font-weight: bold; text-transform: uppercase; margin-top: 15px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0; font-size: 9px; text-align: left;">
        ${amountToWords(totalFinal).toUpperCase()} ONLY
      </div>
      <div style="font-size: 9px; margin-top: 5px; text-align: left;">
        Created By : ${createdBy || patient.created_by || 'counter1'}
      </div>
      <div style="text-align: right; margin-top: 15px; font-size: 9px;">
        <span style="border-top: 1px dashed #000; padding-top: 4px; display: inline-block; width: 100px; text-align: center;">Signature</span>
      </div>
      <div style="text-align: center; margin-top: 25px; font-weight: bold; font-size: 9px; letter-spacing: 0.5px;">
        * PLEASE KEEP YOUR HOSPITAL CLEAN *
      </div>
      <div style="text-align: right; font-size: 9px; margin-top: 5px;">Page 1 of 1</div>
    </div>
  `;
};

const buildMedReceiptSection = (patient, subBill, invoiceNoForSubBill, isFaculty, { isEmail = false } = {}) => {
  const isFacultyStaffOrDependent = isFacultyOrStaffPatient(patient);
  const relationSuffix = getRelationSuffix(patient, isFaculty);
  const todayStr = new Date(patient.payment_date || new Date()).toLocaleDateString('en-GB').replace(/\//g, '-');
  const doctorName = patient.doctor_name || patient.doctor_assigned || 'Dr. Assigned';
  const subBillItems = subBill.items || [];
  const totalAmountSum = subBillItems.reduce((sum, item) => sum + (item.amount || 0), 0).toFixed(2);
  const totalCgstSum = subBillItems.reduce((sum, item) => sum + (item.cgst || 0), 0).toFixed(2);
  const totalSgstSum = subBillItems.reduce((sum, item) => sum + (item.sgst || 0), 0).toFixed(2);

  const itemsHtml = subBillItems.map((item, i) => {
    const subtextStyle = isEmail ? 'font-size: 9px; color: #555;' : '';
    const subtextClass = isEmail ? '' : ' class="subtext"';
    const nameBoldStyle = isEmail ? ' style="font-weight: bold;"' : '';
    let nameAndBatchHtml = `<div${nameBoldStyle}>${toTitleCase(item.name)}</div>`;
    if (item.type === 'medicine') {
      nameAndBatchHtml += `<div${subtextClass} style="${subtextStyle}">B - ${item.batch || '611104EC2'}, E - ${item.expiry || '02/31'}</div>`;
    }
    const rateQtyHtml = item.type === 'medicine'
      ? `<div>${(item.rate || 0).toFixed(2)}</div><div${subtextClass} style="${subtextStyle}">(${item.quantity || 1})</div>`
      : `<div>${(item.gross || 0).toFixed(2)}</div><div${subtextClass} style="${subtextStyle}">(1)</div>`;
    const gstHtml = `<div>${(item.cgst || 0).toFixed(2)}</div><div>${(item.sgst || 0).toFixed(2)}</div>`;

    if (isEmail) {
      return `
        <tr style="font-family: monospace; font-size: 11px;">
          <td style="padding: 4px 2px; text-align: center; border-bottom: 1px dashed #ccc;">${i + 1}</td>
          <td style="padding: 4px 2px; text-align: left; border-bottom: 1px dashed #ccc;">${nameAndBatchHtml}</td>
          <td style="padding: 4px 2px; text-align: center; border-bottom: 1px dashed #ccc;">${rateQtyHtml}</td>
          <td style="padding: 4px 2px; text-align: center; border-bottom: 1px dashed #ccc;">${item.discount || 0}%</td>
          <td style="padding: 4px 2px; text-align: center; border-bottom: 1px dashed #ccc;">${(item.amount || 0).toFixed(2)}</td>
          <td style="padding: 4px 2px; text-align: center; border-bottom: 1px dashed #ccc;">${gstHtml}</td>
          <td style="padding: 4px 2px; text-align: right; font-weight: bold; border-bottom: 1px dashed #ccc;">${(item.item_total || 0).toFixed(2)}</td>
        </tr>
      `;
    }
    return `
      <tr>
        <td>${i + 1}</td>
        <td style="text-align: left;">${nameAndBatchHtml}</td>
        <td>${rateQtyHtml}</td>
        <td>${item.discount || 0}</td>
        <td>${(item.amount || 0).toFixed(2)}</td>
        <td>${gstHtml}</td>
        <td style="text-align: right; font-weight: bold;">${(item.item_total || 0).toFixed(2)}</td>
      </tr>
    `;
  }).join('');

  const sponsorLine = isFacultyStaffOrDependent
    ? (isEmail
      ? `<tr style="font-size: 11px;"><td colspan="2"><strong>Cr :</strong> ${getSponsorText(patient)}</td></tr>`
      : `<tr><td colspan="2" style="text-align: left;"><div>(Cr : ${getSponsorText(patient)})</div></td></tr>`)
    : '';

  if (isEmail) {
    return `
      <div style="font-family: monospace, Arial, sans-serif; max-width: 600px; margin: 10px auto; padding: 20px; border: 2px double #000; background-color: #fff; color: #000; font-size: 11px; line-height: 1.4; box-sizing: border-box;">
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; border-bottom: 1px dashed #000; padding-bottom: 4px; margin-bottom: 5px;">
          <tr>
            <td style="width: 30%; text-align: left;">D. L. # 4161-4162</td>
            <td style="width: 40%; text-align: center; font-weight: bold; text-decoration: underline; font-size: 11px;">SALE BILL</td>
            <td style="width: 30%; text-align: right;">GST # 08AACAB7763Q1Z2</td>
          </tr>
        </table>
        <div style="text-align: center; margin-bottom: 5px;">
          <div style="font-weight: bold; font-size: 13px;">BITS Consumers Cooperative Stores Ltd.</div>
          <div style="font-size: 11px;">Pilani - 333031 (Rajasthan)</div>
        </div>
        <div style="border-top: 1px dashed #000; margin: 5px 0;"></div>
        <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 5px;">
          <tr>
            <td style="width: 50%;"><strong>Bill # :</strong> ${invoiceNoForSubBill}</td>
            <td style="text-align: right; width: 50%;"><strong>Date :</strong> ${todayStr}</td>
          </tr>
          <tr>
            <td colspan="2"><strong>Name :</strong> ${toTitleCase(patient.patient_name || patient.name || '')}${relationSuffix}, City : Pilani</td>
          </tr>
          ${sponsorLine}
          <tr>
            <td colspan="2"><strong>Dr. :</strong> ${toTitleCase(doctorName).toUpperCase()}</td>
          </tr>
        </table>
        <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 5px;">
          <thead>
            <tr style="border-top: 1px dashed #000; border-bottom: 1px dashed #000; font-weight: bold;">
              <th style="width: 8%; padding: 4px 2px;">SNo</th>
              <th style="text-align: left; width: 42%; padding: 4px 2px;">Item</th>
              <th style="width: 15%; padding: 4px 2px;">Rate<br/>Qty.</th>
              <th style="width: 8%; padding: 4px 2px;">Dis</th>
              <th style="width: 10%; padding: 4px 2px;">Amt.</th>
              <th style="width: 10%; padding: 4px 2px;">CGST<br/>SGST</th>
              <th style="text-align: right; width: 7%; padding: 4px 2px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
            <tr style="border-top: 1px dashed #000; border-bottom: 1px dashed #000; font-weight: bold;">
              <td></td>
              <td style="text-align: left;">Total</td>
              <td></td>
              <td></td>
              <td style="text-align: center;">${totalAmountSum}</td>
              <td style="text-align: center;"><div>${totalCgstSum}</div><div>${totalSgstSum}</div></td>
              <td style="text-align: right;">${(subBill.unrounded_total || subBill.total_amount || 0).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
        <table style="width: 100%; font-size: 11px; margin-top: 5px; border-collapse: collapse;">
          <tr>
            <td>Round Off :</td>
            <td style="text-align: right; font-weight: bold;">${(subBill.round_off || 0).toFixed(2)}</td>
          </tr>
          <tr style="font-size: 12px; font-weight: bold;">
            <td>Bill Total :</td>
            <td style="text-align: right; border-bottom: 2px double #000; padding: 2px 0;">Rs. ${(subBill.total_amount || 0).toFixed(2)}</td>
          </tr>
        </table>
        <div style="margin: 6px 0; font-weight: bold; text-transform: uppercase;">
          Total : Rs. ${numberToWords(subBill.total_amount || 0)} Only.
        </div>
        ${buildSplitBoxHtml(subBill, isFaculty)}
        <div style="font-size: 9px; text-align: right; margin-top: 10px; border-top: 1px dashed #000; padding-top: 4px;">
          ${todayStr} - contact@bitscoop.in (${new Date().toLocaleTimeString('en-GB')})
        </div>
        <table style="width: 100%; margin-top: 20px; font-size: 10px; border-collapse: collapse;">
          <tr>
            <td style="text-align: left; width: 50%;"></td>
            <td style="text-align: right; width: 50%;">Authorised Signature</td>
          </tr>
        </table>
      </div>
    `;
  }

  return `
    <div class="receipt-section">
      <div style="display: flex; justify-content: space-between; font-size: 10px;">
        <div>D. L. # 4161-4162</div>
        <div style="font-weight: bold; text-decoration: underline;">SALE BILL</div>
        <div>GST # 08AACAB7763Q1Z2</div>
      </div>
      <div class="header-title">BITS Consumers Cooperative Stores Ltd.</div>
      <div class="header-subtitle">Pilani - 333031 (Rajasthan)</div>
      <div class="divider"></div>
      <table class="meta-table">
        <tr>
          <td style="width: 60%; text-align: left;"><strong>Bill # :</strong> ${invoiceNoForSubBill}</td>
          <td style="text-align: right;"><strong>Date :</strong> ${todayStr}</td>
        </tr>
        <tr>
          <td colspan="2" style="text-align: left;"><strong>Name :</strong> ${toTitleCase(patient.patient_name || patient.name || '')}${relationSuffix}, City : Pilani</td>
        </tr>
        ${sponsorLine}
        <tr>
          <td colspan="2" style="text-align: left;"><strong>Dr. :</strong> ${toTitleCase(doctorName).toUpperCase()}</td>
        </tr>
      </table>
      <table class="items-table" style="width: 100%; border-collapse: collapse; font-size: 10px; margin-top: 5px;">
        <thead>
          <tr style="border-top: 1px dashed #000; border-bottom: 1px dashed #000; font-weight: bold;">
            <th style="width: 8%; padding: 4px 2px;">SNo</th>
            <th style="text-align: left; width: 42%; padding: 4px 2px;">Item</th>
            <th style="width: 15%; padding: 4px 2px;">Rate<br/>Qty.</th>
            <th style="width: 8%; padding: 4px 2px;">Dis</th>
            <th style="width: 10%; padding: 4px 2px;">Amt.</th>
            <th style="width: 10%; padding: 4px 2px;">CGST<br/>SGST</th>
            <th style="text-align: right; width: 7%; padding: 4px 2px;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          <tr class="totals-row">
            <td></td>
            <td style="text-align: left;">Total</td>
            <td></td>
            <td></td>
            <td style="text-align: center;">${totalAmountSum}</td>
            <td style="text-align: center;"><div>${totalCgstSum}</div><div>${totalSgstSum}</div></td>
            <td style="text-align: right;">${(subBill.unrounded_total || subBill.total_amount || 0).toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <table style="width: 100%; font-size: 11px; margin-top: 5px; border-collapse: collapse;">
        <tr>
          <td>Round Off :</td>
          <td style="text-align: right; font-weight: bold;">${(subBill.round_off || 0).toFixed(2)}</td>
        </tr>
        <tr style="font-size: 12px; font-weight: bold;">
          <td>Bill Total :</td>
          <td style="text-align: right; border-bottom: 2px double #000; padding: 2px 0;">Rs. ${(subBill.total_amount || 0).toFixed(2)}</td>
        </tr>
      </table>
      <div class="amount-words" style="text-align: left;">Total : Rs. ${numberToWords(subBill.total_amount || 0)} Only.</div>
      ${buildSplitBoxHtml(subBill, isFaculty, { isPrint: true })}
      <div style="font-size: 9px; text-align: center; margin-top: 10px;">
        ${todayStr} - contact@bitscoop.in (${new Date().toLocaleTimeString('en-GB')})
      </div>
      <div class="footer-signature">
        <div></div>
        <div>Authorised Signature</div>
      </div>
    </div>
  `;
};

export const generateHtmlReceipt = (patient, bill, _logoUrl) => {
  const isFaculty = isFacultyOrStaffPatient(patient);
  const invoiceNo = patient.invoice_no || 'INV-DRAFT';
  const medItems = (bill.items || []).filter(item => item.type === 'medicine');
  const labItems = (bill.items || []).filter(item => item.type === 'lab_test');
  const [invMed, invLab] = splitInvoiceNumbers(invoiceNo);

  const renderSection = (subBill, categoryTitle, inv) => categoryTitle === "LAB TESTS"
    ? buildLabReceiptSection(patient, subBill, inv, isFaculty, { isEmail: true })
    : buildMedReceiptSection(patient, subBill, inv, isFaculty, { isEmail: true });

  let content = '';
  if (medItems.length > 0 && labItems.length > 0) {
    content = `
      ${renderSection(computeSubBillDetails(medItems, isFaculty), "MEDICINES", invMed)}
      <div style="text-align: center; margin: 20px 0; color: #888;">--------------------------------------------------</div>
      ${renderSection(computeSubBillDetails(labItems, isFaculty), "LAB TESTS", invLab)}
    `;
  } else {
    content = renderSection(
      computeSubBillDetails(bill.items || [], isFaculty),
      medItems.length > 0 ? "MEDICINES" : "LAB TESTS",
      invoiceNo
    );
  }

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Sale Bill Receipt</title>
      </head>
      <body style="background-color: #f7f9fa; padding: 20px; margin: 0; font-family: monospace, Arial, sans-serif;">
        <div style="max-width: 650px; margin: 0 auto; background-color: #ffffff; padding: 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border: 1px solid #e1e8ed;">
          <div style="font-family: Arial, sans-serif; font-size: 14px; color: #333333; margin-bottom: 20px;">
            Dear ${toTitleCase(patient.patient_name || patient.name || '')},<br/><br/>
            Please find below the sale bill receipt for your recent visit to the BITS Pilani Medical Centre.
          </div>
          ${content}
          <div style="font-family: Arial, sans-serif; font-size: 13px; color: #666666; margin-top: 25px; border-top: 1px solid #e1e8ed; padding-top: 15px;">
            Best regards,<br/>
            <strong>Medical Centre Team</strong><br/>
            BITS Pilani
          </div>
        </div>
      </body>
    </html>
  `;
};

export const buildPrintableReceiptHtml = (
  patient,
  bill,
  { logoUrl = '', paymentMode, createdBy, isFacultyOverride, forceSingleCategory } = {}
) => {
  const isFaculty = isFacultyOverride !== undefined ? isFacultyOverride : isFacultyOrStaffPatient(patient);
  const invoiceNo = patient.invoice_no || 'INV-DRAFT';
  const items = bill?.items || [];
  const medItems = items.filter(item => item.type === 'medicine');
  const labItems = items.filter(item => item.type === 'lab_test');
  const [invMed, invLab] = splitInvoiceNumbers(invoiceNo);
  const opts = { logoUrl, paymentMode, createdBy, isEmail: false };

  const renderSection = (subBill, categoryTitle, inv) => categoryTitle === "LAB TESTS"
    ? buildLabReceiptSection(patient, subBill, inv, isFaculty, opts)
    : buildMedReceiptSection(patient, subBill, inv, isFaculty, opts);

  let bodyHtml = '';
  let title = 'Sale Bill - BITS Cooperative';
  if (!forceSingleCategory && medItems.length > 0 && labItems.length > 0) {
    bodyHtml = `
      ${renderSection(computeSubBillDetails(medItems, isFaculty), "MEDICINES", invMed)}
      <div class="page-break"></div>
      ${renderSection(computeSubBillDetails(labItems, isFaculty), "LAB TESTS", invLab)}
    `;
  } else {
    const category = forceSingleCategory || (medItems.length > 0 ? "MEDICINES" : "LAB TESTS");
    if (category === "LAB TESTS") title = 'Payment Receipt - BITS Medical Centre';
    bodyHtml = renderSection(bill, category, invoiceNo);
  }

  return `
    <html>
    <head>
      <title>${title}</title>
      <style>
        body { font-family: monospace, Arial; margin: 0; padding: 5mm; color: #000; font-size: 11px; line-height: 1.2; }
        .header-title { text-align: center; font-size: 13px; font-weight: bold; margin: 2px 0; }
        .header-subtitle { text-align: center; font-size: 11px; margin-bottom: 5px; }
        .meta-table { width: 100%; margin: 5px 0; font-size: 11px; }
        .meta-table td { padding: 1px 0; vertical-align: top; }
        .divider { border-top: 1px dashed #000; margin: 4px 0; }
        table.items-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 5px; }
        table.items-table th { border-bottom: 1px dashed #000; border-top: 1px dashed #000; padding: 4px 2px; font-weight: bold; text-align: center; }
        table.items-table td { padding: 4px 2px; text-align: center; vertical-align: top; }
        .subtext { font-size: 9px; color: #555; }
        .totals-row td { border-top: 1px dashed #000; border-bottom: 1px dashed #000; font-weight: bold; padding: 6px 2px; }
        .amount-words { margin: 6px 0; font-weight: bold; text-transform: uppercase; }
        .split-box { border: 1px solid #000; padding: 5px; margin: 6px 0; font-size: 10px; font-weight: bold; }
        .footer-signature { display: flex; justify-content: space-between; margin-top: 30px; font-size: 10px; }
        @page { size: A5 portrait; margin: 5mm; }
        @media print {
          .page-break { page-break-after: always; }
        }
      </style>
    </head>
    <body>
      ${bodyHtml}
    </body>
    </html>
  `;
};
