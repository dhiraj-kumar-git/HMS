import React, { useState } from "react";
import {
  Box,
  Button,
  Input,
  Stack,
  Heading,
  FormControl,
  FormLabel,
  Select,
  useToast,
  Text,
  IconButton,
  Flex,
  InputGroup,
  InputLeftAddon,
  SimpleGrid
} from "@chakra-ui/react";
import { FiPlus, FiTrash2, FiUserPlus, FiCalendar } from "react-icons/fi";
import axios from "axios";
import CryptoJS from "crypto-js";
import BASE_URL from '../../utils/Config';
import { SectionCard, FormSection } from '../../components/ui';

const DEFAULT_SCHEDULE = {
  duty_days: [],
  start_hr: "09", start_min: "00", start_ampm: "AM",
  end_hr: "05", end_min: "00", end_ampm: "PM"
};

export default function CreateUser() {
  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    role: "",
    display_name: "",
    department: "",
    schedule: [{ ...DEFAULT_SCHEDULE }]
  });
  const toast = useToast();

  const hashPassword = async (password) => {
    return CryptoJS.SHA256(password).toString(CryptoJS.enc.Hex);
  };

  const handleAddUser = async () => {
    const { username, password, role, display_name, department, schedule } = newUser;

    const cleanName = display_name.trim();

    if (!cleanName) {
      return toast({
        title: role === "doctor" ? "Doctor Name required" : "Display Name required",
        description:
          role === "doctor"
            ? "Please enter doctor's name (Dr. is added automatically)"
            : "Please enter display name",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
    }

    if (
      !username ||
      !password ||
      !role ||
      (role === "doctor" && !department)
    ) {
      return toast({
        title: "All fields are required!",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
    }

    let finalSchedule = [];

    if (role === "doctor") {
      const isValidSchedule = schedule.every(
        s => s.duty_days.length > 0 && s.start_hr && s.end_hr
      );

      if (!isValidSchedule) {
        return toast({
          title: "Incomplete Schedule",
          description: "Please assure every shift has defined days and timings.",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }

      const convertToMins = (hr, min, ampm) => {
        let h = parseInt(hr, 10);
        if (ampm === "PM" && h !== 12) h += 12;
        if (ampm === "AM" && h === 12) h = 0;
        return h * 60 + parseInt(min, 10);
      };

      const hasTimeError = schedule.some(s => {
        const startMins = convertToMins(s.start_hr, s.start_min, s.start_ampm);
        const endMins = convertToMins(s.end_hr, s.end_min, s.end_ampm);
        return startMins >= endMins;
      });

      if (hasTimeError) {
        return toast({
          title: "Invalid Shift Timing",
          description: "End time must be strictly after Start time for every shift.",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      }

      // Check for overlapping shifts — only flag if two shifts share a common day AND their times overlap
      const hasOverlap = schedule.some((a, i) =>
        schedule.some((b, j) => {
          if (i >= j) return false; // only compare each unique pair once
          // First: do they share any common duty day?
          const sharedDay = a.duty_days.some(day => b.duty_days.includes(day));
          if (!sharedDay) return false; // different days — no conflict
          // Second: do their time windows overlap?
          const aStart = convertToMins(a.start_hr, a.start_min, a.start_ampm);
          const aEnd = convertToMins(a.end_hr, a.end_min, a.end_ampm);
          const bStart = convertToMins(b.start_hr, b.start_min, b.start_ampm);
          const bEnd = convertToMins(b.end_hr, b.end_min, b.end_ampm);
          return aStart < bEnd && bStart < aEnd;
        })
      );

      if (hasOverlap) {
        return toast({
          title: "Overlapping Shifts Detected",
          description: "Two or more shifts have overlapping time ranges. Please review and correct the shift timings before saving.",
          status: "warning",
          duration: 5000,
          isClosable: true,
        });
      }

      finalSchedule = schedule.map(s => ({
        duty_days: s.duty_days,
        start_time: `${s.start_hr}:${s.start_min} ${s.start_ampm}`,
        end_time: `${s.end_hr}:${s.end_min} ${s.end_ampm}`
      }));
    }

    try {
      const token = localStorage.getItem("token");
      const hashedPassword = await hashPassword(newUser.password);

      const finalDisplayName =
        role === "doctor"
          ? `Dr. ${cleanName}`
          : cleanName;

      await axios.post(`${BASE_URL}/create_user`, {
        ...newUser,
        display_name: finalDisplayName,
        password: hashedPassword,
        schedule: finalSchedule
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast({
        title: "User created successfully!",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      setNewUser({
        username: "",
        password: "",
        role: "",
        display_name: "",
        department: "",
        schedule: [{ ...DEFAULT_SCHEDULE }]
      });

    } catch (error) {
      const errMsg = error.response?.data?.error || error.response?.data?.message || error.message;
      toast({
        title: errMsg === "User already exists" ? "Username already exists" : "Error adding user",
        description: errMsg === "User already exists"
          ? `The username "${newUser.username}" already exists. Please choose a different username.`
          : errMsg,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  return (
    <SectionCard maxW="1120px" w="full" mx="auto" p={{ base: 4, md: 6 }}>
      <Flex justify="space-between" align="center" mb={4}>
        <Box>
          <Heading size="md" color="brand.800">
            Create User
          </Heading>
          <Text fontSize="xs" color="gray.500">
            Provision staff credentials and configure doctor consultation schedules.
          </Text>
        </Box>
      </Flex>

      <Box
        as="form"
        onSubmit={(e) => {
          e.preventDefault();
          handleAddUser();
        }}
      >
        <SimpleGrid columns={{ base: 1, lg: newUser.role === "doctor" ? 2 : 1 }} spacing={5} alignItems="start">
          <FormSection title="Account Details & Role" subtitle="Role assignment and login credentials" icon={FiUserPlus}>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3.5}>
              <FormControl>
                <FormLabel>Role</FormLabel>
                <Select
                  placeholder="Select role"
                  value={newUser.role}
                  onChange={(e) =>
                    setNewUser({ ...newUser, role: e.target.value })
                  }
                >
                  <option value="receptionist">Receptionist</option>
                  <option value="doctor">Doctor</option>
                  <option value="medical_store">Medical Store</option>
                  <option value="lab_staff">Lab Staff</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>
                  {newUser.role === "doctor" ? "Doctor Name" : "Display Name"}
                </FormLabel>

                {newUser.role === "doctor" ? (
                  <InputGroup size="sm">
                    <InputLeftAddon
                      children="Dr."
                      bg="bg.subtle"
                      color="brand.800"
                      fontWeight="semibold"
                    />
                    <Input
                      placeholder="Enter Doctor Name"
                      value={newUser.display_name}
                      onChange={(e) =>
                        setNewUser({ ...newUser, display_name: e.target.value })
                      }
                      borderLeftRadius="0"
                    />
                  </InputGroup>
                ) : (
                  <Input
                    placeholder="Enter Display Name"
                    value={newUser.display_name}
                    onChange={(e) =>
                      setNewUser({ ...newUser, display_name: e.target.value })
                    }
                  />
                )}
              </FormControl>

              <FormControl>
                <FormLabel>Username</FormLabel>
                <Input
                  autoComplete="username"
                  placeholder="Enter username"
                  value={newUser.username}
                  onChange={(e) =>
                    setNewUser({ ...newUser, username: e.target.value })
                  }
                />
              </FormControl>

              <FormControl>
                <FormLabel>Password</FormLabel>
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter password"
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser({ ...newUser, password: e.target.value })
                  }
                />
              </FormControl>
            </SimpleGrid>

            <Flex justify="flex-end" mt={5}>
              <Button
                type="submit"
                size="md"
                px={8}
                colorScheme="brand"
              >
                Add User
              </Button>
            </Flex>
          </FormSection>

          {newUser.role === "doctor" && (
            <FormSection title="Doctor Department & Shifts" subtitle="Duty days and consultation timings" icon={FiCalendar} accent="bitsGold">
              <Stack spacing={3.5}>
                <Flex gap={3} align="flex-end" wrap="wrap">
                  <FormControl flex="1" minW="200px">
                    <FormLabel>Department Name</FormLabel>
                    <Select
                      placeholder="Select department"
                      value={newUser.department}
                      onChange={(e) =>
                        setNewUser({ ...newUser, department: e.target.value })
                      }
                    >
                      <option value="Ayurvedic">Ayurvedic</option>
                      <option value="Dentist">Dentist</option>
                      <option value="Dermatologist">Dermatologist</option>
                      <option value="ENT">ENT</option>
                      <option value="Gynaecology">Gynaecology</option>
                      <option value="Homeopathic">Homeopathic</option>
                      <option value="Orthopaedics">Orthopaedics</option>
                      <option value="Paediatrician">Paediatrician</option>
                    </Select>
                  </FormControl>
                  <Button
                    type="button"
                    size="sm"
                    colorScheme="brand"
                    variant="outline"
                    leftIcon={<FiPlus />}
                    onClick={() => setNewUser(prev => ({ ...prev, schedule: [...prev.schedule, { ...DEFAULT_SCHEDULE }] }))}
                  >
                    Add Shift
                  </Button>
                </Flex>

                {newUser.schedule.map((shift, idx) => (
                  <Box key={idx} p={3} bg="bg.subtle" border="1px solid" borderColor="gray.200" borderRadius="lg">
                    <Flex justify="space-between" align="center" mb={2}>
                      <Text fontSize="xs" fontWeight="bold" color="brand.800" textTransform="uppercase">Shift {idx + 1}</Text>
                      {newUser.schedule.length > 1 && (
                        <IconButton
                          type="button"
                          size="xs"
                          colorScheme="red"
                          variant="ghost"
                          aria-label="Remove shift"
                          icon={<FiTrash2 />}
                          onClick={() => {
                            const updated = [...newUser.schedule];
                            updated.splice(idx, 1);
                            setNewUser(prev => ({ ...prev, schedule: updated }));
                          }}
                        />
                      )}
                    </Flex>

                    <Box mb={2.5}>
                      <Text fontSize="xs" fontWeight="semibold" color="gray.600" mb={1.5}>
                        Duty Days
                      </Text>
                      <Flex wrap="wrap" gap={2}>
                        {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => (
                          <label
                            key={day}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              cursor: "pointer",
                              fontSize: "13px",
                            }}
                          >
                            <input
                              type="checkbox"
                              style={{
                                marginRight: "5px",
                                cursor: "pointer",
                                width: "14px",
                                height: "14px",
                              }}
                              checked={shift.duty_days.includes(day)}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                setNewUser((prev) => {
                                  const updated = [...prev.schedule];
                                  const currentDays = updated[idx].duty_days || [];

                                  updated[idx] = {
                                    ...updated[idx],
                                    duty_days: isChecked
                                      ? [...currentDays, day]
                                      : currentDays.filter((d) => d !== day),
                                  };

                                  return { ...prev, schedule: updated };
                                });
                              }}
                            />
                            {day.slice(0, 3)}
                          </label>
                        ))}
                      </Flex>
                    </Box>

                    <Flex wrap="wrap" gap={3} align="flex-start">
                      <FormControl w="auto">
                        <FormLabel>Start Time</FormLabel>
                        <Flex gap={1.5}>
                          <Select size="sm" w="66px" value={shift.start_hr} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], start_hr: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            {[...Array(12).keys()].map(i => {
                              const val = String(i + 1).padStart(2, '0');
                              return <option key={val} value={val}>{val}</option>;
                            })}
                          </Select>
                          <Select size="sm" w="66px" value={shift.start_min} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], start_min: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            {["00", "15", "30", "45"].map(min => (
                              <option key={min} value={min}>{min}</option>
                            ))}
                          </Select>
                          <Select size="sm" w="66px" value={shift.start_ampm} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], start_ampm: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </Select>
                        </Flex>
                      </FormControl>

                      <FormControl w="auto">
                        <FormLabel>End Time</FormLabel>
                        <Flex gap={1.5}>
                          <Select size="sm" w="66px" value={shift.end_hr} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], end_hr: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            {[...Array(12).keys()].map(i => {
                              const val = String(i + 1).padStart(2, '0');
                              return <option key={val} value={val}>{val}</option>;
                            })}
                          </Select>
                          <Select size="sm" w="66px" value={shift.end_min} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], end_min: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            {["00", "15", "30", "45"].map(min => (
                              <option key={min} value={min}>{min}</option>
                            ))}
                          </Select>
                          <Select size="sm" w="66px" value={shift.end_ampm} onChange={(e) => {
                            setNewUser(prev => {
                              const updated = [...prev.schedule];
                              updated[idx] = { ...updated[idx], end_ampm: e.target.value };
                              return { ...prev, schedule: updated };
                            });
                          }}>
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </Select>
                        </Flex>
                      </FormControl>
                    </Flex>
                  </Box>
                ))}
              </Stack>
            </FormSection>
          )}
        </SimpleGrid>
      </Box>
    </SectionCard>
  );
}
