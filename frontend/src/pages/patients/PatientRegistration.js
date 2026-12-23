import React, { useState } from 'react';
import {
  Box,
  Flex,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  useToast,
  Icon,
  SimpleGrid,
  Text
} from '@chakra-ui/react';
import { FiArrowLeft, FiUserCheck, FiUser, FiMapPin } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../utils/Config';
import { getDateISTString } from '../../utils/utils';
import { PageContainer, SectionCard, FormSection } from '../../components/ui';

const PatientRegistration = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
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
    setFormData({ ...formData, [name]: value });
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
      const response = await axios.post(`${BASE_URL}/public/register`, submissionData);
      toast({
        title: "Registration Successful",
        description: `Your Institute ID is ${response.data.institute_id}. Directing to portal...`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      // Transition automatically to Portal
      setTimeout(() => {
        navigate('/portal');
      }, 1500);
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
    <Box minH="100vh" bg="bg.canvas" py={{ base: 4, md: 8 }}>
      <PageContainer maxW="1100px">
        <SectionCard borderTop="4px solid" borderTopColor="brand.700" p={{ base: 5, md: 6 }}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={5} pb={3} borderBottom="1px solid" borderColor="gray.100">
            <Flex align="center" gap={2.5}>
              <Icon as={FiUserCheck} w={6} h={6} color="brand.600" />
              <Box>
                <Heading as="h2" size="md" color="brand.800">
                  Self Registration
                </Heading>
                <Text fontSize="xs" color="gray.500">
                  BITS Pilani Medical Centre — Register student or campus profile.
                </Text>
              </Box>
            </Flex>
            <Button
              leftIcon={<FiArrowLeft />}
              variant="outline"
              size="sm"
              colorScheme="brand"
              onClick={() => navigate('/portal')}
            >
              Back to Portal
            </Button>
          </Flex>

          <form onSubmit={handleSubmit}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4} alignItems="start">
              <FormSection title="Student / Member Identity" subtitle="Institute ID and email" icon={FiUser}>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                  <FormControl isRequired>
                    <FormLabel>BITS Institute ID</FormLabel>
                    <Input
                      name="institute_id"
                      placeholder="e.g. 2025H1120147P"
                      value={formData.institute_id}
                      onChange={handleChange}
                    />
                  </FormControl>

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
                    <FormLabel>BITS Email ID</FormLabel>
                    <Input
                      name="email"
                      type="email"
                      placeholder="e.g. h20250147@pilani.bits-pilani.ac.in"
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </FormControl>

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
                    </Select>
                  </FormControl>
                </SimpleGrid>
              </FormSection>

              <FormSection title="Demographics & Residence" subtitle="Contact info and hostel" icon={FiMapPin} accent="bitsGold">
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

                  <FormControl isRequired>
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
                    <FormControl isRequired gridColumn={{ md: 'span 2' }}>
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
    </Box>
  );
};

export default PatientRegistration;
