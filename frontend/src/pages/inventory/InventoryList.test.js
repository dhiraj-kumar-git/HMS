import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import InventoryList from './InventoryList';

jest.mock('axios');

const mockInventory = [
  { medicine_id: 'M001', item_name: 'Paracetamol', manufacturer: 'GSK', sale_rate: 10, qty: 100, expiry_date: '2027-01-01' },
  { medicine_id: 'M002', item_name: 'Amoxicillin', manufacturer: 'Pfizer', sale_rate: 50, qty: 50, expiry_date: '2026-05-01' }
];

describe('InventoryList Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Storage.prototype.getItem = jest.fn(() => 'fake-token');
    Storage.prototype.removeItem = jest.fn();
    delete window.location;
    window.location = { href: '' };
    window.alert = jest.fn();
    Element.prototype.scrollTo = jest.fn();
  });

  const renderComponent = () => {
    return render(
      <ChakraProvider>
        <MemoryRouter>
          <InventoryList />
        </MemoryRouter>
      </ChakraProvider>
    );
  };

  it('renders and fetches inventory', async () => {
    axios.get.mockResolvedValueOnce({ data: mockInventory });

    await act(async () => {
      renderComponent();
    });

    await waitFor(() => {
      expect(screen.getByText('Inventory List')).toBeInTheDocument();
      expect(screen.getByText('Paracetamol')).toBeInTheDocument();
      expect(screen.getByText('GSK')).toBeInTheDocument();
      expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
      expect(screen.getByText('Pfizer')).toBeInTheDocument();
    });
  });

  it('filters inventory based on search query', async () => {
    axios.get.mockResolvedValueOnce({ data: mockInventory });

    await act(async () => {
      renderComponent();
    });

    await waitFor(() => {
      expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search by ID, name or manufacturer');
    
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'GSK' } });
    });

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.queryByText('Amoxicillin')).not.toBeInTheDocument();
    
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Amox' } });
    });

    expect(screen.queryByText('Paracetamol')).not.toBeInTheDocument();
    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
  });

  it('displays no items found when search query does not match', async () => {
    axios.get.mockResolvedValueOnce({ data: mockInventory });

    await act(async () => {
      renderComponent();
    });

    await waitFor(() => {
      expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search by ID, name or manufacturer');
    
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Unknown' } });
    });

    expect(screen.getByText('No inventory items found.')).toBeInTheDocument();
  });

  it('handles logout interaction', async () => {
    axios.get.mockResolvedValueOnce({ data: mockInventory });

    await act(async () => {
      renderComponent();
    });

    await waitFor(() => {
      expect(screen.getByText('Inventory List')).toBeInTheDocument();
    });

    const menuBtnText = screen.getByText(/fake-token/i);
    const menuBtn = menuBtnText.closest('button');
    await act(async () => {
      fireEvent.click(menuBtn);
    });

    const logoutBtn = screen.getByText('Logout');
    await act(async () => {
      fireEvent.click(logoutBtn);
    });

    expect(Storage.prototype.removeItem).toHaveBeenCalledWith('token');
    expect(window.location.href).toBe('/login');
  });

  it('handles error fetching inventory', async () => {
    axios.get.mockRejectedValueOnce({ response: { data: { error: 'Failed to fetch' } } });

    await act(async () => {
      renderComponent();
    });

    await waitFor(() => {
      expect(screen.getByText('No inventory items found.')).toBeInTheDocument();
    });
  });

  it('formats readable expiry dates and renders expired, out-of-stock, low-stock, and rate details', async () => {
    axios.get.mockResolvedValueOnce({
      data: [
        { medicine_id: 'M010', item_name: 'OldMed', manufacturer: 'ABC', sale_rate: 12.5, unit_detail: '10 Tabs / Strip', qty: 0, expiry_date: '02/20' },
        { medicine_id: 'M011', item_name: 'LowMed', manufacturer: 'XYZ', sale_rate: 30, unit: 'Bottle', qty: 5, expiry_date: '02/31' },
      ],
    });

    renderComponent();

    await screen.findByText('OldMed');
    expect(screen.getByText('Feb 2020')).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Out of Stock')).toBeInTheDocument();
    expect(screen.getByText('₹12.50')).toBeInTheDocument();
    expect(screen.getByText('10 Tabs / Strip')).toBeInTheDocument();
    expect(screen.getByText('Feb 2031')).toBeInTheDocument();
    expect(screen.getByText('Low Stock')).toBeInTheDocument();
    expect(screen.getByText('Bottle')).toBeInTheDocument();
  });
});
