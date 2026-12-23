import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { BrowserRouter } from 'react-router-dom';
import SidebarComponent from './Sidebar';

describe('SidebarComponent', () => {
  const renderSidebar = (props) => {
    return render(
      <ChakraProvider>
        <BrowserRouter>
          <SidebarComponent {...props} />
        </BrowserRouter>
      </ChakraProvider>
    );
  };

  it('renders brand header without nav links if not logged in', () => {
    renderSidebar({ isLoggedIn: false, role: 'admin' });
    expect(screen.getByText('BITS MED-C')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('renders full admin navigation items when role is admin', () => {
    renderSidebar({ isLoggedIn: true, role: 'admin' });
    expect(screen.getByText('BITS MED-C')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Create User')).toBeInTheDocument();
    expect(screen.getByText('Users List')).toBeInTheDocument();
    expect(screen.getByText('Appointments')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Billing')).toBeInTheDocument();
  });

  it('toggles collapsed sidebar state cleanly', () => {
    renderSidebar({ isLoggedIn: true, role: 'doctor' });
    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Collapse sidebar'));
    expect(screen.queryByText('Doctor Dashboard')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Expand sidebar'));
    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();
  });

  it('renders medical store links when role is medical_store', () => {
    renderSidebar({ isLoggedIn: true, role: 'medical_store' });
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Bill History')).toBeInTheDocument();
    expect(screen.getByText('Add Medicine')).toBeInTheDocument();
    expect(screen.getByText('Inventory')).toBeInTheDocument();
    
    // Ensure admin links aren't there
    expect(screen.queryByText('Create User')).not.toBeInTheDocument();
  });

  it('renders doctor links when role is doctor', () => {
    renderSidebar({ isLoggedIn: true, role: 'doctor' });
    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Patient Visit History')).toBeInTheDocument();

    // Ensure medical store links aren't there
    expect(screen.queryByText('Add Medicine')).not.toBeInTheDocument();
  });

  it('renders lab_staff links when role is lab_staff', () => {
    renderSidebar({ isLoggedIn: true, role: 'lab_staff' });
    expect(screen.getByText('Lab Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Patient Lab Reports')).toBeInTheDocument();
  });

  it('renders receptionist links when role is receptionist', () => {
    renderSidebar({ isLoggedIn: true, role: 'receptionist' });
    expect(screen.getByText('Booked Appointments')).toBeInTheDocument();
    expect(screen.getByText('Appointment History')).toBeInTheDocument();
    expect(screen.getByText('Register Patient')).toBeInTheDocument();
    expect(screen.getByText('Patient Directory')).toBeInTheDocument();
    expect(screen.getAllByText('Visiting Doctor Schedule')[0]).toBeInTheDocument();
  });
});
