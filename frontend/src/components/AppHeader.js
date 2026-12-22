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
} from '@chakra-ui/react';
import { FiLogOut, FiBookOpen } from 'react-icons/fi';
import axios from 'axios';
import BASE_URL from '../utils/Config';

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
  sticky = false,
  avatarSize = 'sm',
  buttonSize,
  px = 4,
  borderBottom = false,
}) {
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
      position={sticky ? 'sticky' : 'relative'}
      top={sticky ? '0' : undefined}
      zIndex={sticky ? 1000 : undefined}
      w="100%"
      h="64px"
      bg="white"
      boxShadow="sm"
      borderBottom={borderBottom ? '1px solid' : undefined}
      borderColor={borderBottom ? 'gray.200' : undefined}
      align="center"
      px={px}
      justify={title ? 'space-between' : 'flex-end'}
      flexShrink={0}
    >
      {title && (
        <Heading size="md" color="blue.800">
          {title}
        </Heading>
      )}
      <HStack spacing={4}>
        <Menu>
          <MenuButton
            as={Button}
            variant="ghost"
            size={buttonSize}
            rightIcon={<Avatar size={avatarSize} name={formatAvatarName(rawName)} />}
          >
            <Text fontWeight="medium" fontSize={buttonSize === 'sm' ? 'sm' : undefined}>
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
