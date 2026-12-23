import React, { useState } from "react";
import {
  Flex,
  Box,
  Button,
  Input,
  Stack,
  Heading,
  Text,
  Icon,
  InputGroup,
  InputLeftElement,
  Image,
  FormControl,
  FormErrorMessage,
} from "@chakra-ui/react";
import { FaLock, FaUser } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import CryptoJS from "crypto-js";
import BASE_URL from '../../utils/Config';

import bitsLogo from "../../assets/bits-logo.png";
import medicalCenterBg from "../../assets/medical-center.jpg";

function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const hashPassword = async (password) => {
    return CryptoJS.SHA256(password).toString(CryptoJS.enc.Hex);
  };

  const handleLogin = async () => {
    let errors = {};
    if (!username.trim()) errors.username = "Username is required";
    if (!password.trim()) errors.password = "Password is required";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setError("");
    setLoading(true);
    try {
      const hashedPassword = await hashPassword(password);
      const response = await axios.post(`${BASE_URL}/login`, {
        username,
        password: hashedPassword,
      });
      if (response.status === 200) {
        const { access_token, role, session_id } = response.data;
        localStorage.setItem("token", access_token);
        localStorage.setItem("username", username);
        localStorage.setItem("role", role);
        localStorage.setItem("session_id", session_id);
        onLogin(username, role, session_id);
        navigate("/dashboard");
      }
    } catch (err) {
      if (err.response?.status === 401) {
        setError("Invalid username or password");
      } else {
        setError("An error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex
      direction="column"
      w="100%"
      minH="100vh"
      bg="bg.canvas"
      overflow="hidden"
      bgSize="cover"
      bgPos="center"
      bgImage={`url(${medicalCenterBg})`}
    >
      <Flex flex="1" align="center" justify="center" p={4} bg="rgba(12, 39, 86, 0.38)">
        <Box
          bg="white"
          borderRadius="2xl"
          boxShadow="2xl"
          borderTop="4px solid"
          borderTopColor="bitsGold.500"
          p={{ base: 6, md: 8 }}
          maxW="md"
          w="full"
        >
          <Image
            src={bitsLogo}
            alt="BITS Pilani"
            boxSize="72px"
            objectFit="contain"
            mx="auto"
            mb={3}
          />
          <Heading size="lg" mb={1} textAlign="center" color="brand.800">
            Login to BITS MED-C
          </Heading>
          <Text fontSize="xs" fontWeight="semibold" color="gray.500" textAlign="center" mb={6}>
            Pilani Medical Centre
          </Text>

          {error && (
            <Text color="red.500" mb="4" fontWeight="bold" textAlign="center">
              {error}
            </Text>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin();
            }}
          >
            <Stack spacing="4">
              {/* Username Field */}
              <FormControl isInvalid={fieldErrors.username}>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FaUser} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    id="login-username"
                    name="username"
                    autoComplete="username"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    bg="gray.100"
                  />
                </InputGroup>
                {fieldErrors.username && (
                  <FormErrorMessage>{fieldErrors.username}</FormErrorMessage>
                )}
              </FormControl>

              {/* Password Field */}
              <FormControl isInvalid={fieldErrors.password}>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FaLock} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    id="login-password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    bg="gray.100"
                  />
                </InputGroup>
                {fieldErrors.password && (
                  <FormErrorMessage>{fieldErrors.password}</FormErrorMessage>
                )}
              </FormControl>

              <Button
                type="submit"
                colorScheme="brand"
                size="lg"
                isLoading={loading}
              >
                Login
              </Button>
            </Stack>
          </form>

          <Button
            type="button"
            variant="ghost"
            colorScheme="gray"
            size="sm"
            w="full"
            onClick={() => navigate('/portal')}
            mt={4}
          >
            Back to Patient Portal
          </Button>
        </Box>
      </Flex>
    </Flex>
  );
}

export default Login;
