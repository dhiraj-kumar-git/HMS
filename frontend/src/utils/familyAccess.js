// Reception staff use their normal login. A portal visitor instead uses the short-lived token returned after a
// successful OTP: a family token (family records and booking) or a registration token (new staff sign-up).
// Pages keep these tokens in memory only.

export const staffAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const familyTokenHeaders = (familyToken) => (familyToken ? { 'X-Family-Token': familyToken } : {});

export const registrationTokenHeaders = (token) => (token ? { 'X-Registration-Token': token } : {});

// True when the server wants a fresh OTP because the token is missing, expired or for someone else.
export const needsReverification = (err) => Boolean(err?.response?.data?.verification_required);
