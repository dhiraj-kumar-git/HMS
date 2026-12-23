import React, { useEffect, useState, useCallback } from 'react';
import { 
  Box, 
  Heading, 
  Table, 
  Thead, 
  Tbody, 
  Tr, 
  Th, 
  Td, 
  Spinner, 
  useToast,
  Flex,
  Input,
  InputGroup,
  InputLeftElement,
  Badge,
  Text,
} from '@chakra-ui/react';
import { FiSearch, FiPackage, FiAlertTriangle, FiAlertCircle } from 'react-icons/fi';
import axios from 'axios';
import BASE_URL from '../../utils/Config';
import AppHeader, { formatStaffName } from '../../components/AppHeader';
import { PageContainer, SectionCard, StatStrip, ToolbarBand } from '../../components/ui';
import { toTitleCase } from '../../utils/utils';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseExpiryInfo(raw) {
  if (!raw) return { label: '—', date: null };
  const s = String(raw).trim();
  const slashMatch = s.match(/^(\d{1,2})\/(\d{2,4})$/);
  if (slashMatch) {
    const month = parseInt(slashMatch[1], 10);
    let year = parseInt(slashMatch[2], 10);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12) {
      return {
        label: `${MONTHS[month - 1]} ${year}`,
        date: new Date(year, month, 0, 23, 59, 59),
      };
    }
  }
  const isoMatch = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = isoMatch[3] ? parseInt(isoMatch[3], 10) : null;
    if (month >= 1 && month <= 12) {
      const date = day ? new Date(year, month - 1, day, 23, 59, 59) : new Date(year, month, 0, 23, 59, 59);
      const label = day ? `${String(day).padStart(2, '0')} ${MONTHS[month - 1]} ${year}` : `${MONTHS[month - 1]} ${year}`;
      return { label, date };
    }
  }
  return { label: s, date: null };
}

function getExpiryStatus(date) {
  if (!date || isNaN(date.getTime())) return null;
  const now = new Date();
  if (date < now) return { text: 'Expired', color: 'red' };
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  if (date.getTime() - now.getTime() <= ninetyDaysMs) return { text: 'Expiring Soon', color: 'orange' };
  return null;
}

function InventoryList() {
  const [inventory, setInventory] = useState([]);
  const [filteredInventory, setFilteredInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const toast = useToast();
  const loginUsername = localStorage.getItem('username') || 'User';

  // Default logout function similar to AllPatients.js
  const defaultLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    window.location.href = '/login';
  };

  const fetchInventory = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${BASE_URL}/inventory`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setInventory(response.data);
      setFilteredInventory(response.data);
      setLoading(false);
    } catch (error) {
      toast({
        title: 'Error fetching inventory',
        description: error.response?.data?.error || 'An error occurred',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // Only filter using the search query (by Medicine ID, Item Name, or Manufacturer)
  useEffect(() => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const filtered = inventory.filter(item =>
        (item.medicine_id && item.medicine_id.toString().toLowerCase().includes(q)) ||
        (item.item_name && item.item_name.toLowerCase().includes(q)) ||
        (item.manufacturer && item.manufacturer.toLowerCase().includes(q))
      );
      setFilteredInventory(filtered);
    } else {
      setFilteredInventory(inventory);
    }
  }, [searchQuery, inventory]);

  if (loading) {
    return (
      <Box textAlign="center" mt={10}>
        <Spinner size="xl" />
      </Box>
    );
  }

  const lowStockCount = inventory.filter(i => { const q = Number(i.qty ?? 0); return q > 0 && q <= 10; }).length;
  const outOfStockCount = inventory.filter(i => Number(i.qty ?? 0) <= 0).length;

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader
        title="Medical Store - Inventory"
        username={formatStaffName(loginUsername)}
        displayName={toTitleCase(formatStaffName(loginUsername))}
        onLogout={defaultLogout}
        guideUrl="/guides/medical-store.html"
      />

      <PageContainer maxW="1360px">
        <SectionCard>
          <Heading fontSize="xl" mb={4} color="brand.800">
            Inventory List
          </Heading>

          <StatStrip
            mb={4}
            columns={{ base: 2, md: 3 }}
            items={[
              { label: 'Total Stock Items', value: inventory.length, icon: FiPackage, accent: 'brand' },
              { label: 'Low Stock (<= 10)', value: lowStockCount, icon: FiAlertTriangle, accent: 'orange' },
              { label: 'Out of Stock Items', value: outOfStockCount, icon: FiAlertCircle, accent: 'red' },
            ]}
          />

          {/* Search Bar */}
          <ToolbarBand>
            <InputGroup size="sm" maxW={{ base: '100%', md: '360px' }}>
              <InputLeftElement pointerEvents="none">
                <FiSearch color="gray" />
              </InputLeftElement>
              <Input
                placeholder="Search by ID, name or manufacturer"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </InputGroup>
            <Text fontSize="xs" color="gray.600" fontWeight="medium">
              Showing {filteredInventory.length} of {inventory.length} items
            </Text>
          </ToolbarBand>

          {/* Inventory Table */}
          <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="xl" bg="white">
            <Table variant="simple" size="sm">
              <Thead>
                <Tr>
                  <Th>Medicine ID</Th>
                  <Th>Item Name</Th>
                  <Th>Manufacturer</Th>
                  <Th>Sale Rate (₹)</Th>
                  <Th>Quantity</Th>
                  <Th>Expiry Date</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredInventory.map((item, index) => {
                  const qtyNum = Number(item.qty ?? 0);
                  const expiry = parseExpiryInfo(item.expiry_date);
                  const expiryBadge = getExpiryStatus(expiry.date);
                  const unitNote = item.unit_detail || item.unit || 'per unit';

                  return (
                  <Tr key={item.medicine_id || index} _hover={{ bg: "gray.50" }}>
                    <Td>{item.medicine_id}</Td>
                    <Td fontWeight="medium">{item.item_name}</Td>
                    <Td>{item.manufacturer}</Td>
                    <Td>
                      <Text fontWeight="semibold">
                        {item.sale_rate !== undefined && item.sale_rate !== null && item.sale_rate !== ''
                          ? `₹${Number(item.sale_rate).toFixed(2)}`
                          : '—'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">{unitNote}</Text>
                    </Td>
                    <Td>
                      <Flex align="center" gap={2} wrap="wrap">
                        <Text>{item.qty}</Text>
                        {qtyNum <= 0 && (
                          <Badge colorScheme="red" fontSize="10px">Out of Stock</Badge>
                        )}
                        {qtyNum > 0 && qtyNum <= 10 && (
                          <Badge colorScheme="orange" fontSize="10px">Low Stock</Badge>
                        )}
                      </Flex>
                    </Td>
                    <Td>
                      <Flex align="center" gap={2} wrap="wrap">
                        <Text>{expiry.label}</Text>
                        {expiryBadge && (
                          <Badge colorScheme={expiryBadge.color} fontSize="10px">{expiryBadge.text}</Badge>
                        )}
                      </Flex>
                    </Td>
                  </Tr>
                  );
                })}
                {filteredInventory.length === 0 && (
                  <Tr>
                    <Td colSpan={6} textAlign="center">
                      No inventory items found.
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </SectionCard>
      </PageContainer>
    </Flex>
  );
}

export default InventoryList;
