import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Box, Flex } from '@chakra-ui/react';

import CreateUser from '../auth/CreateUser';
import UsersList from '../staff/UsersList';
import SidebarComponent from '../../components/Sidebar';
import AppHeader from '../../components/AppHeader';
import { MobileNavProvider } from '../../components/MobileNavContext';
import PatientsList from '../patients/PatientsList';
import DoctorSchedulePage from '../staff/DoctorSchedulePage';
import ManageSchedule from '../staff/ManageSchedule';
import BulkRegistration from '../patients/BulkRegistration';
import AdminAppointments from '../admin/AdminAppointments';
import AdminReports from '../admin/AdminReports';
import AdminBilling from '../admin/AdminBilling';
import DashboardOverview from '../admin/DashboardOverview';
import { clearLabViewUnlock } from '../../utils/labViewAccess';

export default function AdminDashboard({ username = 'Dr. Doctor Name', onLogout }) {
  const navigate = useNavigate();

  return (
    <MobileNavProvider>
      <Flex
        w="100%"
        h="100vh"
        bg="bg.canvas"
        overflow="hidden"
        sx={{ '@media print': { height: 'auto', overflow: 'visible' } }}
      >
        <SidebarComponent isLoggedIn role="admin" onLogout={onLogout} />

        <Flex
          direction="column"
          flex="1"
          minW={0}
          h="100%"
          overflow="hidden"
          sx={{ '@media print': { height: 'auto', overflow: 'visible' } }}
        >
          <AppHeader
            title="Admin Dashboard"
            username={username}
            guideUrl="/guides/admin.html"
            onLogout={() => {
              clearLabViewUnlock();
              if (onLogout) onLogout();
              navigate('/login');
            }}
          />

          <Box
            as="main"
            flex="1"
            p={{ base: 4, md: 6 }}
            overflowY="auto"
            sx={{ '@media print': { overflow: 'visible' } }}
          >
            <Routes>
              <Route path="/" element={<DashboardOverview />} />
              <Route path="create-user" element={<CreateUser />} />
              <Route path="users-list" element={<UsersList />} />
              <Route path="patients-list" element={<PatientsList />} />
              <Route path="bulk-registration" element={<BulkRegistration />} />
              <Route path="manage-schedule" element={<ManageSchedule />} />
              <Route path="schedule" element={<DoctorSchedulePage />} />
              <Route path="appointments" element={<AdminAppointments />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="billing" element={<AdminBilling />} />
              <Route path="*" element={<Navigate to="" />} />
            </Routes>
          </Box>
        </Flex>
      </Flex>
    </MobileNavProvider>
  );
}
