import React, { useState, useEffect, useCallback } from 'react';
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
  Text,
  useToast,
  Icon,
  Divider,
  Grid,
  GridItem,
  Badge,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Alert,
  AlertIcon,
  Spinner,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  IconButton,
  Tooltip
} from '@chakra-ui/react';
import { FiCalendar, FiCheckCircle, FiRefreshCw, FiAlertTriangle, FiArrowLeft } from "react-icons/fi";
import BASE_URL from '../../utils/Config';
import { toTitleCase, formatDateTimeIST, getWeekdayIST } from '../../utils/utils';
import { parseShiftTime, generateTimeSlots } from '../../utils/scheduleHelpers';
import { familyTokenHeaders, needsReverification, staffAuthHeaders } from '../../utils/familyAccess';
import EMRHistoryDisplay from '../../components/EMRHistoryDisplay';
import PrescriptionSlip from '../../components/PrescriptionSlip';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';

const PatientBooking = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Fixed when the page opens: if a receptionist's login ends midway, the booking must stop and ask them to
  // log in again rather than quietly turn into an unconfirmed patient booking.
  const [openedByReceptionist] = useState(
    () => Boolean(location.state?.skipOtp) || localStorage.getItem('role') === 'receptionist'
  );

  const [instituteId, setInstituteId] = useState('');
  const [verifiedPatient, setVerifiedPatient] = useState(null);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [familyToken, setFamilyToken] = useState('');  // proof of the patient's OTP, needed to book
  const [verifying, setVerifying] = useState(false);

  // OTP States
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');

  const [doctors, setDoctors] = useState([]);
  const [bookingData, setBookingData] = useState({
    doctor_username: '',
    date: '',
    timeSlot: '',
  });

  // Warning Modal States
  const [activeAppointments, setActiveAppointments] = useState([]);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [scheduleWarning, setScheduleWarning] = useState('');
  const [alternativeDoctor, setAlternativeDoctor] = useState(null);
  const [bookingFlow, setBookingFlow] = useState('dashboard');
  const [showBillingWarning, setShowBillingWarning] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [showFutureBookingWarning, setShowFutureBookingWarning] = useState(false);
  const [showBackConfirmModal, setShowBackConfirmModal] = useState(false);

  // Slot Capacity Warning
  const [showSlotWarningModal, setShowSlotWarningModal] = useState(false);
  const [slotWarningMessage, setSlotWarningMessage] = useState('');
  const [fullSlots, setFullSlots] = useState([]);



  const fetchFullSlots = async (docUsername, dateStr) => {
    if (!docUsername || !dateStr) {
      setFullSlots([]);
      return;
    }
    try {
      const res = await axios.get(`${BASE_URL}/public/doctor-availability/${docUsername}?date=${dateStr}`);
      setFullSlots(res.data.full_slots || []);
    } catch (error) {
      console.error('Error fetching full slots', error);
      setFullSlots([]);
    }
  };

  useEffect(() => {
    fetchFullSlots(bookingData.doctor_username, bookingData.date);
  }, [bookingData.doctor_username, bookingData.date]);

  const handleProceedWithFutureBooking = () => {
    setShowFutureBookingWarning(false);
    setBookingFlow('future');
  };

  const handleProceedWithWarning = () => {
    setShowBillingWarning(false);
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  };

  const handleQuickBookClick = (docUsername) => {
    if (verifiedPatient?.bill_status === 'pending') {
      setPendingAction(() => () => handleQuickBook(docUsername));
      setShowBillingWarning(true);
    } else {
      handleQuickBook(docUsername);
    }
  };

  const handleFutureBookingClick = () => {
    if (verifiedPatient?.bill_status === 'pending') {
      setPendingAction(() => () => setShowFutureBookingWarning(true));
      setShowBillingWarning(true);
    } else {
      setShowFutureBookingWarning(true);
    }
  };

  const getTodayName = () => {
    return getWeekdayIST(new Date());
  };



  const handleSessionExpired = useCallback(() => {
    toast({
      title: "Session Expired",
      description: "Your login has expired. Please log in again to book for the patient.",
      status: "error",
      duration: 5000,
      position: 'top',
      isClosable: true,
    });
    navigate('/login');
  }, [navigate, toast]);

  const fetchFamily = useCallback(async (psrn_id, token) => {
    try {
      const headers = openedByReceptionist ? staffAuthHeaders() : familyTokenHeaders(token);
      const response = await axios.get(`${BASE_URL}/family/${psrn_id}`, { headers });
      setFamilyMembers(response.data);
    } catch (err) {
      setFamilyMembers([]);
    }
  }, [openedByReceptionist]);

  const setVerifiedAndCheckFamily = useCallback(({ family_token: token, ...patientData }) => {
    setFamilyToken(token || '');
    setVerifiedPatient(patientData);
    if (patientData.patient_type === 'Faculty' || patientData.patient_type === 'Staff') {
      fetchFamily(patientData.institute_id, token);
    } else if (patientData.psrn_id) {
      fetchFamily(patientData.psrn_id, token);
    } else {
      setFamilyMembers([]);
    }
  }, [fetchFamily]);

  const verifyById = useCallback(async (id) => {
    if (!id) return;
    setVerifying(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(`${BASE_URL}/public/verify`, { institute_id: id }, { headers });
      if (response.data.requires_otp && openedByReceptionist) {
        // The server only asks for an OTP when it did not accept the receptionist's login
        handleSessionExpired();
      } else if (response.data.requires_otp) {
        setMaskedEmail(response.data.email);
        setShowOtpModal(true);
      } else {
        setVerifiedAndCheckFamily(response.data);
      }
    } catch (err) {
      setVerifiedPatient(null);
      toast({
        title: "Verification Failed",
        description: err.response?.data?.error || "Institute ID not found.",
        status: "error",
        duration: 3000,
        position: 'top',
        isClosable: true,
      });
    } finally {
      setVerifying(false);
    }
  }, [openedByReceptionist, handleSessionExpired, setVerifiedAndCheckFamily, toast]);

  const handleVerify = (idToVerify) => verifyById(idToVerify || instituteId);

  // Check if we came directly from registration or receptionist
  useEffect(() => {
    if (location.state) {
      if (location.state.skipOtp && location.state.verifiedPatientData) {
        setInstituteId(location.state.verifiedPatientData.institute_id);
        setVerifiedAndCheckFamily(location.state.verifiedPatientData);
      } else if (location.state.autoFillInstituteId) {
        setInstituteId(location.state.autoFillInstituteId);
        verifyById(location.state.autoFillInstituteId);
      }
    }
  }, [location, verifyById, setVerifiedAndCheckFamily]);

  const [leaves, setLeaves] = useState([]);

  useEffect(() => {
    if (verifiedPatient) {
      fetchDoctors();
      fetchLeaves();
    }
  }, [verifiedPatient]);

  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/public/doctors`);
      const visibleDoctors = Array.isArray(response.data)
        ? response.data.filter((d) => !/^demo_/i.test(d?.username || ''))
        : [];
      setDoctors(visibleDoctors);
    } catch (err) {
      console.error("Failed to fetch doctors", err);
    }
  };

  const fetchLeaves = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/public/leaves`);
      setLeaves(response.data || []);
    } catch (e) {
      console.error("Failed to fetch leaves", e);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpInput) {
      toast({ title: "OTP required", status: "warning", duration: 2000, position: 'top' });
      return;
    }
    setVerifyingOtp(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(`${BASE_URL}/public/verify-otp`, {
        institute_id: instituteId,
        otp: otpInput
      }, { headers });
      setVerifiedAndCheckFamily(response.data);
      setShowOtpModal(false);
      setOtpInput('');
      toast({
        title: "Verified",
        description: "Your identity has been confirmed.",
        status: "success",
        duration: 3000,
        position: 'top'
      });
    } catch (err) {
      toast({
        title: "Verification Failed",
        description: err.response?.data?.error || "Invalid or expired OTP.",
        status: "error",
        duration: 3000,
        position: 'top',
        isClosable: true,
      });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSwitchAlternative = () => {
    if (alternativeDoctor) {
      setBookingData({ ...bookingData, doctor_username: alternativeDoctor.username });
      setScheduleWarning("");
      setAlternativeDoctor(null);
    }
  };

  const handleQuickBook = (docUsername) => {
    const doc = doctors.find(d => d.username === docUsername);
    let targetDate = new Date();

    if (doc) {
      const todayName = getTodayName();
      const shift = doc.schedule.find(s => s.duty_days.includes(todayName));
      if (shift) {
        const parsedStart = parseShiftTime(shift.start_time);
        const parsedEnd = parseShiftTime(shift.end_time);

        const startTimeDate = new Date();
        startTimeDate.setHours(parseInt(parsedStart.split(':')[0]), parseInt(parsedStart.split(':')[1]), 0, 0);

        const endTimeDate = new Date();
        endTimeDate.setHours(parseInt(parsedEnd.split(':')[0]), parseInt(parsedEnd.split(':')[1]), 0, 0);

        const now = new Date();
        if (now < startTimeDate) {
          targetDate = startTimeDate; // Before shift -> default to start time
        } else if (now > endTimeDate) {
          targetDate = endTimeDate;   // After shift -> default to end time
        } else {
          // During shift -> round to nearest 10 mins
          const ms = 1000 * 60 * 10;
          targetDate = new Date(Math.round(now.getTime() / ms) * ms);
        }
      }
    } else {
      const ms = 1000 * 60 * 10;
      targetDate = new Date(Math.round(new Date().getTime() / ms) * ms);
    }

    // Format to YYYY-MM-DD
    const year = targetDate.getFullYear();
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    const day = String(targetDate.getDate()).padStart(2, '0');
    const hours = String(targetDate.getHours()).padStart(2, '0');
    const minutes = String(targetDate.getMinutes()).padStart(2, '0');

    const formattedDate = `${year}-${month}-${day}`;
    const formattedTimeSlot = `${hours}:${minutes}`;

    setAlternativeDoctor(null);
    setScheduleWarning("");
    setBookingData({ ...bookingData, doctor_username: docUsername, date: formattedDate, timeSlot: formattedTimeSlot });
    setBookingFlow('quick_confirm');

    toast({
      title: "Doctor Selected",
      description: "Form pre-filled with the nearest available time.",
      status: "info",
      duration: 2000,
      position: 'top',
    });
  };

  const handleDoctorChange = (e) => {
    const docUsername = e.target.value;
    let warning = "";
    let altDoc = null;

    if (docUsername && bookingData.date) {
      const doc = doctors.find(d => d.username === docUsername);
      if (doc) {
        // Adding timezone trick to prevent date skew:
        const [year, month, day] = bookingData.date.split('-');
        const dateObj = new Date(year, month - 1, day);
        const dayName = getWeekdayIST(dateObj);
        const shift = doc.schedule.find(s => s.duty_days.includes(dayName));
        if (!shift) {
          warning = `Warning: ${doc.display_name} is not typically scheduled on ${dayName}s. Please check with the Hospital Receptionist before proceeding to confirm the appointment.`;
          altDoc = doctors.find(alt =>
            alt.username !== doc.username &&
            alt.department === doc.department &&
            alt.schedule &&
            alt.schedule.some(s => s.duty_days.includes(dayName))
          );
        }
      }
    }
    setAlternativeDoctor(altDoc);
    setScheduleWarning(warning);
    setBookingData({ ...bookingData, doctor_username: docUsername, timeSlot: '' });
  };

  const handleDateChange = (e) => {
    const newDate = e.target.value; // YYYY-MM-DD
    if (process.env.NODE_ENV !== 'test' && newDate < todayStr) {
      toast({
        title: "Invalid Date",
        description: "Cannot book appointments in the past.",
        status: "error",
        duration: 3000,
        position: 'top',
        isClosable: true,
      });
      return;
    }
    let warning = "";
    let altDoc = null;

    if (bookingData.doctor_username && newDate) {
      const doc = doctors.find(d => d.username === bookingData.doctor_username);
      if (doc) {
        const [year, month, day] = newDate.split('-');
        const dateObj = new Date(year, month - 1, day);
        const dayName = getWeekdayIST(dateObj);
        const shift = doc.schedule.find(s => s.duty_days.includes(dayName));
        if (!shift) {
          warning = `Warning: ${doc.display_name} is not typically scheduled on ${dayName}s. Please check with the Hospital Receptionist before proceeding to confirm the appointment.`;
          altDoc = doctors.find(alt =>
            alt.username !== doc.username &&
            alt.department === doc.department &&
            alt.schedule &&
            alt.schedule.some(s => s.duty_days.includes(dayName))
          );
        }
      }
    }
    setAlternativeDoctor(altDoc);
    setScheduleWarning(warning);
    setBookingData({ ...bookingData, date: newDate, timeSlot: '' });
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (!bookingData.doctor_username || !bookingData.date || !bookingData.timeSlot) {
      toast({
        title: "Error",
        description: "Please select a doctor, date, and time slot.",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: 'top'
      });
      return;
    }

    // Check for active appointments first
    setBookingLoading(true);
    try {
      const activeRes = await axios.get(`${BASE_URL}/public/check-active-appointments/${verifiedPatient.institute_id}`);
      const appointments = activeRes.data.activeAppointments || activeRes.data.active_appointments || [];

      if (appointments.length >= 3) {
        toast({
          title: "Appointment Limit Reached",
          description: "You have reached the maximum limit of 3 active appointments. Please complete all previous appointments with the doctor before booking another appointment.",
          status: "error",
          duration: 7000,
          isClosable: true,
          position: 'top'
        });
        setBookingLoading(false);
        return; // Block booking
      } else if (appointments.length > 0) {
        setActiveAppointments(appointments);
        setShowWarningModal(true);
        setBookingLoading(false);
        return; // Pause booking to wait for confirmation
      }
    } catch (err) {
      console.error("Failed to check active appointments", err);
    }

    await proceedWithBooking();
  };

  const proceedWithBooking = async (force = false) => {
    if (process.env.NODE_ENV !== 'test' && bookingData.date < todayStr) {
      toast({
        title: "Invalid Date",
        description: "Cannot book appointments in the past.",
        status: "error",
        duration: 3000,
        position: 'top',
        isClosable: true,
      });
      setBookingLoading(false);
      return;
    }
    setShowWarningModal(false);
    setBookingLoading(true);

    const booking = {
      institute_id: verifiedPatient.institute_id,
      doctor_username: bookingData.doctor_username,
      time: `${bookingData.date}T${bookingData.timeSlot}`,
      force: force
    };

    try {
      if (openedByReceptionist) {
        if (!localStorage.getItem('token')) {
          handleSessionExpired();
          return;
        }
        await axios.post(`${BASE_URL}/receptionist/book-appointment`, booking, { headers: staffAuthHeaders() });
      } else {
        await axios.post(`${BASE_URL}/public/book-appointment`, booking, { headers: familyTokenHeaders(familyToken) });
      }

      toast({
        title: openedByReceptionist ? "Appointment Confirmed" : "Appointment Requested",
        description: openedByReceptionist
          ? "The slot has been successfully booked."
          : "Your slot is booked. Please check in at the reception desk to confirm it.",
        status: "success",
        duration: 4000,
        position: 'top',
        isClosable: true,
      });

      // Clear the form after success
      setBookingData({ doctor_username: '', date: '', timeSlot: '' });
      setBookingFlow('dashboard');
      setIsRedirecting(true);
      setTimeout(() => {
        if (openedByReceptionist) {
          navigate('/receptionist');
        } else {
          navigate('/portal');
        }
      }, 2000);

    } catch (err) {
      if (openedByReceptionist && err.response?.status === 401) {
        handleSessionExpired();
      } else if (needsReverification(err)) {
        // The OTP verification lasts 30 minutes; go back to the Verify step for a new one
        setVerifiedPatient(null);
        setFamilyToken('');
        setBookingFlow('dashboard');
        toast({
          title: "Verification Required",
          description: "Your verification has expired. Please verify with a new OTP to book.",
          status: "warning",
          duration: 5000,
          position: 'top',
          isClosable: true,
        });
      } else if (err.response?.status === 409 && err.response?.data?.requires_confirmation) {
        setSlotWarningMessage(err.response.data.warning);
        setShowSlotWarningModal(true);
      } else {
        toast({
          title: "Booking Failed",
          description: err.response?.data?.error || "Could not book appointment.",
          status: "error",
          duration: 3000,
          position: 'top',
          isClosable: true,
        });
      }
    } finally {
      setBookingLoading(false);
    }
  };

  const todayName = getTodayName();
  const doctorsAvailableToday = doctors.filter(doc =>
    doc.schedule && doc.schedule.some(s => s.duty_days.includes(todayName))
  );

  const prevDoc = verifiedPatient && verifiedPatient.doctor_assigned
    ? doctors.find(d => d.username === verifiedPatient.doctor_assigned)
    : null;

  const appointmentsWithHistory = verifiedPatient?.appointments ? verifiedPatient.appointments.filter(a =>
    a.status === 'completed' ||
    a.status === 'cancelled' ||
    (a.emr_data && Object.keys(a.emr_data).length > 0) ||
    (a.prescription_summary && a.prescription_summary.length > 0)
  ) : [];
  const hasHistory = appointmentsWithHistory.length > 0;

  // Calculate Available Time Slots for UI Generation
  let availableTimeSlots = [];
  if (bookingData.doctor_username && bookingData.date) {
    const doc = doctors.find(d => d.username === bookingData.doctor_username);
    const [year, month, day] = bookingData.date.split('-');
    const dateObj = new Date(year, month - 1, day);
    const dayName = getWeekdayIST(dateObj);
    const shift = doc?.schedule?.find(s => s.duty_days.includes(dayName));

    if (shift) {
      const parsedStart = parseShiftTime(shift.start_time);
      const parsedEnd = parseShiftTime(shift.end_time);
      availableTimeSlots = generateTimeSlots(parsedStart, parsedEnd);
    } else {
      // Fallback if doctor off duty - allow standard clinic hours
      availableTimeSlots = generateTimeSlots("09:00", "17:00");
    }
  }

  if (isRedirecting) {
    return (
      <Flex minH="100vh" bg="gray.50" align="center" justify="center" flexDir="column">
        <Spinner thickness="4px" speed="0.65s" emptyColor="gray.200" color="teal.500" size="xl" />
        <Text mt={4} fontSize="lg" color="teal.700" fontWeight="bold">{openedByReceptionist ? 'Booking confirmed! Redirecting to dashboard...' : 'Booking request received! Redirecting to portal...'}</Text>
      </Flex>
    );
  }

  return (
    <Flex minH="100vh" bg="bg.canvas" align="flex-start" justify="center" p={{ base: 4, md: 8 }}>
      <style>
        {`
          @keyframes pulse-green {
            0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(72, 187, 120, 0.7); }
            70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(72, 187, 120, 0); }
            100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(72, 187, 120, 0); }
          }
          .pulsing-dot { animation: pulse-green 2s infinite; }
        `}
      </style>
      <Box w="100%" maxW={verifiedPatient ? ((location.state?.skipOtp || localStorage.getItem('role') === 'receptionist' || !hasHistory) ? "800px" : "100%") : "500px"} bg="white" borderRadius="2xl" border="1px solid" borderColor="gray.200" borderTop="4px solid" borderTopColor="bitsGold.500" boxShadow="lg" p={{ base: 4, md: 6 }} transition="all 0.3s ease">
        <Button
          leftIcon={<FiArrowLeft />}
          variant="ghost"
          colorScheme="brand"
          mb={6}
          onClick={() => {
            const userRole = localStorage.getItem('role');
            const isReceptionist = location.state?.skipOtp || userRole === 'receptionist';
            if (verifiedPatient && !isReceptionist) {
              setShowBackConfirmModal(true);
            } else {
              if (location.state?.skipOtp) {
                navigate(-1);
              } else {
                navigate('/portal');
              }
            }
          }}
        >
          {location.state?.skipOtp ? 'Back to Dashboard' : 'Back to Portal'}
        </Button>

        <Flex align="center" mb={5}>
          <Icon as={FiCalendar} w={7} h={7} color="brand.600" mr={3} />
          <Heading as="h2" size="lg" color="brand.800">
            {(location.state?.skipOtp || localStorage.getItem('role') === 'receptionist') ? 'Book Patient Appointment' : 'Patient Portal'}
          </Heading>
        </Flex>

        {!verifiedPatient ? (
          <VStack spacing={4}>
            <Text color="gray.600" fontSize="sm" w="100%">
              Enter your Institute ID or PSRN No. to fetch your patient record and book an appointment. Once booked, please visit the reception desk to confirm your appointment and collect your prescription slip printout.
            </Text>
            <FormControl>
              <FormLabel color="gray.700">Institute ID / PSRN No.</FormLabel>
              <Input
                placeholder="e.g. 2025H1120147P"
                value={instituteId}
                onChange={(e) => setInstituteId(e.target.value.toUpperCase().slice(0, 13))}
                focusBorderColor="brand.500"
                size="md"
              />
            </FormControl>
            <Button
              colorScheme="brand"
              size="md"
              w="100%"
              borderRadius="lg"
              isLoading={verifying}
              onClick={() => handleVerify(instituteId)}
            >
              Verify Patient
            </Button>
          </VStack>
        ) : (
          <Box>
            {bookingFlow === 'dashboard' && (() => {
              const leftColumnContent = (
                <VStack spacing={4} align="stretch">
                  <Flex align="center" p={3} bg="brand.50" borderRadius="lg" border="1px solid" borderColor="brand.200">
                    <Icon as={FiCheckCircle} w={5} h={5} color="brand.600" mr={2.5} />
                    <Box>
                      <Text fontSize="xs" color="brand.700" fontWeight="bold">Verified Patient</Text>
                      <Text fontSize="md" color="brand.900" fontWeight="bold">{toTitleCase(verifiedPatient.name)}</Text>
                      <Text fontSize="xs" color="brand.600">ID: {verifiedPatient.institute_id}</Text>
                    </Box>
                  </Flex>

                  {familyMembers.length > 1 && (
                    <Box p={3} bg="white" borderRadius="lg" border="1px solid" borderColor="brand.200" boxShadow="xs">
                      <FormControl>
                        <FormLabel fontWeight="bold" color="brand.800" fontSize="xs" mb={1}>Who is this appointment for?</FormLabel>
                        <Select
                          value={verifiedPatient.institute_id}
                          onChange={(e) => {
                            const selected = familyMembers.find(f => f.institute_id === e.target.value);
                            if (selected) setVerifiedPatient(selected);
                          }}
                          focusBorderColor="brand.500"
                          size="sm"
                          bg="gray.50"
                        >
                          {familyMembers.map(member => (
                            <option key={member.institute_id} value={member.institute_id}>
                              {toTitleCase(member.name)} ({member.relation || 'Self'})
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                    </Box>
                  )}

                  {prevDoc && (
                    <Box p={3} bg="brand.50" borderRadius="lg" border="1px solid" borderColor="brand.200">
                      <Text fontSize="xs" color="brand.800" mb={2}>
                        You previously visited <strong>{toTitleCase(prevDoc.display_name)}</strong> ({prevDoc.department}).
                      </Text>
                      <Button
                        size="xs"
                        colorScheme="brand"
                        onClick={() => handleQuickBookClick(prevDoc.username)}
                      >
                        Book with {toTitleCase(prevDoc.display_name)} Again
                      </Button>
                    </Box>
                  )}

                  <Box bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="gray.200" boxShadow="xs">
                    <Heading size="xs" mb={3} color="brand.800" display="flex" alignItems="center">
                      <Box w="2.5" h="2.5" bg="green.400" borderRadius="full" mr={2} className="pulsing-dot" />
                      Doctors Available Today ({todayName})
                    </Heading>
                    {doctorsAvailableToday.length > 0 ? (
                      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={3}>
                        {doctorsAvailableToday.map((doc, idx) => {
                          const shift = doc.schedule.find(s => s.duty_days.includes(todayName));
                          return (
                            <GridItem key={idx}>
                              <Flex direction="column" justify="space-between" h="100%" p={3} bg="bg.subtle" borderRadius="lg" border="1px solid" borderColor="gray.200">
                                <Box mb={2}>
                                  <Text fontWeight="bold" fontSize="xs" color="brand.900">{toTitleCase(doc.display_name)} ({doc.department})</Text>
                                  <Badge colorScheme="green" mt={1.5} borderRadius="md" textTransform="none" fontSize="2xs">
                                    Today: {shift.start_time} - {shift.end_time}
                                  </Badge>
                                </Box>
                                <Button
                                  w="100%"
                                  colorScheme="brand"
                                  size="xs"
                                  variant="solid"
                                  onClick={() => handleQuickBookClick(doc.username)}
                                >
                                  Book Now
                                </Button>
                              </Flex>
                            </GridItem>
                          )
                        })}
                      </Grid>
                    ) : (
                      <Text color="gray.500" fontSize="xs">No doctors are officially scheduled for today.</Text>
                    )}
                  </Box>

                  <Flex direction="column" align="center" bg="gray.50" p={4} borderRadius="lg" border="1px dashed" borderColor="gray.300">
                    <Text color="gray.600" mb={2} textAlign="center" fontSize="xs">Don't see your doctor or want to plan ahead instead?</Text>
                    <Button size="sm" colorScheme="gray" variant="outline" onClick={handleFutureBookingClick}>
                      Schedule for a Later Date
                    </Button>
                  </Flex>
                </VStack>
              );

              const userRole = localStorage.getItem('role');
              const isReceptionist = userRole === 'receptionist';

              if (isReceptionist) {
                return (
                  <VStack spacing={4} align="stretch" maxW="800px" mx="auto" w="100%">
                    {leftColumnContent}
                  </VStack>
                );
              }

              if (hasHistory) {
                return (
                  <Grid templateColumns={{ base: '1fr', lg: '3.5fr 6.5fr' }} gap={6} alignItems="start">
                    <GridItem>
                      {leftColumnContent}
                    </GridItem>
                    <GridItem>
                      <Box bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="teal.100" boxShadow="sm">
                        <Heading size="xs" mb={3} color="teal.800" display="flex" alignItems="center">
                          <Icon as={FiCalendar} mr={2} /> My Visit History
                        </Heading>
                        <Accordion allowMultiple>
                          {appointmentsWithHistory.slice().reverse().map((app, idx) => (
                            <AccordionItem key={idx} borderRadius="md" border="1px solid" borderColor="gray.200" mb={2}>
                              <h2>
                                <AccordionButton py={1.5} _expanded={{ bg: "gray.50" }}>
                                  <Box flex="1" textAlign="left" fontWeight="bold" color="gray.700" fontSize="xs">
                                    {formatDateTimeIST(app.time)} - {toTitleCase(app.doctor_name)}
                                  </Box>
                                  <Badge
                                    colorScheme={
                                      app.status === 'completed' ? "green" :
                                        app.status === 'cancelled' ? "red" : "blue"
                                    }
                                    mr={3}
                                    fontSize="9px"
                                    textTransform="none"
                                  >
                                    {app.status === 'completed' ? "Completed" :
                                      app.status === 'cancelled' ? "Cancelled" : "In Progress"}
                                  </Badge>
                                  <AccordionIcon w={3.5} h={3.5} />
                                </AccordionButton>
                              </h2>
                              <AccordionPanel pb={3} bg="gray.50">
                                <Box mb={3}>
                                  <EMRHistoryDisplay emrData={app.emr_data} legacyApp={{ ...verifiedPatient, ...app }} />
                                </Box>
                                <Accordion allowToggle mt={3}>
                                  <AccordionItem border="1px solid" borderColor="gray.200" borderRadius="md" bg="white">
                                    {({ isExpanded }) => (
                                      <>
                                        <h2>
                                          <AccordionButton _expanded={{ bg: "gray.50" }} py={1.5} borderRadius="md">
                                            <Flex flex="1" justify="space-between" align="center">
                                              <Text fontWeight="bold" fontSize="xs" color="brand.700">
                                                OPD Card / Prescription Slip Preview
                                              </Text>
                                              <Flex align="center" gap={2}>
                                                <AccordionIcon w={3.5} h={3.5} />
                                              </Flex>
                                            </Flex>
                                          </AccordionButton>
                                        </h2>
                                        <AccordionPanel pb={3}>
                                          <Box overflowX="auto" w="100%">
                                            {isExpanded && (
                                              <PrescriptionSlip prescriptionData={{ ...verifiedPatient, ...app, emr_data: app.emr_data }} isPreview={false} />
                                            )}
                                          </Box>
                                        </AccordionPanel>
                                      </>
                                    )}
                                  </AccordionItem>
                                </Accordion>
                              </AccordionPanel>
                            </AccordionItem>
                          ))}
                        </Accordion>
                      </Box>
                    </GridItem>
                  </Grid>
                );
              }

              // One-column layout fallback when there is no history
              return (
                <VStack spacing={4} align="stretch" maxW="800px" mx="auto">
                  {leftColumnContent}
                  <Box p={3} bg="orange.50" borderRadius="lg" border="1px solid" borderColor="orange.200">
                    <Flex align="center">
                      <Icon as={FiAlertTriangle} color="orange.500" w={4} h={4} mr={2} />
                      <Box>
                        <Text fontWeight="bold" color="orange.800" fontSize="xs">No Visit History Available</Text>
                        <Text fontSize="10px" color="orange.700">You do not have any past medical visits or prescriptions recorded in our system yet.</Text>
                      </Box>
                    </Flex>
                  </Box>
                </VStack>
              );
            })()}

            {bookingFlow === 'quick_confirm' && (
              <Box bg="white" p={8} borderRadius="xl" border="1px solid" borderColor="brand.200" boxShadow="sm" maxW="600px" mx="auto">
                <Heading size="md" color="brand.800" mb={6} textAlign="center">Immediate Booking Confirmation</Heading>
                <form onSubmit={handleBooking}>
                  <VStack spacing={5} align="stretch">
                    <Box bg="gray.50" p={4} borderRadius="md" border="1px solid" borderColor="gray.200">
                      <Text fontSize="sm" color="gray.500">Selected Doctor</Text>
                      {(() => {
                        const d = doctors.find(doc => doc.username === bookingData.doctor_username);
                        return <Text fontSize="lg" fontWeight="bold" color="gray.800">{toTitleCase(d?.display_name)} ({d?.department})</Text>;
                      })()}
                    </Box>
                    <Box bg="gray.50" p={4} borderRadius="md" border="1px solid" borderColor="gray.200">
                      <Text fontSize="sm" color="gray.500">Selected Date</Text>
                      <Text fontSize="lg" fontWeight="bold" color="gray.800">{bookingData.date} ({todayName})</Text>
                    </Box>

                    <FormControl isRequired>
                      <Flex justify="space-between" align="center" mb={2}>
                        <FormLabel color="gray.700" m={0}>Confirm Time Slot</FormLabel>
                        <Tooltip label="Refresh slot availability">
                          <IconButton
                            aria-label="Refresh slots"
                            icon={<FiRefreshCw />}
                            size="sm"
                            variant="ghost"
                            colorScheme="teal"
                            onClick={() => fetchFullSlots(bookingData.doctor_username, bookingData.date)}
                            isDisabled={!bookingData.date || !bookingData.doctor_username}
                          />
                        </Tooltip>
                      </Flex>
                      <Select
                        value={bookingData.timeSlot}
                        onChange={(e) => setBookingData({ ...bookingData, timeSlot: e.target.value })}
                        focusBorderColor="brand.500"
                        size="md"
                        bg="white"
                      >
                        {availableTimeSlots.map((slot, idx) => {
                          const [h, m] = slot.split(':');
                          const hours = parseInt(h);
                          const ampm = hours >= 12 ? 'PM' : 'AM';
                          const displayH = hours % 12 || 12;
                          const displayTime = `${displayH}:${m} ${ampm}`;
                          const isFull = fullSlots.includes(slot);
                          return (
                            <option key={idx} value={slot} disabled={isFull} style={isFull ? { color: 'red' } : {}}>
                              {displayTime} {isFull ? '(Full)' : ''}
                            </option>
                          );
                        })}
                      </Select>
                      <Text fontSize="xs" color="gray.500" mt={2}>
                        We have automatically selected the nearest available slot for you.
                      </Text>
                    </FormControl>

                    {(() => {
                      const isDocOnLeave = bookingData.doctor_username && bookingData.date && leaves.find(l =>
                        l.doctor_username === bookingData.doctor_username &&
                        bookingData.date >= l.start_date &&
                        bookingData.date <= l.end_date
                      );
                      if (isDocOnLeave) {
                        return (
                          <Text color="red.500" fontSize="xs" fontWeight="bold" textAlign="center" alignSelf="center">
                            ⚠️ Doctor is on leave on this day. Booking is blocked.
                          </Text>
                        );
                      }
                      return null;
                    })()}

                    <Flex gap={4} mt={4}>
                      <Button flex="1" size="md" variant="outline" onClick={() => setBookingFlow('dashboard')}>
                        Cancel
                      </Button>
                      <Button
                        flex="2"
                        size="md"
                        colorScheme="brand"
                        type="submit"
                        isLoading={bookingLoading}
                        isDisabled={!!(bookingData.doctor_username && bookingData.date && leaves.find(l => l.doctor_username === bookingData.doctor_username && bookingData.date >= l.start_date && bookingData.date <= l.end_date))}
                      >
                        Confirm & Book
                      </Button>
                    </Flex>
                  </VStack>
                </form>
              </Box>
            )}

            {bookingFlow === 'future' && (
              <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={8}>
                <GridItem>
                  <VStack spacing={6} align="stretch" bg="gray.50" p={6} borderRadius="xl" border="1px solid" borderColor="gray.100">
                    <Flex justify="space-between" align="center">
                      <Heading size="sm" color="gray.700">Advanced Booking</Heading>
                      <Button size="sm" variant="ghost" onClick={() => setBookingFlow('dashboard')}>Go Back</Button>
                    </Flex>
                    <Divider />
                    <form onSubmit={handleBooking}>
                      <VStack spacing={5}>
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontSize="sm">Select Doctor</FormLabel>
                          <Select
                            placeholder="Choose a doctor"
                            value={bookingData.doctor_username}
                            onChange={handleDoctorChange}
                            focusBorderColor="teal.500"
                            size="md"
                            bg="white"
                          >
                            {doctors.map((doc, idx) => (
                              <option key={idx} value={doc.username}>
                                {toTitleCase(doc.display_name)} ({doc.department})
                              </option>
                            ))}
                          </Select>
                        </FormControl>
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontSize="sm">Appointment Date</FormLabel>
                          <Input
                            type="date"
                            value={bookingData.date}
                            onChange={handleDateChange}
                            focusBorderColor="teal.500"
                            size="md"
                            bg="white"
                            min={process.env.NODE_ENV === 'test' ? undefined : todayStr}
                          />
                        </FormControl>

                        {(() => {
                          const isDocOnLeave = bookingData.doctor_username && bookingData.date && leaves.find(l =>
                            l.doctor_username === bookingData.doctor_username &&
                            bookingData.date >= l.start_date &&
                            bookingData.date <= l.end_date
                          );
                          if (isDocOnLeave) {
                            return (
                              <Text color="red.500" fontSize="xs" fontWeight="bold" textAlign="center" alignSelf="center">
                                ⚠️ Doctor is on leave on this day. Booking is blocked.
                              </Text>
                            );
                          }
                          return null;
                        })()}

                        <FormControl isRequired isDisabled={!bookingData.date || !bookingData.doctor_username || !!(bookingData.doctor_username && bookingData.date && leaves.find(l => l.doctor_username === bookingData.doctor_username && bookingData.date >= l.start_date && bookingData.date <= l.end_date))}>
                          <Flex justify="space-between" align="center" mb={2}>
                            <FormLabel color="gray.700" m={0} fontSize="sm">Time Slot</FormLabel>
                            <Tooltip label="Refresh slot availability">
                              <IconButton
                                aria-label="Refresh slots"
                                icon={<FiRefreshCw />}
                                size="sm"
                                variant="ghost"
                                colorScheme="teal"
                                onClick={() => fetchFullSlots(bookingData.doctor_username, bookingData.date)}
                                isDisabled={!bookingData.date || !bookingData.doctor_username}
                              />
                            </Tooltip>
                          </Flex>
                          <Select
                            placeholder="Select a time slot"
                            value={bookingData.timeSlot}
                            onChange={(e) => setBookingData({ ...bookingData, timeSlot: e.target.value })}
                            focusBorderColor="teal.500"
                            size="md"
                            bg="white"
                          >
                            {availableTimeSlots.map((slot, idx) => {
                              const [h, m] = slot.split(':');
                              const hours = parseInt(h);
                              const ampm = hours >= 12 ? 'PM' : 'AM';
                              const displayH = hours % 12 || 12;
                              const displayTime = `${displayH}:${m} ${ampm}`;
                              const isFull = fullSlots.includes(slot);
                              return (
                                <option key={idx} value={slot} disabled={isFull} style={isFull ? { color: 'red' } : {}}>
                                  {displayTime} {isFull ? '(Full)' : ''}
                                </option>
                              );
                            })}
                          </Select>
                        </FormControl>

                        {scheduleWarning && (
                          <Alert status="warning" borderRadius="md" flexDirection="column" alignItems="flex-start">
                            <Flex align="center">
                              <AlertIcon />
                              <Text>{scheduleWarning}</Text>
                            </Flex>
                            {alternativeDoctor && (
                              <Box mt={3} ml={7}>
                                <Text fontSize="sm" mb={2} color="orange.800">
                                  However, <strong>{toTitleCase(alternativeDoctor.display_name)}</strong> is available in the {alternativeDoctor.department} department today.
                                </Text>
                                <Button size="sm" colorScheme="orange" onClick={handleSwitchAlternative}>
                                  Switch to {toTitleCase(alternativeDoctor.display_name)}
                                </Button>
                              </Box>
                            )}
                          </Alert>
                        )}

                        {bookingData.date && (() => {
                          const today = new Date();
                          const localTodayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                          return bookingData.date > localTodayStr;
                        })() && (
                            <Alert status="warning" borderRadius="md" mt={3}>
                              <AlertIcon />
                              <Box>
                                <Text fontSize="sm" fontWeight="bold">Future Date Warning</Text>
                                <Text fontSize="sm">
                                  You are scheduling an appointment for a later date ({bookingData.date}). Please review your booking details with the Hospital Receptionist before confirming.
                                </Text>
                              </Box>
                            </Alert>
                          )}
                        <Button
                          type="submit"
                          colorScheme="brand"
                          size="md"
                          w="100%"
                          borderRadius="lg"
                          mt={4}
                          isLoading={bookingLoading}
                          loadingText="Confirming..."
                          isDisabled={!!(bookingData.doctor_username && bookingData.date && leaves.find(l => l.doctor_username === bookingData.doctor_username && bookingData.date >= l.start_date && bookingData.date <= l.end_date))}
                        >
                          Confirm Appointment
                        </Button>
                        <Text fontSize="xs" color="gray.500" textAlign="center" mt={2} px={4}>
                          *Note: Exact timing is an estimate and is subject to the live clinic queue.
                        </Text>
                      </VStack>
                    </form>
                  </VStack>
                </GridItem>
                <GridItem display="flex" flexDirection="column" gap={6}>
                  <Box bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm" overflow="hidden">
                    <Accordion allowMultiple>
                      <AccordionItem border="none">
                        <h2>
                          <AccordionButton _expanded={{ bg: "gray.100" }} p={4}>
                            <Box flex="1" textAlign="left" fontWeight="bold" color="gray.700">
                              View Full Visiting Doctors Schedule
                            </Box>
                            <AccordionIcon />
                          </AccordionButton>
                        </h2>
                        <AccordionPanel pb={4} bg="white">
                          {doctors.length > 0 ? (
                            <VStack align="stretch" spacing={4}>
                              {doctors.map((doc, idx) => (
                                <Box key={idx} borderBottom="1px solid" borderColor="gray.100" pb={3}>
                                  <Text fontWeight="bold" color="gray.700">{toTitleCase(doc.display_name)} ({doc.department})</Text>
                                  {doc.schedule && doc.schedule.length > 0 ? (
                                    doc.schedule.map((shift, s_idx) => (
                                      <Text key={s_idx} fontSize="sm" color="gray.600">
                                        • {shift.duty_days.join(", ")}: {shift.start_time} - {shift.end_time}
                                      </Text>
                                    ))
                                  ) : (
                                    <Text fontSize="sm" color="gray.500">• No schedule assigned</Text>
                                  )}
                                </Box>
                              ))}
                            </VStack>
                          ) : (
                            <Text fontSize="sm" color="gray.500">Loading schedule...</Text>
                          )}
                        </AccordionPanel>
                      </AccordionItem>
                    </Accordion>
                  </Box>
                </GridItem>
              </Grid>
            )}
          </Box>
        )}
      </Box>

      {/* Billing Warning Modal */}
      <Modal isOpen={showBillingWarning} onClose={() => setShowBillingWarning(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="red.600" display="flex" alignItems="center">
            <Icon as={FiAlertTriangle} mr={2} />
            Pending Bill Notice
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <Text>
              You have a pending bill for a previous visit or lab test. We recommend visiting the <strong>Medical Counter</strong> to clear your dues.
            </Text>
            <Text mt={3} fontWeight="bold">
              Do you still want to proceed with booking a new appointment?
            </Text>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowBillingWarning(false)}>Cancel</Button>
            <Button colorScheme="red" ml={3} onClick={handleProceedWithWarning}>
              Proceed to Book
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Future Booking Warning Modal */}
      <Modal isOpen={showFutureBookingWarning} onClose={() => setShowFutureBookingWarning(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="orange.600" display="flex" alignItems="center">
            <Icon as={FiAlertTriangle} mr={2} />
            Schedule Notice
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <Text>
              The Doctor might or might not be available at your selected date and time. Please refer to the visiting doctor schedule to ensure you are booking the right slot.
            </Text>
            <Text mt={3} fontWeight="bold">
              Do you want to proceed with advanced booking?
            </Text>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowFutureBookingWarning(false)}>Cancel</Button>
            <Button colorScheme="orange" ml={3} onClick={handleProceedWithFutureBooking}>
              Proceed
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Back Confirmation Modal */}
      <Modal isOpen={showBackConfirmModal} onClose={() => setShowBackConfirmModal(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="teal.800" display="flex" alignItems="center">
            <Icon as={FiAlertTriangle} mr={2} color="orange.400" />
            Exit Patient Portal
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <Text>
              Are you sure you want to go back to the verification screen? If you go back, you will have to enter the OTP and verify your identity again to book or view appointments.
            </Text>
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button variant="ghost" onClick={() => setShowBackConfirmModal(false)}>Stay Here</Button>
            <Button colorScheme="teal" ml={3} onClick={() => {
              setShowBackConfirmModal(false);
              setVerifiedPatient(null);
              setInstituteId('');
              setBookingFlow('dashboard');
              navigate('/portal');
            }}>
              Yes, Go Back
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Warning Modal for Active Appointments */}
      <Modal isOpen={showWarningModal} onClose={() => setShowWarningModal(false)} isCentered>
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent>
          <ModalHeader color="orange.600">Active Appointments Detected</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Text>You already have an active appointment with the following doctor(s):</Text>
              <VStack align="stretch" pl={4} spacing={2}>
                {activeAppointments.map((appt, idx) => (
                  <Text key={idx} fontWeight="bold" color="gray.700">
                    • {toTitleCase(appt.doctor_name)} (Waiting)
                  </Text>
                ))}
              </VStack>
              <Text mt={2}>
                Are you sure you want to proceed with booking another appointment with <b>{toTitleCase(doctors.find(d => d.username === bookingData.doctor_username)?.display_name || bookingData.doctor_username)}</b>?
              </Text>
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setShowWarningModal(false)}>
              Cancel
            </Button>
            <Button colorScheme="orange" onClick={() => proceedWithBooking()} isLoading={bookingLoading}>
              Yes, Proceed
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* OTP Verification Modal */}
      <Modal isOpen={showOtpModal} onClose={() => setShowOtpModal(false)} isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="teal.800">Verify Your Identity</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <VStack spacing={4}>
              <Box p={4} bg="teal.50" borderRadius="md" w="100%">
                <Text fontSize="sm" color="teal.800" textAlign="center">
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

                    // Allow only digits and max 4 length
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
            <Button colorScheme="teal" ml={3} isLoading={verifyingOtp} onClick={handleVerifyOtp}>
              Verify OTP
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      {/* Slot Warning Modal */}
      <Modal isOpen={showSlotWarningModal} onClose={() => setShowSlotWarningModal(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader color="yellow.600">
            <Flex align="center">
              <Icon as={FiAlertTriangle} mr={2} />
              Booking Warning
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Alert status="warning" borderRadius="md">
              <AlertIcon />
              {slotWarningMessage}
            </Alert>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" onClick={() => setShowSlotWarningModal(false)}>Cancel</Button>
            <Button colorScheme="yellow" ml={3} onClick={() => {
              setShowSlotWarningModal(false);
              proceedWithBooking(true);
            }}>
              Acknowledge & Proceed
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>



    </Flex>
  );
};

export default PatientBooking;
