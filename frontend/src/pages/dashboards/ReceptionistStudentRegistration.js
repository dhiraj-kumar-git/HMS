import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Heading,
  useToast,
  Flex,
  SimpleGrid,
  Icon,
  Text,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton
} from '@chakra-ui/react';
import { FiArrowLeft, FiUserCheck, FiUser, FiMapPin } from 'react-icons/fi';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import BASE_URL from '../../utils/Config';
import { getDateISTString } from '../../utils/utils';
import AppHeader from '../../components/AppHeader';
import { PageContainer, SectionCard, FormSection } from '../../components/ui';

const ReceptionistStudentRegistration = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [registeredPatientData, setRegisteredPatientData] = useState(null);
  const username = localStorage.getItem("username");

  const hostels = ["Ashok Bhawan", "Bhagirath Bhawan", "Budh Bhawan",
    "CVR Bhawan", "Gandhi Bhawan", "Krishna Bhawan", "Malviya Studio Apartment (MSA)",
    "Malviya Bhawan - A block", "Malviya Bhawan - B block", "Malviya Bhawan - C block",
    "Meera Bhawan", "Ram Bhawan", "Rana Pratap Bhawan", "Shankar Bhawan", "Vishwakarma Bhawan", "Vyas Bhawan"];

  const [formData, setFormData] = useState({
    institute_id: '',
    name: '',
    email: '',
    date_of_birth: '',
    gender: '',
    contact_no: '',
    patient_type: '',
    address: '',
    customAddress: ''
  });

  const handleChange = (e) => {
    let { name, value } = e.target;
    if (name === 'institute_id') {
      value = value.toUpperCase().slice(0, 13);
    }
    if (name === 'name') {
      value = value.replace(/[^a-zA-Z\s']/g, '').slice(0, 40);
    }
    if (name === 'email') {
      value = value.slice(0, 60);
    }

    if (name === 'patient_type' && value === 'Temporary') {
      setFormData({ ...formData, [name]: value, address: 'Other', institute_id: '' });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.email && !formData.email.includes('@')) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address containing '@'.",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      return;
    }
    setLoading(true);

    // Process final address
    const finalAddress = formData.address === 'Other' ? formData.customAddress : formData.address;
    const submissionData = {
      ...formData,
      address: finalAddress
    };

    try {
      const token = localStorage.getItem("token");
      // Use receptionist register patient route
      const response = await axios.post(`${BASE_URL}/register_patient`, submissionData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast({
        title: "Registration Successful",
        description: `Patient registered successfully. Institute ID is ${response.data.institute_id}.`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      setRegisteredPatientData({
        institute_id: response.data.institute_id,
        name: formData.name,
        patient_type: formData.patient_type,
        gender: formData.gender,
        bill_status: 'none'
      });
      setShowBookingModal(true);
    } catch (err) {
      toast({
        title: "Registration Failed",
        description: err.response?.data?.error || "An error occurred.",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: 'top'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex direction="column" minH="100vh" bg="bg.canvas">
      <AppHeader title="Register Patient" username={username} guideUrl="/guides/receptionist.html" />

      {/* Main Content Area */}
      <PageContainer maxW="1160px">
        <SectionCard p={{ base: 4, md: 6 }}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={5} pb={3} borderBottom="1px solid" borderColor="gray.100">
            <Flex align="center" gap={2.5}>
              <Icon as={FiUserCheck} w={6} h={6} color="brand.600" />
              <Box>
                <Heading as="h2" size="md" color="brand.800">
                  Student & Visitors Registration
                </Heading>
                <Text fontSize="xs" color="gray.500">
                  Register students, campus residents, or temporary walk-in visitors.
                </Text>
              </Box>
            </Flex>
            <Button
              leftIcon={<FiArrowLeft />}
              variant="outline"
              size="sm"
              colorScheme="brand"
              onClick={() => navigate('/receptionist/register-patient')}
            >
              Back
            </Button>
          </Flex>

          <form onSubmit={handleSubmit}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4} alignItems="start">
              <FormSection title="Identity & Contact" subtitle="BITS ID, name, and email" icon={FiUser}>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                  <FormControl isRequired>
                    <FormLabel>Patient Type</FormLabel>
                    <Select
                      name="patient_type"
                      placeholder="Select Type"
                      value={formData.patient_type}
                      onChange={handleChange}
                    >
                      <option value="Student">Student</option>
                      <option value="Other">Other</option>
                      <option value="Temporary">Temporary (Guest)</option>
                    </Select>
                  </FormControl>

                  {formData.patient_type !== 'Temporary' && (
                    <FormControl isRequired>
                      <FormLabel>BITS Institute ID</FormLabel>
                      <Input
                        name="institute_id"
                        placeholder="e.g. 2025H1120147P"
                        value={formData.institute_id}
                        onChange={handleChange}
                      />
                    </FormControl>
                  )}

                  <FormControl isRequired>
                    <FormLabel>Full Name</FormLabel>
                    <Input
                      name="name"
                      placeholder="e.g. Dhiraj Kumar"
                      value={formData.name}
                      onChange={handleChange}
                      textTransform="capitalize"
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel>{formData.patient_type === 'Temporary' ? 'Email ID' : 'BITS Email ID'}</FormLabel>
                    <Input
                      name="email"
                      type="email"
                      placeholder="e.g. h20250147@pilani.bits-pilani.ac.in"
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel>Contact Number</FormLabel>
                    <Input
                      name="contact_no"
                      type="tel"
                      maxLength={10}
                      placeholder="e.g. 9876543210"
                      value={formData.contact_no}
                      onChange={handleChange}
                    />
                  </FormControl>
                </SimpleGrid>
              </FormSection>

              <FormSection title="Demographics & Address" subtitle="Personal details and campus hostel" icon={FiMapPin} accent="bitsGold">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                  <FormControl isRequired>
                    <FormLabel>Date of Birth</FormLabel>
                    <Input
                      name="date_of_birth"
                      type="date"
                      max={getDateISTString()}
                      value={formData.date_of_birth}
                      onChange={handleChange}
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel>Gender</FormLabel>
                    <Select
                      name="gender"
                      placeholder="Select Gender"
                      value={formData.gender}
                      onChange={handleChange}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired={formData.patient_type !== 'Temporary'} gridColumn={{ md: formData.address === 'Other' ? 'auto' : 'span 2' }}>
                    <FormLabel>Address / Hostel</FormLabel>
                    <Select
                      name="address"
                      placeholder="Select Address / Hostel"
                      value={formData.address}
                      onChange={handleChange}
                    >
                      {hostels.map((hostel) => (
                        <option key={hostel} value={hostel}>
                          {hostel}
                        </option>
                      ))}
                      <option value="Other">Other</option>
                    </Select>
                  </FormControl>

                  {formData.address === 'Other' && (
                    <FormControl isRequired={formData.patient_type !== 'Temporary'}>
                      <FormLabel>Custom Address Details</FormLabel>
                      <Input
                        name="customAddress"
                        placeholder="e.g. Details..."
                        value={formData.customAddress}
                        onChange={handleChange}
                      />
                    </FormControl>
                  )}
                </SimpleGrid>
              </FormSection>
            </SimpleGrid>

            <Flex justify="flex-end" mt={5}>
              <Button
                type="submit"
                colorScheme="brand"
                size="md"
                px={8}
                isLoading={loading}
                loadingText="Registering..."
              >
                Complete Registration
              </Button>
            </Flex>
          </form>
        </SectionCard>
      </PageContainer>

      {/* Booking Prompt Modal */}
      <Modal isOpen={showBookingModal} onClose={() => navigate('/receptionist/register-patient')} isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Book Appointment?</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>Would you like to proceed with booking an appointment for the newly registered patient immediately?</Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => navigate('/receptionist/register-patient')}>
              No, return to dashboard
            </Button>
            <Button colorScheme="blue" onClick={() => navigate('/portal/book-appointment', { state: { skipOtp: true, verifiedPatientData: registeredPatientData } })}>
              Yes, book appointment
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

    </Flex>
  );
};

export default ReceptionistStudentRegistration;
