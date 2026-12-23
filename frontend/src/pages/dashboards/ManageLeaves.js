import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  VStack,
  FormControl,
  FormLabel,
  Select,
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
  Spinner,
  Icon,
  HStack
} from "@chakra-ui/react";
import { FiCalendar, FiTrash2, FiUser, FiPlusCircle, FiUsers } from "react-icons/fi";
import axios from "axios";
import BASE_URL from "../../utils/Config";
import AppHeader from "../../components/AppHeader";
import { PageContainer, FormSection, StatStrip } from "../../components/ui";

export default function ManageLeaves() {
  const [doctors, setDoctors] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const toast = useToast();

  const fetchDoctorsAndLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      // Fetch doctors
      const docsRes = await axios.get(`${BASE_URL}/doctors`, { headers });
      setDoctors(docsRes.data);

      // Fetch leaves
      const leavesRes = await axios.get(`${BASE_URL}/receptionist/leaves`, { headers });
      setLeaves(leavesRes.data);
    } catch (err) {
      toast({
        title: "Error fetching data",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        isClosable: true
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDoctorsAndLeaves();
  }, [fetchDoctorsAndLeaves]);

  const handleCreateLeave = async (e) => {
    e.preventDefault();
    if (!selectedDoctor || !startDate || !endDate) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields.",
        status: "warning",
        duration: 2000,
        isClosable: true
      });
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${BASE_URL}/receptionist/leaves`,
        {
          doctor_username: selectedDoctor,
          start_date: startDate,
          end_date: endDate,
          reason
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast({
        title: "Success",
        description: "Leave recorded successfully.",
        status: "success",
        duration: 2000,
        isClosable: true
      });

      // Clear form
      setSelectedDoctor("");
      setStartDate("");
      setEndDate("");
      setReason("");

      // Refresh list
      fetchDoctorsAndLeaves();
    } catch (err) {
      toast({
        title: "Error recording leave",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        isClosable: true
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLeave = async (leaveId) => {
    if (!window.confirm("Are you sure you want to cancel/delete this leave?")) {
      return;
    }

    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${BASE_URL}/receptionist/leaves/${leaveId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      toast({
        title: "Success",
        description: "Leave record deleted successfully.",
        status: "success",
        duration: 2000,
        isClosable: true
      });

      // Refresh list
      fetchDoctorsAndLeaves();
    } catch (err) {
      toast({
        title: "Error deleting leave",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        isClosable: true
      });
    }
  };

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader title="Receptionist Portal" guideUrl="/guides/receptionist.html" />
      <PageContainer maxW="1360px">
      <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
        <Flex align="center" gap={2.5}>
          <Icon as={FiCalendar} color="brand.600" boxSize={5} />
          <Heading size="md" color="brand.800">
            Manage Doctor Leaves
          </Heading>
        </Flex>
      </Flex>

      <StatStrip
        mb={5}
        columns={{ base: 2, md: 3 }}
        items={[
          { label: "Total Leave Records", value: leaves.length, icon: FiCalendar, accent: "brand" },
          { label: "Doctors on Roster", value: doctors.length, icon: FiUsers, accent: "bitsGold" },
          { label: "Unique Doctors With Leaves", value: new Set(leaves.map((l) => l.doctor_username || l.doctor_name)).size, icon: FiUser, accent: "green" },
        ]}
      />

      <Flex direction={{ base: "column", lg: "row" }} gap={5} alignItems="start">
        {/* Left Side: Create Leave Card */}
        <FormSection title="Record Doctor Leave" subtitle="Block consultation dates for a doctor" icon={FiPlusCircle} flex="1" w="100%">
          <form onSubmit={handleCreateLeave}>
            <VStack spacing={3.5} align="stretch">
              <FormControl isRequired>
                <FormLabel>Select Doctor</FormLabel>
                <Select
                  placeholder="Choose Doctor"
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                >
                  {doctors.map((doc) => (
                    <option key={doc.username} value={doc.username}>
                      {doc.display_name} ({doc.department || "No Department"})
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Start Date</FormLabel>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>End Date</FormLabel>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </FormControl>

              <FormControl>
                <FormLabel>Reason / Notes</FormLabel>
                <Input
                  placeholder="e.g. Health checkup, Medical conference"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </FormControl>

              <Button
                type="submit"
                colorScheme="brand"
                size="md"
                isLoading={submitting}
                loadingText="Saving..."
                mt={1}
              >
                Mark Doctor On Leave
              </Button>
            </VStack>
          </form>
        </FormSection>

        {/* Right Side: Leaves List Table */}
        <FormSection title="Leave Records List" subtitle="Scheduled and active doctor leaves" icon={FiCalendar} accent="bitsGold" flex="2" w="100%">
          {loading ? (
            <Flex justify="center" align="center" py={10}>
              <Spinner size="md" color="brand.500" />
            </Flex>
          ) : leaves.length === 0 ? (
            <Text color="gray.500" fontSize="sm" textAlign="center" py={10}>
              No leave records found.
            </Text>
          ) : (
            <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead>
                <Tr>
                  <Th>Doctor</Th>
                  <Th>Start Date</Th>
                  <Th>End Date</Th>
                  <Th>Reason / Remarks</Th>
                  <Th textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {leaves.map((leave) => (
                  <Tr key={leave.leave_id}>
                    <Td fontWeight="medium">
                      <HStack spacing={2}>
                        <Icon as={FiUser} color="brand.500" />
                        <Text fontSize="xs">{leave.doctor_name}</Text>
                      </HStack>
                    </Td>
                    <Td fontSize="xs" whiteSpace="nowrap">{leave.start_date}</Td>
                    <Td fontSize="xs" whiteSpace="nowrap">{leave.end_date}</Td>
                    <Td fontSize="xs" color="gray.600">
                      {leave.reason || <Text as="span" color="gray.400" fontStyle="italic">-</Text>}
                    </Td>
                    <Td textAlign="center">
                      <IconButton
                        icon={<FiTrash2 />}
                        colorScheme="red"
                        variant="ghost"
                        size="sm"
                        aria-label="Delete leave"
                        onClick={() => handleDeleteLeave(leave.leave_id)}
                      />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
            </Box>
          )}
        </FormSection>
      </Flex>
      </PageContainer>
    </Flex>
  );
}
