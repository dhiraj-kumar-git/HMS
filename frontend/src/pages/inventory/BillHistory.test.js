import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import BillHistory from './BillHistory';

jest.mock('axios');

const mockBills = [
  {
    _id: '1',
    payment_date: '2026-06-20T10:00:00Z',
    invoice_no: 'INV-1001',
    patient_name: 'John Doe',
    institute_id: 'INST123',
    patient_type: 'Student',
    items: [{ name: 'Paracetamol', type: 'medicine', amount: 100 }],
    total_amount: 100,
  },
  {
    _id: '2',
    payment_date: '2026-06-21T11:00:00Z',
    invoice_no: 'INV-1002',
    patient_name: 'Jane Smith',
    institute_id: 'INST124',
    patient_type: 'Staff',
    items: [{ name: 'Amoxicillin', type: 'medicine', amount: 200 }],
    total_amount: 200,
  }
];

const mockStats = {
  total_revenue: 300,
};

describe('BillHistory Component', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { value: jest.fn(), writable: true });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: jest.fn(), writable: true });
    Object.defineProperty(Element.prototype, 'scrollTo', { value: jest.fn(), writable: true });
    Object.defineProperty(Element.prototype, 'scrollIntoView', { value: jest.fn(), writable: true });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Storage.prototype.getItem = jest.fn(() => 'fake-token');
    Storage.prototype.removeItem = jest.fn();
    delete window.location;
    window.location = { href: '' };
    window.alert = jest.fn();
    window.print = jest.fn();
    window.open = jest.fn().mockReturnValue({
      document: {
        write: jest.fn(),
        close: jest.fn()
      },
      focus: jest.fn(),
      print: jest.fn(),
      close: jest.fn()
    });
  });

  const renderComponent = () => {
    return render(
      <ChakraProvider>
        <MemoryRouter>
          <BillHistory />
        </MemoryRouter>
      </ChakraProvider>
    );
  };

  it('renders and fetches bill history and stats', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/stats')) {
        return Promise.resolve({ data: mockStats });
      }
      return Promise.resolve({ data: { bills: mockBills, total: 2 } });
    });

    await act(async () => {
      renderComponent();
    });

    await screen.findByText('Bill History', { selector: 'h2' });
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('₹300.00')).toBeInTheDocument(); // Total revenue
  });

  it('debounces search input and does not re-fetch stats on search text changes', async () => {
    jest.useFakeTimers();
    try {
      axios.get.mockImplementation((url) => {
        if (url.includes('/stats')) {
          return Promise.resolve({ data: mockStats });
        }
        return Promise.resolve({ data: { bills: mockBills, total: 2 } });
      });

      renderComponent();
      await screen.findByText('Bill History', { selector: 'h2' });

      const initialStatsCalls = axios.get.mock.calls.filter(([url]) => url.includes('/stats')).length;
      const searchInput = screen.getByPlaceholderText('Search...');

      fireEvent.change(searchInput, { target: { value: 'John' } });

      // Should not fire immediately before 300ms debounce window
      expect(
        axios.get.mock.calls.some(([url, cfg]) => url.includes('/medical_store/bills') && !url.includes('/stats') && cfg?.params?.search === 'John')
      ).toBe(false);

      await act(async () => {
        jest.advanceTimersByTime(300);
      });

      await waitFor(() => {
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/medical_store/bills'),
          expect.objectContaining({
            params: expect.objectContaining({
              search: 'John'
            })
          })
        );
      });

      const statsCallsAfterSearch = axios.get.mock.calls.filter(([url]) => url.includes('/stats')).length;
      expect(statsCallsAfterSearch).toBe(initialStatsCalls);
    } finally {
      jest.useRealTimers();
    }
  });

  it('opens and closes receipt preview modal', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/stats')) {
        return Promise.resolve({ data: mockStats });
      }
      return Promise.resolve({ data: { bills: mockBills, total: 2 } });
    });

    await act(async () => {
      renderComponent();
    });

    const viewPrintBtns = await screen.findAllByRole('button', { name: /View\/Print/i });
    
    await act(async () => {
      fireEvent.click(viewPrintBtns[0]);
    });

    expect(screen.getByText('Bill Details')).toBeInTheDocument();
    expect(screen.getByText('Invoice No:')).toBeInTheDocument();
    
    const printReceiptBtn = screen.getByRole('button', { name: /Print Receipt/i });
    await act(async () => {
      fireEvent.click(printReceiptBtn);
    });
    
    expect(window.open).toHaveBeenCalled();
    
    const closeBtn = screen.getAllByRole('button', { name: /Close/i })[0];
    await act(async () => {
      fireEvent.click(closeBtn);
    });
  });

  it('handles pagination', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/stats')) {
        return Promise.resolve({ data: mockStats });
      }
      return Promise.resolve({ data: { bills: mockBills, total: 20 } });
    });

    await act(async () => {
      renderComponent();
    });

    const nextBtn = await screen.findByRole('button', { name: /Next/i });
    expect(nextBtn).toBeInTheDocument();
  });

  it('renders lab receipt preview with computed gross total, discount, reimbursement, and clean contact line', async () => {
    const labBills = [
      {
        _id: 'lab-1',
        payment_date: '2026-06-22T10:00:00Z',
        invoice_no: 'INV-L100',
        patient_name: 'Prof Rao',
        institute_id: 'FAC100',
        patient_type: 'Faculty',
        bill_category: 'lab_test',
        items: [{ name: 'CBC', type: 'lab_test', gross: 100 }],
        total_amount: 5,
      },
    ];
    axios.get.mockImplementation((url) => {
      if (url.includes('/stats')) {
        return Promise.resolve({ data: mockStats });
      }
      return Promise.resolve({ data: { bills: labBills, total: 1 } });
    });

    renderComponent();
    const viewBtn = await screen.findByRole('button', { name: /View\/Print/i });
    fireEvent.click(viewBtn);

    await screen.findByText('Bill Details');
    expect(screen.getByText('Contact No.: 01596-515525')).toBeInTheDocument();
    expect(screen.getByText('Gross Amount: Rs')).toBeInTheDocument();
    expect(screen.getByText('Discount (50%):')).toBeInTheDocument();
    expect(screen.getByText('Reimbursed (90%):')).toBeInTheDocument();
    expect(screen.getAllByText('5.00').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('5.0')).not.toBeInTheDocument();
  });

  it('displays persisted uhid_no on bill receipt preview when present', async () => {
    const billsWithUhid = [
      {
        _id: 'med-uhid-1',
        payment_date: '2026-06-22T10:00:00Z',
        invoice_no: 'INV-M999',
        patient_name: 'Vikram Dev',
        institute_id: '2025H1120138P',
        uhid_no: 'UHID20260042',
        patient_type: 'Student',
        bill_category: 'medicine',
        items: [{ name: 'Paracetamol', type: 'medicine', rate: 10, quantity: 1, amount: 10, cgst: 0.25, sgst: 0.25, item_total: 10.5 }],
        total_amount: 11,
      },
    ];
    axios.get.mockImplementation((url) => {
      if (url.includes('/stats')) {
        return Promise.resolve({ data: mockStats });
      }
      return Promise.resolve({ data: { bills: billsWithUhid, total: 1 } });
    });

    renderComponent();
    fireEvent.click(await screen.findByRole('button', { name: /View\/Print/i }));

    expect(await screen.findByText(/UHID20260042/i)).toBeInTheDocument();
  });
});
