import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Heading,
  Flex,
  Input,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useToast,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Badge,
  Text,
  FormControl,
  FormLabel,
} from '@chakra-ui/react';
import { FiTrash2, FiPlus, FiEdit, FiRefreshCw, FiUsers, FiUserCheck, FiShield } from 'react-icons/fi';
import axios from 'axios';
import CryptoJS from 'crypto-js';
import BASE_URL from '../../utils/Config';
import { SectionCard, StatStrip, ToolbarBand } from '../../components/ui';
import { useNavigate } from 'react-router-dom';

export default function UsersList() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const toast = useToast();
  const navigate = useNavigate();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const currentUsername = localStorage.getItem('username');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const usersPerPage = 10;

  const fetchUsers = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${BASE_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(data);
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not load users', status: 'error', duration: 3000, isClosable: true });
    }
  }, [toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDelete = async (username) => {
    if (username && currentUsername && username === currentUsername) {
      toast({ title: 'You cannot delete your own account.', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    if (!window.confirm(`Delete user "${username}"?`)) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${BASE_URL}/delete_user/${username}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast({ title: 'User deleted', status: 'success', duration: 2000, isClosable: true });
      fetchUsers();
    } catch (err) {
      console.error(err);
      toast({
        title: 'Error deleting user',
        description: err.response?.data?.error,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleOpenPasswordModal = (user) => {
    setSelectedUser(user);
    setNewPassword('');
    onOpen();
  };

  const handleChangePassword = async () => {
    if (!newPassword.trim()) {
      toast({ title: 'Password cannot be empty', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const hashedPassword = CryptoJS.SHA256(newPassword).toString(CryptoJS.enc.Hex);
      await axios.put(
        `${BASE_URL}/update_password/${selectedUser.username}`,
        { new_password: hashedPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast({ title: 'Password updated successfully', status: 'success', duration: 3000, isClosable: true });
      onClose();
    } catch (err) {
      console.error(err);
      toast({ title: 'Failed to update password', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.ceil(filtered.length / usersPerPage);
  const indexOfLast = currentPage * usersPerPage;
  const indexOfFirst = indexOfLast - usersPerPage;
  const currentUsers = filtered.slice(indexOfFirst, indexOfLast);

  const doctorCount = users.filter(u => u.role === 'doctor').length;
  const staffCount = users.filter(u => u.role !== 'doctor' && u.role !== 'admin').length;

  return (
    <SectionCard maxW="1360px" w="full" mx="auto" p={{ base: 4, md: 6 }}>
      <Flex mb={4} align="center" justify="space-between" flexWrap="wrap" gap={3}>
        <Flex align="center">
          <Heading size="md" color="brand.800" mr="2">Users List</Heading>
          <IconButton
            aria-label="Refresh list"
            icon={<FiRefreshCw />}
            size="sm"
            variant="ghost"
            onClick={fetchUsers}
          />
        </Flex>
        <Button
          leftIcon={<FiPlus />}
          colorScheme="brand"
          size="sm"
          onClick={() => navigate('/admin/create-user')}
        >
          Add User
        </Button>
      </Flex>

      <StatStrip
        mb={4}
        columns={{ base: 2, md: 3 }}
        items={[
          { label: 'Total Accounts', value: users.length, icon: FiUsers, accent: 'brand' },
          { label: 'Doctors', value: doctorCount, icon: FiUserCheck, accent: 'green' },
          { label: 'Staff & Admin', value: staffCount + users.filter(u => u.role === 'admin').length, icon: FiShield, accent: 'bitsGold' },
        ]}
      />

      <ToolbarBand>
        <Input
          id="users-search-input"
          name="search"
          aria-label="Search users by username or role"
          placeholder="Search by username or role..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          maxW={{ base: '100%', md: '380px' }}
        />
        <Text fontSize="xs" color="gray.500" fontWeight="medium">
          Showing {currentUsers.length} of {filtered.length} users
        </Text>
      </ToolbarBand>

      <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="xl" bg="white">
        <Table variant="simple" size="sm">
          <Thead>
            <Tr>
              <Th>Username</Th>
              <Th>Role</Th>
              <Th>Department</Th>
              <Th textAlign="right">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentUsers.map(user => {
              const isSelf = Boolean(currentUsername && user.username === currentUsername);
              return (
              <Tr key={user.username} _hover={{ bg: 'gray.50' }}>
                <Td>
                  {user.username}
                  {isSelf && (
                    <Badge ml={2} colorScheme="blue" fontSize="9px">
                      You
                    </Badge>
                  )}
                </Td>
                <Td>
                  <Badge
                    fontSize="10px"
                    colorScheme={
                      user.role === 'admin' ? 'red' :
                        user.role === 'doctor' ? 'green' :
                          user.role === 'receptionist' ? 'purple' :
                            user.role === 'medical_store' ? 'yellow' : 'blue'
                    }
                  >
                    {user.role.replace('_', ' ')}
                  </Badge>
                </Td>
                <Td>{user.department || '-'}</Td>
                <Td textAlign="right">
                  <IconButton
                    icon={<FiEdit />}
                    colorScheme="blue"
                    variant="ghost"
                    size="sm"
                    aria-label="Change password"
                    onClick={() => handleOpenPasswordModal(user)}
                    mr="2"
                  />
                  <IconButton
                    icon={<FiTrash2 />}
                    colorScheme="red"
                    variant="ghost"
                    size="sm"
                    aria-label={isSelf ? 'Cannot delete own account' : 'Delete user'}
                    title={isSelf ? 'You cannot delete your own account' : 'Delete user'}
                    isDisabled={isSelf}
                    onClick={() => handleDelete(user.username)}
                  />
                </Td>
              </Tr>
              );
            })}
            {currentUsers.length === 0 && (
              <Tr>
                <Td colSpan={4} textAlign="center" py="6" color="gray.400">
                  No users found.
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <Flex justify="center" mt="8" align="center" gap="5">
          <Button
            size="sm"
            variant="outline"
            colorScheme="blue"
            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            isDisabled={currentPage === 1}
          >
            Previous
          </Button>
          <Text fontSize="sm" fontWeight="semibold" color="gray.600">
            Page {currentPage} of {totalPages}
          </Text>
          <Button
            size="sm"
            variant="outline"
            colorScheme="blue"
            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
            isDisabled={currentPage === totalPages}
          >
            Next
          </Button>
        </Flex>
      )}

      {/* Password Modal */}
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent
          as="form"
          onSubmit={(e) => {
            e.preventDefault();
            handleChangePassword();
          }}
        >
          <ModalHeader>Change Password for {selectedUser?.username}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={selectedUser?.username || ''}
              readOnly
              aria-hidden="true"
              tabIndex={-1}
              style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
            />
            <FormControl id="users-new-password">
              <FormLabel fontSize="sm">New Password</FormLabel>
              <Input
                id="users-new-password"
                name="new_password"
                type="password"
                autoComplete="new-password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                bg="gray.50"
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" colorScheme="brand">
              Update Password
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SectionCard>
  );
}
