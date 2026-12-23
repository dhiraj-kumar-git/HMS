import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Image,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerBody,
} from '@chakra-ui/react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiHome,
  FiUserPlus,
  FiUsers,
  FiCalendar,
  FiFileText,
  FiList,
  FiClock,
  FiPackage,
  FiPlusCircle,
  FiUserX,
  FiCreditCard,
  FiUploadCloud,
} from 'react-icons/fi';
import bitsLogo from '../assets/bits-logo.png';
import { useMobileNav } from './MobileNavContext';

const ROLE_NAV_ITEMS = {
  admin: [
    { icon: FiHome, label: 'Dashboard', to: '/admin' },
    { icon: FiUserPlus, label: 'Create User', to: '/admin/create-user' },
    { icon: FiUsers, label: 'Users List', to: '/admin/users-list' },
    { icon: FiUsers, label: 'Patients List', to: '/admin/patients-list' },
    { icon: FiUploadCloud, label: 'Bulk Registration', to: '/admin/bulk-registration' },
    { icon: FiCalendar, label: 'Manage Schedules', to: '/admin/manage-schedule' },
    { icon: FiClock, label: 'Visiting Doctor Schedule', to: '/admin/schedule' },
    { icon: FiList, label: 'Appointments', to: '/admin/appointments' },
    { icon: FiFileText, label: 'Reports', to: '/admin/reports' },
    { icon: FiCreditCard, label: 'Billing', to: '/admin/billing' },
  ],
  medical_store: [
    { icon: FiHome, label: 'Dashboard', to: '/medical_counter' },
    { icon: FiFileText, label: 'Bill History', to: '/bill_history' },
    { icon: FiPlusCircle, label: 'Add Medicine', to: '/add-medicine' },
    { icon: FiPackage, label: 'Inventory', to: '/inventory' },
  ],
  doctor: [
    { icon: FiHome, label: 'Doctor Dashboard', to: '/doctor' },
    { icon: FiUsers, label: 'Patient Visit History', to: '/doctor/all-patients' },
  ],
  lab_staff: [
    { icon: FiHome, label: 'Lab Dashboard', to: '/lab' },
    { icon: FiFileText, label: 'Patient Lab Reports', to: '/lab/all-reports' },
  ],
  receptionist: [
    { icon: FiList, label: 'Booked Appointments', to: '/receptionist' },
    { icon: FiClock, label: 'Appointment History', to: '/receptionist/history' },
    { icon: FiUserPlus, label: 'Register Patient', to: '/receptionist/register-patient' },
    { icon: FiUsers, label: 'Patient Directory', to: '/receptionist/patient-directory' },
    { icon: FiCalendar, label: 'Visiting Doctor Schedule', to: '/receptionist/schedule' },
    { icon: FiUserX, label: 'Manage Doctor Leaves', to: '/receptionist/leaves' },
  ],
};

const SidebarItem = ({ icon, label, to, collapsed, onNavigate }) => (
  <NavLink to={to} end style={{ textDecoration: 'none' }} onClick={onNavigate}>
    {({ isActive }) => (
      <Flex
        align="center"
        justify={collapsed ? 'center' : 'flex-start'}
        px={collapsed ? 2 : 3.5}
        py={2.5}
        mx={2.5}
        my={1}
        borderRadius="lg"
        bg={isActive ? 'brand.600' : 'transparent'}
        color={isActive ? 'white' : 'whiteAlpha.900'}
        boxShadow={isActive ? 'sm' : 'none'}
        cursor="pointer"
        _hover={{ bg: isActive ? 'brand.600' : 'whiteAlpha.200', color: 'white' }}
        transition="all 0.15s ease"
        title={collapsed ? label : undefined}
      >
        <Box as={icon} mr={collapsed ? 0 : 3} fontSize="17px" flexShrink={0} />
        {!collapsed && (
          <Text
            fontSize="sm"
            fontWeight={isActive ? 'semibold' : 'medium'}
            whiteSpace="nowrap"
            overflow="hidden"
            textOverflow="ellipsis"
          >
            {label}
          </Text>
        )}
      </Flex>
    )}
  </NavLink>
);

function SidebarBrandHeader({ collapsed }) {
  return (
    <Box
      h="60px"
      px={collapsed ? 2 : 4}
      mb={3}
      borderBottom="1px solid"
      borderBottomColor="whiteAlpha.200"
    >
      <Flex align="center" justify={collapsed ? 'center' : 'flex-start'} h="100%">
        <Flex
          align="center"
          justify="center"
          bg="white"
          p="3px"
          borderRadius="full"
          boxShadow="xs"
          mr={collapsed ? 0 : 3}
          flexShrink={0}
        >
          <Image src={bitsLogo} alt="BITS Pilani" boxSize="28px" objectFit="contain" />
        </Flex>
        {!collapsed && (
          <Box lineHeight="1.15">
            <Text fontSize="md" fontWeight="extrabold" whiteSpace="nowrap" color="white" letterSpacing="tight">
              BITS MED-C
            </Text>
            <Text fontSize="11px" fontWeight="medium" color="brand.200" whiteSpace="nowrap">
              Medical Centre
            </Text>
          </Box>
        )}
      </Flex>
    </Box>
  );
}

function SidebarNavList({ isLoggedIn, role, collapsed, onNavigate }) {
  if (!isLoggedIn) return null;
  const items = ROLE_NAV_ITEMS[role] || [];
  return (
    <Box as="nav" aria-label="Primary navigation">
      {items.map((item) => (
        <SidebarItem
          key={item.to}
          icon={item.icon}
          label={item.label}
          to={item.to}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ))}
    </Box>
  );
}

function SidebarComponent({ isLoggedIn, _username, role, _onLogout }) {
  const [collapsed, setCollapsed] = useState(false);
  const mobileNav = useMobileNav();

  const toggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  return (
    <>
      <Box
        className="no-print"
        w={collapsed ? '72px' : { md: '248px' }}
        bg="brand.800"
        color="white"
        borderRight="1px solid"
        borderColor="brand.900"
        position="sticky"
        top="0"
        h="100vh"
        display={{ base: 'none', md: 'flex' }}
        flexDirection="column"
        flexShrink={0}
        transition="width 0.2s ease-in-out"
        zIndex="10"
      >
        <Box flex="1" overflowY="auto" pb={4}>
          <SidebarBrandHeader collapsed={collapsed} />
          <SidebarNavList isLoggedIn={isLoggedIn} role={role} collapsed={collapsed} />
        </Box>

        <Flex
          as="button"
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          h="48px"
          bg="brand.900"
          color="brand.100"
          borderTop="1px solid"
          borderColor="whiteAlpha.200"
          align="center"
          justify={collapsed ? 'center' : 'flex-end'}
          px="4"
          cursor="pointer"
          _hover={{ bg: 'brand.700', color: 'white' }}
          onClick={toggleCollapse}
          transition="background-color 0.15s"
        >
          {collapsed ? <FiChevronRight size={20} /> : <FiChevronLeft size={20} />}
        </Flex>
      </Box>

      {mobileNav && (
        <Drawer isOpen={mobileNav.isOpen} placement="left" onClose={mobileNav.onClose} size="xs">
          <DrawerOverlay />
          <DrawerContent className="no-print" bg="brand.800" color="white">
            <DrawerCloseButton top="16px" color="white" />
            <DrawerBody p={0}>
              <SidebarBrandHeader collapsed={false} />
              <SidebarNavList
                isLoggedIn={isLoggedIn}
                role={role}
                collapsed={false}
                onNavigate={mobileNav.onClose}
              />
            </DrawerBody>
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}

export default SidebarComponent;
