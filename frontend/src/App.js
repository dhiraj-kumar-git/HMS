import React, { useState, useEffect } from 'react';
import { ChakraProvider, Box, Flex, Text, Spinner, VStack } from '@chakra-ui/react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation
} from 'react-router-dom';
import axios from 'axios';
import BASE_URL from './utils/Config';
import theme from './theme';

import SidebarComponent from './components/Sidebar';
import { MobileNavProvider } from './components/MobileNavContext';
import Login from './pages/auth/Login';
import Dashboard from './pages/dashboards/Dashboard';
import ReceptionistDashboard from './pages/dashboards/ReceptionistDashboard';
import ReceptionistRegistration from './pages/dashboards/ReceptionistRegistration';
import ReceptionistStudentRegistration from './pages/dashboards/ReceptionistStudentRegistration';
import ReceptionistStaffRegistration from './pages/dashboards/ReceptionistStaffRegistration';
import ReceptionistHistory from './pages/dashboards/ReceptionistHistory';
import DoctorSchedulePage from "./pages/staff/DoctorSchedulePage";
import ManageLeaves from './pages/dashboards/ManageLeaves';
import AdminDashboard from './pages/dashboards/AdminDashboard';
import MedicalCounterDashboard from './pages/dashboards/MedicalCounterDashboard';
import BillHistory from './pages/inventory/BillHistory';
import DoctorsDashboard from './pages/dashboards/DoctorsDashboard';
import AddMedicine from './pages/inventory/AddMedicine';
import InventoryList from './pages/inventory/InventoryList';
import LabTest from './pages/lab/LabTest';
import AllPatients from './pages/patients/AllPatients';
import ReceptionistPatientsList from './pages/dashboards/ReceptionistPatientsList';
import PatientHistory from './pages/patients/PatientHistory';
import PatientLabReports from "./pages/lab/PatientLabReports";
import UploadLabReports from "./pages/lab/UploadLabReports";

import PatientPortal from './pages/patients/PatientPortal';
import PatientRegistration from './pages/patients/PatientRegistration';
import StaffRegistration from './pages/staff/StaffRegistration';
import PatientBooking from './pages/patients/PatientBooking';

// This component is rendered within the Router so that useLocation works.
function getPageTitle(pathname) {
  if (pathname === '/login') return 'Staff Login — BITS MED-C';
  if (pathname.startsWith('/portal')) return 'Patient Portal — BITS MED-C';
  if (pathname.startsWith('/admin')) return 'Admin Dashboard — BITS MED-C';
  if (pathname.startsWith('/receptionist')) return 'Receptionist Desk — BITS MED-C';
  if (pathname.startsWith('/doctor')) return 'Doctor Console — BITS MED-C';
  if (pathname.startsWith('/lab')) return 'Lab Portal — BITS MED-C';
  if (pathname.startsWith('/medical_counter') || pathname.startsWith('/bill_history') || pathname.startsWith('/inventory') || pathname.startsWith('/add-medicine')) {
    return 'Medical Store — BITS MED-C';
  }
  return 'BITS Pilani Medical Centre — HMS';
}

function AppContent({ isLoggedIn, username, role, handleLogout, onLogin }) {
  const location = useLocation();
  useEffect(() => {
    document.title = getPageTitle(location.pathname);
  }, [location.pathname]);
  // Hide the sidebar if the user is not logged in, if the route is login, or if navigating the public portal
  const isPortalRoute = location.pathname.startsWith('/portal');
  const hideSidebar = !isLoggedIn || location.pathname === '/login' || isPortalRoute;

  return (
    <MobileNavProvider>
      <Flex
        h={!hideSidebar ? '100vh' : undefined}
        minH="100vh"
        w="100%"
        bg="bg.canvas"
        overflow={!hideSidebar ? 'hidden' : undefined}
        sx={!hideSidebar ? { '@media print': { height: 'auto', overflow: 'visible' } } : undefined}
      >
        {/* Render the sidebar only for non-admin authenticated roles (AdminDashboard mounts the unified sidebar within /admin/*) */}
        {!hideSidebar && role !== 'admin' && (
          <SidebarComponent
            isLoggedIn={isLoggedIn}
            username={username}
            role={role}
            onLogout={handleLogout}
          />
        )}

        <Box
          flex="1"
          minW={0}
          h={!hideSidebar ? '100%' : undefined}
          overflowY={!hideSidebar ? (role === 'admin' ? 'hidden' : 'auto') : 'visible'}
          overflowX="hidden"
          sx={!hideSidebar ? { '@media print': { height: 'auto', overflow: 'visible' } } : undefined}
        >
        <Routes>
          <Route
            path="/login"
            element={
              !isLoggedIn ? (
                <Login onLogin={onLogin} />
              ) : (
                <Navigate to="/dashboard" />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              isLoggedIn ? <Dashboard role={role} /> : <Navigate to="/login" />
            }
          />
          <Route
            path="/receptionist"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistDashboard />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/register-patient"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistRegistration />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/register-student"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistStudentRegistration />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/register-staff"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistStaffRegistration />
              ) : (
                <Navigate to="/login" />
              )
            }
          />

          <Route
            path="/receptionist/patient-directory"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistPatientsList />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/history"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ReceptionistHistory />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/patient-history/:id"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <PatientHistory />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route path="/schedule" element={<DoctorSchedulePage />} />
          <Route
            path="/doctor"
            element={
              isLoggedIn && role === 'doctor' ? (
                <DoctorsDashboard />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/doctor/all-patients"
            element={
              isLoggedIn && role === 'doctor' ? (
                <AllPatients />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/doctor/patient-history/:id"
            element={
              isLoggedIn && role === 'doctor' ? (
                <PatientHistory />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/schedule"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <DoctorSchedulePage />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/receptionist/leaves"
            element={
              isLoggedIn && role === 'receptionist' ? (
                <ManageLeaves />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          {/* Admin uses its own full-screen layout (with its built-in sidebar) */}
          <Route
            path="/admin/*"
            element={
              isLoggedIn && role === 'admin' ? (
                <AdminDashboard username={username} onLogout={handleLogout} />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/medical_counter"
            element={
              isLoggedIn && role === 'medical_store' ? (
                <MedicalCounterDashboard />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/bill_history"
            element={
              isLoggedIn && role === 'medical_store' ? (
                <BillHistory />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/lab"
            element={
              isLoggedIn && role === 'lab_staff' ? (
                <LabTest />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/lab/all-reports"
            element={
              isLoggedIn && role === 'lab_staff' ? (
                <PatientLabReports />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/lab/upload"
            element={
              isLoggedIn && role === 'lab_staff' ? (
                <UploadLabReports />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/add-medicine"
            element={
              isLoggedIn && role === 'medical_store' ? (
                <AddMedicine />
              ) : (
                <Navigate to="/dashboard" />
              )
            }
          />
          <Route
            path="/inventory"
            element={
              isLoggedIn && role === 'medical_store' ? (
                <InventoryList />
              ) : (
                <Navigate to="/dashboard" />
              )
            }
          />
          {/* Public Portal Routes */}
          <Route path="/portal" element={<PatientPortal />} />
          <Route path="/portal/register" element={<PatientRegistration />} />
          <Route path="/portal/staff-register" element={<StaffRegistration />} />
          <Route path="/portal/book-appointment" element={<PatientBooking />} />

          {/* Base and Catch-all routes */}
          <Route path="/" element={<Navigate to={isLoggedIn ? '/dashboard' : '/portal'} />} />
          <Route path="*" element={<Navigate to={isLoggedIn ? '/dashboard' : '/portal'} />} />

        </Routes>
      </Box>
    </Flex>
    </MobileNavProvider>
  );
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    // Set up an Axios interceptor to catch 401 Unauthorized responses globally
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          // If token is invalid or expired, clear local storage and state
          localStorage.clear();
          setIsLoggedIn(false);
          setUsername('');
          setRole('');
        }
        return Promise.reject(error);
      }
    );

    const token = localStorage.getItem('token');
    const user = localStorage.getItem('username');
    const userRole = localStorage.getItem('role');
    const session = localStorage.getItem('session_id');

    if (token && user && userRole && session) {
      setIsLoggedIn(true);
      setUsername(user);
      setRole(userRole);
    }
    setLoading(false);

    // Clean up interceptor on unmount
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  // Called from Login.js when login is successful.
  const handleLogin = (user, userRole, _session) => {
    setIsLoggedIn(true);
    setUsername(user);
    setRole(userRole);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const token = localStorage.getItem('token');
      const session_id = localStorage.getItem('session_id');
      if (!token || !session_id) return;

      await axios.post(
        `${BASE_URL}/logout`,
        { session_id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      localStorage.clear();
      setIsLoggedIn(false);
      setUsername('');
      setRole('');
    } catch (err) {
      console.error('Logout failed:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (loading || isLoggingOut) {
    return (
      <ChakraProvider theme={theme}>
        <Flex minH="100vh" align="center" justify="center" bg="bg.canvas">
          <VStack textAlign="center" spacing={4}>
             <Spinner size="xl" color="brand.600" thickness="4px" speed="0.65s" />
             <Text fontSize="xl" fontWeight="medium" color="gray.600">
               {isLoggingOut ? "Logging out safely..." : "Loading system..."}
             </Text>
          </VStack>
        </Flex>
      </ChakraProvider>
    );
  }

  return (
    <ChakraProvider theme={theme}>
      <Router>
        <AppContent
          isLoggedIn={isLoggedIn}
          username={username}
          role={role}
          handleLogout={handleLogout}
          onLogin={handleLogin}
        />
      </Router>
    </ChakraProvider>
  );
}

export default App;
