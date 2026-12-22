import React from 'react';
import {
  Flex,
  Heading,
  Text,
  HStack,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Button,
  Avatar,
  IconButton,
} from '@chakra-ui/react';
import { FiLogOut, FiBookOpen, FiMenu } from 'react-icons/fi';
import axios from 'axios';
import BASE_URL from '../utils/Config';
import { useMobileNav } from './MobileNavContext';

export const formatAvatarName = (name) => {
  if (!name) return 'User';
  return String(name)
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .replace(/_/g, ' ')
    .trim() || 'User';
};

export const formatStaffName = (name) => {
  if (!name) return 'User';
  return String(name).replace(/_/g, ' ');
};

export async function performAppLogout({ onBeforeRedirect } = {}) {
  try {
    const token = localStorage.getItem('token');
    const session_id = localStorage.getItem('session_id');
    if (token && session_id) {
      await axios.post(
        `${BASE_URL}/logout`,
        { session_id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    }
  } catch (err) {
    console.error('Logout failed:', err);
  } finally {
    if (onBeforeRedirect) onBeforeRedirect();
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('display_name');
    localStorage.removeItem('role');
    localStorage.removeItem('session_id');
    window.location.href = '/login';
  }
}

export default function AppHeader({
  title = '',
  username,
  displayName,
  onLogout,
  guideUrl,
  showWelcome = true,
  sticky = true,
  avatarSize = 'sm',
  buttonSize = 'sm',
  px = { base: 4, md: 6 },
  borderBottom = true,
}) {
  const mobileNav = useMobileNav();
  const rawName =
    displayName ||
    username ||
    localStorage.getItem('display_name') ||
    localStorage.getItem('username') ||
    'User';
  const labelText = showWelcome ? `Welcome, ${rawName}` : rawName;
  const handleLogout = onLogout || (() => performAppLogout());

  return (
    <Flex
      as="header"
      className="no-print"
      position={sticky ? 'sticky' : 'relative'}
      top={sticky ? '0' : undefined}
      zIndex={sticky ? 900 : undefined}
      w="100%"
      h="64px"
      bg="white"
      boxShadow="xs"
      borderBottom={borderBottom ? '1px solid' : undefined}
      borderColor={borderBottom ? 'gray.200' : undefined}
      align="center"
      px={px}
      justify="space-between"
      flexShrink={0}
      gap={3}
    >
      <HStack spacing={3} minW={0}>
        {mobileNav && (
          <IconButton
            aria-label="Open navigation menu"
            icon={<FiMenu size={18} />}
            variant="ghost"
            size="sm"
            color="brand.700"
            display={{ base: 'inline-flex', md: 'none' }}
            onClick={mobileNav.onOpen}
          />
        )}
        {title && (
          <Heading size="md" color="brand.800" fontWeight="bold" noOfLines={1}>
            {title}
          </Heading>
        )}
      </HStack>

      <HStack spacing={3} flexShrink={0}>
        <Menu>
          <MenuButton
            as={Button}
            variant="ghost"
            size={buttonSize}
            px={2}
            rightIcon={
              <Avatar
                size={avatarSize}
                name={formatAvatarName(rawName)}
                bg="brand.600"
                color="white"
              />
            }
            _hover={{ bg: 'brand.50' }}
          >
            <Text fontWeight="medium" fontSize="sm" color="gray.700">
              {labelText}
            </Text>
          </MenuButton>
          <MenuList>
            {guideUrl && (
              <MenuItem
                icon={<FiBookOpen size={16} />}
                onClick={() => window.open(guideUrl, '_blank', 'noopener,noreferrer')}
              >
                User Guide
              </MenuItem>
            )}
            <MenuItem icon={<FiLogOut size={16} />} onClick={handleLogout}>
              Logout
            </MenuItem>
          </MenuList>
        </Menu>
      </HStack>
    </Flex>
  );
}
