import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import PatientPortal from './PatientPortal';
import axios from 'axios';

jest.mock('axios');

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

describe('PatientPortal Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  const renderComponent = () => {
    return render(
      <ChakraProvider>
        <PatientPortal />
      </ChakraProvider>
    );
  };

  it('renders correctly', async () => {
    renderComponent();
    expect(screen.getByText('Welcome to BITS Medical Center Patient Portal')).toBeInTheDocument();
    expect(screen.getByText('Book an Appointment')).toBeInTheDocument();
    await screen.findByText('Medical Center Information Board');
  });

  it('navigates to book appointment page when Login to Patient Portal is clicked', async () => {
    renderComponent();
    await screen.findByText('Medical Center Information Board');
    fireEvent.click(screen.getByText('Login to Patient Portal'));
    expect(mockNavigate).toHaveBeenCalledWith('/portal/book-appointment');
  });

  it('navigates to login page when Clinic Staff Login is clicked', async () => {
    renderComponent();
    await screen.findByText('Medical Center Information Board');
    fireEvent.click(screen.getByText('Clinic Staff Login'));
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('reconciles live public doctors into Doctor Roster and excludes demo accounts', async () => {
    axios.get.mockResolvedValueOnce({
      data: [
        {
          username: 'dr_new_cardio',
          display_name: 'Dr. Asha Mehta',
          department: 'Cardiology',
          schedule: [{ duty_days: ['Monday'], start_time: '10:00 AM', end_time: '12:00 PM' }],
        },
        {
          username: 'demo_doctor1',
          display_name: 'Demo Doctor',
          department: 'General',
          schedule: [{ duty_days: ['Monday'], start_time: '09:00 AM', end_time: '10:00 AM' }],
        },
      ],
    });

    renderComponent();
    fireEvent.click(await screen.findByRole('tab', { name: 'Doctor Roster' }));

    expect(await screen.findByText('Dr. Asha Mehta')).toBeInTheDocument();
    expect(screen.getByText('Cardiology')).toBeInTheDocument();
    expect(screen.queryByText('Demo Doctor')).not.toBeInTheDocument();
  });
});
