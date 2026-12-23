import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Heading,
  Flex,
  Input,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  HStack,
  Text,
  Badge,
  useToast,
  useDisclosure,
  Icon,
  IconButton,
  Spinner
} from '@chakra-ui/react';
import { FiRefreshCw, FiChevronDown, FiHelpCircle, FiChevronRight, FiUsers, FiActivity, FiUserCheck } from 'react-icons/fi';
import { Select } from '@chakra-ui/react';
import axios from 'axios';
import BASE_URL from '../../utils/Config';
import StatusGuideModal from '../../components/StatusGuideModal';
import { SectionCard, StatStrip, ToolbarBand } from '../../components/ui';
import { formatDateTimeIST, toTitleCase, formatReceptionistDateTime } from '../../utils/utils';

export default function PatientsList() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const userRole = localStorage.getItem('role');
  const toast = useToast();
  const { isOpen: isGuideOpen, onOpen: onGuideOpen, onClose: onGuideClose } = useDisclosure();
  

  // --- Pagination state ---
  const [currentPage, setCurrentPage] = useState(1);
  const patientsPerPage = 10;

  // --- Expandable rows state ---
  const [expandedRows, setExpandedRows] = useState(new Set());

  const toggleRow = (id) => {
    const newSet = new Set(expandedRows);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setExpandedRows(newSet);
  };

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${BASE_URL}/patients`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Sort patients by institute_id alphabetically
      const sortedData = data.sort((a, b) => {
        const idA = (a.institute_id || "").toString().toLowerCase();
        const idB = (b.institute_id || "").toString().toLowerCase();
        return idA.localeCompare(idB);
      });

      setPatients(sortedData);
    } catch (err) {
      console.error(err);
      toast({ title: 'Error loading patients', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  const uniqueDoctors = Array.from(new Set(patients.map(p => p.doctor_name).filter(Boolean))).sort();

  // Filter by institute_id, name, or contact_no, and doctor
  const filtered = patients.filter(p => {
    const matchesSearch = (p.institute_id && p.institute_id.toString().toLowerCase().includes(search.toLowerCase())) ||
      (p.name && p.name.toLowerCase().includes(search.toLowerCase())) ||
      (p.contact_no && p.contact_no.includes(search));
    const matchesDoctor = doctorFilter ? p.doctor_name === doctorFilter : true;
    return matchesSearch && matchesDoctor;
  });

  // Pagination logic
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.ceil(filtered.length / patientsPerPage);
  const indexOfLast = currentPage * patientsPerPage;
  const indexOfFirst = indexOfLast - patientsPerPage;
  const currentPatients = filtered.slice(indexOfFirst, indexOfLast);

  const activeVisitCount = patients.filter(p => p.workflow_status && p.workflow_status !== 'completed' && p.workflow_status !== 'inactive' && p.workflow_status !== 'none').length;

  return (
    <SectionCard maxW="1360px" w="full" mx="auto" p={{ base: 4, md: 6 }}>
      {/* Header Row */}
      <Flex mb={4} align="center" justify="space-between" flexWrap="wrap" gap={3}>
        <Flex align="center">
          <Heading size="md" color="brand.800" mr={2}>Patients List</Heading>
          <IconButton
            aria-label="Refresh list"
            icon={<FiRefreshCw />}
            size="sm"
            variant="ghost"
            onClick={fetchPatients}
          />
        </Flex>
        <HStack spacing={3}>
          <Button
            leftIcon={<FiHelpCircle />}
            variant="outline"
            colorScheme="brand"
            size="sm"
            onClick={onGuideOpen}
          >
            Status Guide
          </Button>
        </HStack>
      </Flex>

      <StatStrip
        mb={4}
        columns={{ base: 2, md: 3 }}
        items={[
          { label: 'Total Registered', value: patients.length, icon: FiUsers, accent: 'brand' },
          { label: 'In Active Workflow', value: activeVisitCount, icon: FiActivity, accent: 'green' },
          { label: 'Filtered Results', value: filtered.length, icon: FiUserCheck, accent: 'bitsGold' },
        ]}
      />

      {/* Search Bar */}
      <ToolbarBand>
        <Input
          placeholder="Search by Institute ID, name, or contact..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          flex="1"
          minW={{ base: '100%', md: '280px' }}
        />
        <Select 
          placeholder="All Doctors" 
          w={{ base: '100%', md: '240px' }}
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
        >
          {uniqueDoctors.map(doc => (
            <option key={doc} value={doc}>{doc}</option>
          ))}
        </Select>
      </ToolbarBand>

      {/* Patients Table */}
      <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="xl" bg="white">
        {loading ? (
          <Flex justify="center" align="center" py="10">
            <Spinner size="xl" color="brand.500" thickness="4px" speed="0.65s" />
          </Flex>
        ) : (
          <Table variant="simple" size="sm">
          <Thead>
            <Tr>
              <Th w="40px"></Th>
              <Th>Institute ID</Th>
              <Th>Patient Info</Th>
              <Th>Contact No</Th>
              <Th>Patient Type</Th>
              <Th>Status</Th>
              {userRole === 'receptionist' && <Th>Action</Th>}
            </Tr>
          </Thead>
          <Tbody>
            {currentPatients.map((p) => {
              const isExpanded = expandedRows.has(p.institute_id);
              const hasAppointments = p.appointments && p.appointments.length > 0;
              return (
                <React.Fragment key={p.institute_id}>
                  <Tr
                    _hover={{ bg: 'gray.50', cursor: hasAppointments ? 'pointer' : 'default' }}
                    onClick={() => hasAppointments && toggleRow(p.institute_id)}
                  >
                    <Td>
                      {hasAppointments && (
                        <Icon as={isExpanded ? FiChevronDown : FiChevronRight} />
                      )}
                    </Td>
                    <Td>{p.institute_id}</Td>
                    <Td>
                      <Flex align="center" justify="flex-start">
                        <Box textAlign="left">
                          <Text fontWeight="bold">{toTitleCase(p.name)}</Text>
                          {p.age && p.gender ? (
                             <Text fontSize="sm" color="gray.500">{p.age} yrs • {p.gender}</Text>
                          ) : (
                             <Text fontSize="sm" color="gray.500">Info not available</Text>
                          )}
                        </Box>
                      </Flex>
                    </Td>
                    <Td>{p.contact_no}</Td>
                    <Td>
                      <Badge fontSize="10px" colorScheme={p.patient_type === 'Student' ? 'blue' : p.patient_type === 'Faculty' ? 'purple' : 'gray'}>
                        {p.patient_type}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge
                        variant="subtle"
                        fontSize="10px"
                        colorScheme={
                          p.workflow_status === 'active' ? 'green' :
                            p.workflow_status === 'consultation' ? 'orange' :
                              p.workflow_status === 'consultation completed' ? 'blue' :
                                p.workflow_status === 'lab test pending' ? 'purple' : 'gray'
                        }
                      >
                        {p.workflow_status}
                      </Badge>
                    </Td>
                    {userRole === 'receptionist' && (
                      <Td>
                        <Button
                          size="xs"
                          colorScheme="green"
                          ml={2}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/portal/book-appointment', {
                              state: {
                                skipOtp: true,
                                verifiedPatientData: p
                              }
                            });
                          }}
                        >
                          Book
                        </Button>
                      </Td>
                    )}
                  </Tr>
                  {isExpanded && hasAppointments && (
                    <Tr>
                      <Td colSpan={9} p={0} borderBottom="1px solid" borderColor="gray.200">
                        <Box bg="gray.50" py={3} px={6} boxShadow="inner">
                          <Text fontWeight="semibold" fontSize="sm" mb={2} color="gray.700">Visit History</Text>
                          <Table variant="unstyled" size="sm" fontSize="xs">
                            <Thead borderBottom="1px solid" borderColor="gray.300">
                              <Tr>
                                <Th color="gray.600">Date & Time</Th>
                                <Th color="gray.600">Doctor</Th>
                                <Th color="gray.600">Status</Th>
                                <Th color="gray.600">Bill</Th>
                                <Th color="gray.600">Lab</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {p.appointments.map((appt, idx) => (
                                <Tr key={idx} borderBottom="1px solid" borderColor="gray.100">
                                  <Td color="gray.600">
                                    {userRole === 'receptionist' ? formatReceptionistDateTime(appt.booked_at) : formatDateTimeIST(appt.booked_at)}
                                  </Td>
                                  <Td color="gray.600">{toTitleCase(appt.doctor_name)}</Td>
                                  <Td>
                                    <Badge
                                      variant="subtle"
                                      fontSize="9px"
                                      colorScheme={
                                        appt.v_workflow_status === 'active' ? 'green' :
                                          appt.v_workflow_status === 'consultation' ? 'orange' :
                                            appt.v_workflow_status === 'consultation completed' ? 'blue' :
                                              appt.v_workflow_status === 'lab test pending' ? 'purple' : 'gray'
                                      }
                                    >
                                      {appt.v_workflow_status}
                                    </Badge>
                                  </Td>
                                  <Td>
                                    <Badge
                                      variant="outline"
                                      fontSize="9px"
                                      colorScheme={appt.v_bill_status === 'paid' ? 'green' : appt.v_bill_status === 'pending' ? 'red' : 'gray'}
                                    >
                                      {appt.v_bill_status}
                                    </Badge>
                                  </Td>
                                  <Td>
                                    <Badge
                                      variant="outline"
                                      fontSize="9px"
                                      colorScheme={appt.v_lab_status === 'completed' ? 'green' : appt.v_lab_status === 'pending' ? 'blue' : appt.v_lab_status === 'active' ? 'orange' : 'gray'}
                                    >
                                      {appt.v_lab_status}
                                    </Badge>
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </Td>
                    </Tr>
                  )}
                </React.Fragment>
              );
            })}
            {currentPatients.length === 0 && (
              <Tr>
                <Td colSpan={9} textAlign="center" py="6" color="gray.400">
                  No patients found.
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
        )}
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



      {/* ===== Status Guide Modal ===== */}
      <StatusGuideModal isOpen={isGuideOpen} onClose={onGuideClose} />
    </SectionCard>
  );
}
