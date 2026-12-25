import React, { useState } from 'react';
import {
  Box,
  Flex,
  VStack,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  useToast,
  Icon,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  IconButton,
  Divider,
  HStack,
  Text,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter
} from '@chakra-ui/react';
import { FiArrowLeft, FiUserCheck, FiPlus, FiTrash2, FiEdit2, FiUser, FiUsers } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../utils/Config';
import { getDateISTString } from '../../utils/utils';
import { familyTokenHeaders, needsReverification, registrationTokenHeaders } from '../../utils/familyAccess';
import { PageContainer, SectionCard, FormSection } from '../../components/ui';

const RELATION_OPTIONS = [
  "Spouse", "Son", "Daughter", "Father", "Mother",
  "Father-in-law", "Mother-in-law", "Other"
];

const StaffRegistration = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  // Tab 1 State
  const [primary, setPrimary] = useState({
    psrn_id: '',
    name: '',
    email: '',
    date_of_birth: '',
    gender: '',
    contact_no: '',
    patient_type: '',
    address: ''
  });

  const [dependants, setDependants] = useState([]);

  // Tab 2 State
  const [existingPsrn, setExistingPsrn] = useState('');
  const [singleDependant, setSingleDependant] = useState({
    name: '',
    email: '',
    date_of_birth: '',
    gender: '',
    relation: '',
    custom_relation: ''
  });

  const [existingDependants, setExistingDependants] = useState([]);
  const [fetchingDependants, setFetchingDependants] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  // OTP State
  const [isVerified, setIsVerified] = useState(false);
  const [familyToken, setFamilyToken] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');

  // Edit State
  const [editingDependant, setEditingDependant] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLoading, setEditingLoading] = useState(false);

  // Delete State
  const [deleteConfirmModalOpen, setDeleteConfirmModalOpen] = useState(false);
  const [dependantToDelete, setDependantToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // New Registration Confirm/OTP State
  const [showRegisterConfirmModal, setShowRegisterConfirmModal] = useState(false);
  const [showRegisterOtpModal, setShowRegisterOtpModal] = useState(false);
  const [registerOtpInput, setRegisterOtpInput] = useState('');
  const [registerVerifying, setRegisterVerifying] = useState(false);
  const [registerOtpLoading, setRegisterOtpLoading] = useState(false);

  const handlePrimaryChange = (e) => {
    const { name, value } = e.target;
    setPrimary({ ...primary, [name]: name === 'psrn_id' ? value.toUpperCase() : value });
  };

  const handleDependantChange = (index, field, value) => {
    const newDeps = [...dependants];
    newDeps[index][field] = value;
    setDependants(newDeps);
  };

  const addDependantRow = () => {
    setDependants([...dependants, { name: '', email: '', date_of_birth: '', gender: '', relation: '', custom_relation: '' }]);
  };

  const removeDependantRow = (index) => {
    const newDeps = dependants.filter((_, i) => i !== index);
    setDependants(newDeps);
  };

  // The OTP verification lasts 30 minutes. Once it ends, send the user back to the Verify step.
  const handleFamilyError = (title, err) => {
    if (needsReverification(err)) {
      setIsVerified(false);
      setFamilyToken('');
      setExistingDependants([]);
      setHasFetched(false);
      setIsEditModalOpen(false);
      setDeleteConfirmModalOpen(false);
      toast({ title: "Verification Required", description: "Please verify the PSRN ID with a new OTP to continue.", status: "warning", duration: 5000, isClosable: true, position: 'top' });
      return;
    }
    toast({ title, description: err.response?.data?.error || "An error occurred.", status: "error", duration: 4000, isClosable: true, position: 'top' });
  };

  const handleVerify = async () => {
    if (!existingPsrn) {
      toast({ title: "Error", description: "Please enter a PSRN ID first.", status: "error", duration: 3000, isClosable: true });
      return;
    }
    setVerifying(true);
    try {
      const response = await axios.post(`${BASE_URL}/public/verify`, { institute_id: existingPsrn });
      if (response.data.requires_otp) {
        setMaskedEmail(response.data.email);
        setShowOtpModal(true);
      } else {
        setIsVerified(true);
        checkExistingDependants();
      }
    } catch (err) {
      toast({
        title: "Verification Failed",
        description: err.response?.data?.error || "Institute ID not found.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setIsVerified(false);
      setExistingDependants([]);
      setHasFetched(false);
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpInput) {
      toast({ title: "OTP required", status: "warning", duration: 2000 });
      return;
    }
    setVerifyingOtp(true);
    try {
      const response = await axios.post(`${BASE_URL}/public/verify-otp`, {
        institute_id: existingPsrn,
        otp: otpInput
      });
      const token = response.data.family_token || '';
      setFamilyToken(token);
      setShowOtpModal(false);
      setIsVerified(true);
      checkExistingDependants(token);
      toast({ title: "Identity Verified", status: "success", duration: 2000 });
    } catch (err) {
      toast({ title: "Invalid OTP", status: "error", duration: 3000 });
      setIsVerified(false);
    } finally {
      setVerifyingOtp(false);
      setOtpInput('');
    }
  };

  const checkExistingDependants = async (token = familyToken) => {
    setFetchingDependants(true);
    setHasFetched(false);
    try {
      const response = await axios.get(`${BASE_URL}/family/${existingPsrn}`, { headers: familyTokenHeaders(token) });
      const dependantsOnly = response.data.filter(f => f.patient_type === 'Dependant');
      setExistingDependants(dependantsOnly);
      setHasFetched(true);
    } catch (err) {
      handleFamilyError("Failed to fetch dependants", err);
      setExistingDependants([]);
      setHasFetched(false);
    } finally {
      setFetchingDependants(false);
    }
  };

  const confirmDeleteDependant = (dep) => {
    setDependantToDelete(dep);
    setDeleteConfirmModalOpen(true);
  };

  const executeDeleteDependant = async () => {
    if (!dependantToDelete) return;
    setDeleteLoading(true);
    try {
      await axios.delete(`${BASE_URL}/family/dependant/${dependantToDelete.institute_id}`, { headers: familyTokenHeaders(familyToken) });
      toast({ title: "Dependant Deleted", status: "success", duration: 2000, isClosable: true });
      checkExistingDependants();
      setDeleteConfirmModalOpen(false);
      setDependantToDelete(null);
    } catch (err) {
      handleFamilyError("Failed to delete", err);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleEditClick = (dep) => {
    // Format date_of_birth to YYYY-MM-DD for the input if needed
    let dob = dep.date_of_birth;
    if (dob && dob.includes("T")) {
      dob = dob.split("T")[0];
    } else if (dob && dob.$date) {
      dob = dob.$date.split("T")[0];
    } else if (dob) {
      try {
        dob = new Date(dob).toISOString().split('T')[0];
      } catch (e) { }
    }
    setEditingDependant({ ...dep, date_of_birth: dob });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditingLoading(true);
    try {
      await axios.put(`${BASE_URL}/family/dependant/${editingDependant.institute_id}`, editingDependant, { headers: familyTokenHeaders(familyToken) });
      toast({ title: "Dependant Updated", status: "success", duration: 2000, isClosable: true });
      setIsEditModalOpen(false);
      checkExistingDependants();
    } catch (err) {
      handleFamilyError("Failed to update", err);
    } finally {
      setEditingLoading(false);
    }
  };

  const submitNewRegistration = (e) => {
    e.preventDefault();
    setShowRegisterConfirmModal(true);
  };

  const handleRegisterConfirm = async () => {
    setRegisterVerifying(true);
    try {
      await axios.post(`${BASE_URL}/public/send_registration_otp`, { email: primary.email });
      toast({ title: "OTP Sent", description: `Sent to ${primary.email}`, status: "info", duration: 3000, position: 'top' });
      setShowRegisterConfirmModal(false);
      setShowRegisterOtpModal(true);
    } catch (err) {
      toast({ title: "Failed to send OTP", description: err.response?.data?.error || "Error", status: "error", duration: 3000, position: 'top' });
    } finally {
      setRegisterVerifying(false);
    }
  };

  const handleRegisterOtpValidate = async () => {
    setRegisterOtpLoading(true);
    try {
      const response = await axios.post(`${BASE_URL}/public/verify_registration_otp`, {
        email: primary.email,
        otp: registerOtpInput
      });
      // Verification successful, execute actual registration
      executeFinalRegistration(response.data.registration_token);
    } catch (err) {
      toast({ title: "Invalid OTP", description: err.response?.data?.error || "Error", status: "error", duration: 3000, position: 'top' });
      setRegisterOtpLoading(false);
    }
  };

  const executeFinalRegistration = async (registrationToken) => {
    setLoading(true);

    const processedDependants = dependants.map(dep => ({
      ...dep,
      relation: dep.relation === 'Other' ? dep.custom_relation : dep.relation
    }));

    try {
      await axios.post(`${BASE_URL}/public/register_staff`, {
        primary,
        dependants: processedDependants
      }, { headers: registrationTokenHeaders(registrationToken) });
      toast({
        title: "Registration Successful",
        description: `Staff and Dependants registered successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      setShowRegisterOtpModal(false);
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
      setRegisterOtpLoading(false);
    }
  };

  const submitAddDependant = async (e) => {
    e.preventDefault();
    setLoading(true);

    const processedDep = {
      ...singleDependant,
      relation: singleDependant.relation === 'Other' ? singleDependant.custom_relation : singleDependant.relation
    };

    try {
      const response = await axios.post(`${BASE_URL}/public/add_dependant`, {
        psrn_id: existingPsrn,
        dependant: processedDep
      }, { headers: familyTokenHeaders(familyToken) });
      toast({
        title: "Dependant Added Successfully",
        description: `Dependant assigned ID: ${response.data.institute_id}`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      setSingleDependant({ name: '', date_of_birth: '', gender: '', relation: '', custom_relation: '' });
      checkExistingDependants();
    } catch (err) {
      handleFamilyError("Failed to Add Dependant", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg="bg.canvas" py={{ base: 4, md: 6 }}>
      <PageContainer maxW="1240px">
        <SectionCard borderTop="4px solid" borderTopColor="brand.700" p={{ base: 4, md: 6 }}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={4} pb={3} borderBottom="1px solid" borderColor="gray.100">
            <Flex align="center" gap={2.5}>
              <Icon as={FiUserCheck} w={6} h={6} color="brand.600" />
              <Box>
                <Heading as="h2" size="md" color="brand.800">
                  Faculty & Staff Registration
                </Heading>
                <Text fontSize="xs" color="gray.500">
                  BITS Pilani Medical Centre — Register staff and eligible family dependants.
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

        <Tabs isFitted variant="enclosed" colorScheme="brand" size="sm">
          <TabList mb={4}>
            <Tab fontWeight="semibold">New Registration</Tab>
            <Tab fontWeight="semibold">Add New Dependant</Tab>
          </TabList>

          <TabPanels>
            <TabPanel px={0} py={2}>
              <form onSubmit={submitNewRegistration}>
                <VStack spacing={4} align="stretch">
                  <FormSection title="Primary Member Details" subtitle="PSRN identity, contact info, and quarters" icon={FiUser}>
                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                      <FormControl isRequired>
                        <FormLabel>PSRN ID</FormLabel>
                        <Input name="psrn_id" placeholder="e.g. P1999" value={primary.psrn_id} onChange={handlePrimaryChange} />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Full Name</FormLabel>
                        <Input name="name" placeholder="Full Name" value={primary.name} onChange={handlePrimaryChange} textTransform="capitalize" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Email</FormLabel>
                        <Input name="email" type="email" placeholder="Email Address" value={primary.email} onChange={handlePrimaryChange} />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Patient Type</FormLabel>
                        <Select name="patient_type" placeholder="Select Type" value={primary.patient_type} onChange={handlePrimaryChange}>
                          <option value="Faculty">Faculty</option>
                          <option value="Staff">Staff</option>
                        </Select>
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Date of Birth</FormLabel>
                        <Input name="date_of_birth" type="date" max={getDateISTString()} value={primary.date_of_birth} onChange={handlePrimaryChange} />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Gender</FormLabel>
                        <Select name="gender" placeholder="Gender" value={primary.gender} onChange={handlePrimaryChange}>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </Select>
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Contact Number</FormLabel>
                        <Input name="contact_no" type="tel" maxLength={10} placeholder="Contact No." value={primary.contact_no} onChange={handlePrimaryChange} />
                      </FormControl>
                      <FormControl isRequired gridColumn={{ lg: 'span 2' }}>
                        <FormLabel>Address / Quarters</FormLabel>
                        <Input name="address" placeholder="Address" value={primary.address} onChange={handlePrimaryChange} />
                      </FormControl>
                    </SimpleGrid>
                  </FormSection>

                  <FormSection title="Dependants" subtitle="Optional family members linked to this PSRN ID" icon={FiUsers} accent="bitsGold">
                    <Flex justify="space-between" align="center" mb={dependants.length > 0 ? 3 : 0}>
                      <Text fontSize="xs" color="gray.600">
                        {dependants.length === 0 ? 'No dependants added yet. Click to add family members.' : `${dependants.length} dependant${dependants.length > 1 ? 's' : ''} added`}
                      </Text>
                      <Button leftIcon={<FiPlus />} colorScheme="green" variant="outline" size="sm" onClick={addDependantRow}>
                        Add Dependant
                      </Button>
                    </Flex>

                    <VStack spacing={3} align="stretch">
                      {dependants.map((dep, index) => (
                        <Box key={index} p={3.5} bg="bg.subtle" borderWidth="1px" borderColor="gray.200" borderRadius="lg" position="relative">
                          <IconButton
                            icon={<FiTrash2 />}
                            colorScheme="red"
                            variant="ghost"
                            size="xs"
                            aria-label="Remove dependant"
                            position="absolute"
                            top={2.5}
                            right={2.5}
                            onClick={() => removeDependantRow(index)}
                          />
                          <Text fontSize="sm" fontWeight="bold" color="brand.800" mb={2.5}>Dependant #{index + 1}</Text>
                          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                            <FormControl isRequired>
                              <FormLabel>Name</FormLabel>
                              <Input value={dep.name} onChange={(e) => handleDependantChange(index, 'name', e.target.value)} />
                            </FormControl>
                            <FormControl>
                              <FormLabel>Email (Optional)</FormLabel>
                              <Input type="email" value={dep.email} onChange={(e) => handleDependantChange(index, 'email', e.target.value)} placeholder="Defaults to primary email" />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Date of Birth</FormLabel>
                              <Input type="date" max={getDateISTString()} value={dep.date_of_birth} onChange={(e) => handleDependantChange(index, 'date_of_birth', e.target.value)} />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Gender</FormLabel>
                              <Select placeholder="Gender" value={dep.gender} onChange={(e) => handleDependantChange(index, 'gender', e.target.value)}>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                              </Select>
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Relation</FormLabel>
                              <Select placeholder="Select Relation" value={dep.relation} onChange={(e) => handleDependantChange(index, 'relation', e.target.value)}>
                                {RELATION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                              </Select>
                            </FormControl>
                            {dep.relation === 'Other' && (
                              <FormControl isRequired>
                                <FormLabel>Specify Relation</FormLabel>
                                <Input value={dep.custom_relation} onChange={(e) => handleDependantChange(index, 'custom_relation', e.target.value)} />
                              </FormControl>
                            )}
                          </SimpleGrid>
                        </Box>
                      ))}
                    </VStack>
                  </FormSection>

                  <Flex justify="flex-end">
                    <Button type="submit" colorScheme="brand" size="md" px={8} isLoading={loading}>
                      Register Staff & Dependants
                    </Button>
                  </Flex>
                </VStack>
              </form>
            </TabPanel>

            <TabPanel px={0} py={2}>
              <form onSubmit={submitAddDependant}>
                <VStack spacing={4} align="stretch">
                  <FormSection title="Verify Primary Staff Member" subtitle="Verify identity via registered PSRN email OTP" icon={FiUser}>
                    <Flex direction={{ base: 'column', sm: 'row' }} gap={3} align={{ sm: 'flex-end' }}>
                      <FormControl isRequired flex="1">
                        <FormLabel>Existing PSRN ID</FormLabel>
                        <Input placeholder="Enter the PSRN ID of the primary staff member" value={existingPsrn} onChange={(e) => { setExistingPsrn(e.target.value.toUpperCase()); setIsVerified(false); setFamilyToken(''); }} />
                      </FormControl>
                      <Button
                        size="sm"
                        colorScheme={isVerified ? "green" : "brand"}
                        onClick={handleVerify}
                        isLoading={verifying || fetchingDependants}
                        isDisabled={isVerified}
                        leftIcon={isVerified ? <FiUserCheck /> : undefined}
                      >
                        {isVerified ? "Verified" : "Verify PSRN"}
                      </Button>
                    </Flex>
                  </FormSection>

                  {isVerified && (
                    <>
                      {hasFetched && (
                        <FormSection title="Currently Registered Dependants" icon={FiUsers} accent="bitsGold">
                          {existingDependants.length > 0 ? (
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2.5}>
                              {existingDependants.map((dep, idx) => (
                                <HStack key={idx} p={3} bg="bg.subtle" borderWidth="1px" borderColor="gray.200" borderRadius="md" justify="space-between">
                                  <Box>
                                    <Text fontWeight="bold" fontSize="sm" color="brand.800">{dep.name}</Text>
                                    <Text fontSize="xs" color="gray.600">ID: {dep.institute_id} | Relation: {dep.relation}</Text>
                                  </Box>
                                  <HStack>
                                    <IconButton icon={<FiEdit2 />} size="sm" colorScheme="brand" variant="ghost" onClick={() => handleEditClick(dep)} aria-label="Edit" />
                                    <IconButton icon={<FiTrash2 />} size="sm" colorScheme="red" variant="ghost" onClick={() => confirmDeleteDependant(dep)} aria-label="Delete" />
                                  </HStack>
                                </HStack>
                              ))}
                            </SimpleGrid>
                          ) : (
                            <Text color="gray.600" fontSize="sm" fontStyle="italic">No dependants are currently registered under this PSRN ID.</Text>
                          )}
                        </FormSection>
                      )}

                      <FormSection title="New Dependant Details" subtitle="Add a new family dependant to this PSRN profile" icon={FiPlus}>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                          <FormControl isRequired>
                            <FormLabel>Full Name</FormLabel>
                            <Input value={singleDependant.name} onChange={(e) => setSingleDependant({ ...singleDependant, name: e.target.value })} />
                          </FormControl>
                          <FormControl>
                            <FormLabel>Email (Optional)</FormLabel>
                            <Input type="email" value={singleDependant.email} onChange={(e) => setSingleDependant({ ...singleDependant, email: e.target.value })} placeholder="Defaults to primary" />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel>Date of Birth</FormLabel>
                            <Input type="date" max={getDateISTString()} value={singleDependant.date_of_birth} onChange={(e) => setSingleDependant({ ...singleDependant, date_of_birth: e.target.value })} />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel>Gender</FormLabel>
                            <Select placeholder="Select Gender" value={singleDependant.gender} onChange={(e) => setSingleDependant({ ...singleDependant, gender: e.target.value })}>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </Select>
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel>Relation</FormLabel>
                            <Select placeholder="Select Relation" value={singleDependant.relation} onChange={(e) => setSingleDependant({ ...singleDependant, relation: e.target.value })}>
                              {RELATION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </Select>
                          </FormControl>
                          {singleDependant.relation === 'Other' && (
                            <FormControl isRequired>
                              <FormLabel>Specify Relation</FormLabel>
                              <Input value={singleDependant.custom_relation} onChange={(e) => setSingleDependant({ ...singleDependant, custom_relation: e.target.value })} />
                            </FormControl>
                          )}
                        </SimpleGrid>

                        <Flex justify="flex-end" mt={4}>
                          <Button type="submit" colorScheme="green" size="md" px={8} isLoading={loading}>
                            Add Dependant
                          </Button>
                        </Flex>
                      </FormSection>
                    </>
                  )}
                </VStack>
              </form>
            </TabPanel>
          </TabPanels>
        </Tabs>
        </SectionCard>
      </PageContainer>

      {/* OTP Verification Modal */}
      <Modal isOpen={showOtpModal} onClose={() => setShowOtpModal(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="blue.800">Verify Your Identity</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <VStack spacing={4}>
              <Box p={4} bg="blue.50" borderRadius="md" w="100%">
                <Text fontSize="sm" color="blue.800" textAlign="center">
                  We've sent a 4-digit OTP to your registered email address:<br />
                  <strong>{maskedEmail}</strong>
                </Text>
              </Box>
              <FormControl isRequired>
                <FormLabel>Enter OTP</FormLabel>
                <Input
                  placeholder="----"
                  size="lg"
                  textAlign="center"
                  letterSpacing="0.5em"
                  maxLength={4}
                  value={otpInput}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (/^\d{0,4}$/.test(value)) {
                      setOtpInput(value);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleVerifyOtp();
                    }
                  }}
                />
              </FormControl>
              <Text fontSize="xs" color="gray.500" textAlign="center">
                This code will expire in 5 minutes.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowOtpModal(false)}>Cancel</Button>
            <Button colorScheme="blue" ml={3} isLoading={verifyingOtp} onClick={handleVerifyOtp}>
              Verify OTP
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Edit Dependant Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} size="xl">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <form onSubmit={handleEditSubmit}>
            <ModalHeader color="blue.800">Edit Dependant Details</ModalHeader>
            <ModalCloseButton />
            <ModalBody pb={6}>
              {editingDependant && (
                <VStack spacing={4} align="stretch">
                  <FormControl isRequired>
                    <FormLabel>Full Name</FormLabel>
                    <Input value={editingDependant.name || ''} onChange={(e) => setEditingDependant({ ...editingDependant, name: e.target.value })} focusBorderColor="blue.500" />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Email (Optional)</FormLabel>
                    <Input type="email" value={editingDependant.email || ''} onChange={(e) => setEditingDependant({ ...editingDependant, email: e.target.value })} focusBorderColor="blue.500" />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel>Date of Birth</FormLabel>
                    <Input type="date" max={getDateISTString()} value={editingDependant.date_of_birth || ''} onChange={(e) => setEditingDependant({ ...editingDependant, date_of_birth: e.target.value })} focusBorderColor="blue.500" />
                  </FormControl>
                  <SimpleGrid columns={2} spacing={4}>
                    <FormControl isRequired>
                      <FormLabel>Gender</FormLabel>
                      <Select value={editingDependant.gender || ''} onChange={(e) => setEditingDependant({ ...editingDependant, gender: e.target.value })} focusBorderColor="blue.500">
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </Select>
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>Relation</FormLabel>
                      <Select value={editingDependant.relation || ''} onChange={(e) => setEditingDependant({ ...editingDependant, relation: e.target.value })} focusBorderColor="blue.500">
                        {RELATION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </Select>
                    </FormControl>
                  </SimpleGrid>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter bg="gray.50" borderBottomRadius="xl">
              <Button variant="ghost" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
              <Button type="submit" colorScheme="blue" ml={3} isLoading={editingLoading}>
                Save Changes
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={deleteConfirmModalOpen} onClose={() => setDeleteConfirmModalOpen(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="red.600">Delete Dependant Details</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <Text>Are you sure you want to permanently delete the dependant details for <b>{dependantToDelete?.name}</b>?</Text>
            <Text mt={2} fontSize="sm" color="gray.500">This action cannot be undone.</Text>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setDeleteConfirmModalOpen(false)}>Cancel</Button>
            <Button colorScheme="red" ml={3} isLoading={deleteLoading} onClick={executeDeleteDependant}>
              Delete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Registration Confirm Modal */}
      <Modal isOpen={showRegisterConfirmModal} onClose={() => setShowRegisterConfirmModal(false)} isCentered size="lg">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="blue.600">Confirm Registration Details</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <Text mb={4}>Please verify the details below before proceeding.</Text>
            <Box p={4} borderWidth="1px" borderRadius="md" bg="gray.50">
              <Heading size="sm" mb={2}>Primary Member</Heading>
              <Text><b>Name:</b> {primary.name}</Text>
              <Text><b>PSRN ID:</b> {primary.psrn_id}</Text>
              <Text><b>Email:</b> {primary.email}</Text>
              <Text><b>Type:</b> {primary.patient_type}</Text>

              {dependants.length > 0 && (
                <>
                  <Divider my={3} />
                  <Heading size="sm" mb={2}>Dependants ({dependants.length})</Heading>
                  {dependants.map((dep, idx) => (
                    <Text key={idx} fontSize="sm">
                      {idx + 1}. {dep.name} ({dep.relation === 'Other' ? dep.custom_relation : dep.relation})
                    </Text>
                  ))}
                </>
              )}
            </Box>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowRegisterConfirmModal(false)}>Cancel</Button>
            <Button colorScheme="blue" ml={3} isLoading={registerVerifying} onClick={handleRegisterConfirm}>
              Confirm & Send OTP
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Registration OTP Modal */}
      <Modal isOpen={showRegisterOtpModal} onClose={() => setShowRegisterOtpModal(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="blue.800">Verify Your Identity</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <VStack spacing={4}>
              <Box p={4} bg="blue.50" borderRadius="md" w="100%">
                <Text fontSize="sm" color="blue.800" textAlign="center">
                  We've sent a 4-digit OTP to your registered email address:<br />
                  <strong>{primary.email}</strong>
                </Text>
              </Box>
              <FormControl isRequired>
                <FormLabel>Enter OTP</FormLabel>
                <Input
                  placeholder="----"
                  size="lg"
                  textAlign="center"
                  letterSpacing="0.5em"
                  maxLength={4}
                  value={registerOtpInput}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (/^\d{0,4}$/.test(value)) {
                      setRegisterOtpInput(value);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRegisterOtpValidate();
                    }
                  }}
                  autoFocus
                  focusBorderColor="blue.500"
                />
              </FormControl>
              <Text fontSize="xs" color="gray.500" textAlign="center">
                This code will expire in 5 minutes.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowRegisterOtpModal(false)}>Cancel</Button>
            <Button colorScheme="blue" ml={3} isLoading={registerOtpLoading} onClick={handleRegisterOtpValidate}>
              Verify OTP &amp; Register
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default StaffRegistration;
