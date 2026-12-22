import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import AddMedicine from './AddMedicine';

jest.setTimeout(20000); // Prevent timeouts during full suite run
jest.mock('axios');

describe('AddMedicine Component', () => {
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
  });

  const renderComponent = () => {
    return render(
      <ChakraProvider>
        <MemoryRouter>
          <AddMedicine />
        </MemoryRouter>
      </ChakraProvider>
    );
  };

  it('renders correctly', async () => {
    await act(async () => {
      renderComponent();
    });

    await screen.findByText('Add Medicine', { selector: 'h2' });
    expect(screen.getByText(/Basic Information & Stock/i)).toBeInTheDocument();
    expect(screen.getByText(/Pricing, Units & GST/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Item Name/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Medicine' })).toBeInTheDocument();
  });

  it('handles input changes', async () => {
    await act(async () => {
      renderComponent();
    });

    const itemNameInput = screen.getByLabelText(/Item Name/i);
    const nilRatedCheckbox = screen.getByLabelText('Nil Rated?');

    await act(async () => {
      fireEvent.change(itemNameInput, { target: { value: 'Paracetamol' } });
      fireEvent.click(nilRatedCheckbox);
    });

    expect(itemNameInput.value).toBe('Paracetamol');
    expect(nilRatedCheckbox.checked).toBe(true);
  });

  it('submits form successfully', async () => {
    axios.post.mockResolvedValueOnce({ data: { medicine_id: 'M001' } });

    await act(async () => {
      renderComponent();
    });

    const itemNameInput = screen.getByLabelText(/Item Name/i);
    const qtyInput = screen.getByLabelText(/Quantity/i);
    const batchInput = screen.getByLabelText(/Batch Number/i);
    const expiryInput = screen.getByLabelText(/Expiry Date/i);
    const saleRateInput = screen.getByLabelText(/Sale Rate/i);
    const submitBtn = screen.getByRole('button', { name: 'Add Medicine' });

    await act(async () => {
      fireEvent.change(itemNameInput, { target: { value: 'Paracetamol' } });
      fireEvent.change(qtyInput, { target: { value: '20' } });
      fireEvent.change(batchInput, { target: { value: 'BATCH01' } });
      fireEvent.change(expiryInput, { target: { value: '12/28' } });
      fireEvent.change(saleRateInput, { target: { value: '10' } });
      fireEvent.click(submitBtn);
    });

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/inventory/add'),
        expect.objectContaining({
          item_name: 'Paracetamol',
          qty: 20,
          batch_number: 'BATCH01',
          expiry_date: '12/28',
          sale_rate: 10
        }),
        expect.any(Object)
      );
      // Form should be reset after successful submission
      expect(itemNameInput.value).toBe('');
      expect(saleRateInput.value).toBe('');
    });
  });

  it('blocks submission when required fields are empty or invalid', async () => {
    renderComponent();

    const submitBtn = screen.getByRole('button', { name: 'Add Medicine' });
    fireEvent.click(submitBtn);

    expect(axios.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Item Name/i), { target: { value: 'Paracetamol' } });
    fireEvent.change(screen.getByLabelText(/Quantity/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Batch Number/i), { target: { value: 'B1' } });
    fireEvent.change(screen.getByLabelText(/Expiry Date/i), { target: { value: 'bad-date' } });
    fireEvent.change(screen.getByLabelText(/Sale Rate/i), { target: { value: '0' } });
    fireEvent.click(submitBtn);

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('handles error during form submission', async () => {
    axios.post.mockRejectedValueOnce({ response: { data: { error: 'Failed to add medicine' } } });

    renderComponent();

    const itemNameInput = screen.getByLabelText(/Item Name/i);
    const submitBtn = screen.getByRole('button', { name: 'Add Medicine' });

    fireEvent.change(itemNameInput, { target: { value: 'Error Med' } });
    fireEvent.change(screen.getByLabelText(/Quantity/i), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/Batch Number/i), { target: { value: 'B2' } });
    fireEvent.change(screen.getByLabelText(/Expiry Date/i), { target: { value: '2028-12-31' } });
    fireEvent.change(screen.getByLabelText(/Sale Rate/i), { target: { value: '15' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalled();
    });
    // Form should NOT be reset after failure
    expect(itemNameInput.value).toBe('Error Med');
  });

  it('handles logout', async () => {
    await act(async () => {
      renderComponent();
    });

    const logoutBtn = screen.getByText('Logout');
    fireEvent.click(logoutBtn);

    expect(Storage.prototype.removeItem).toHaveBeenCalledWith('token');
    expect(Storage.prototype.removeItem).toHaveBeenCalledWith('username');
    expect(window.location.href).toBe('/login');
  });

});
