import { api } from "@/lib/axios";

export interface LoginPayload {
  loginId: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  data: {
    account: {
      id: string;
      loginId: string;
      roles: string;
      status: string;
    };
    tokens: {
      accessToken: string;
      refreshToken: string;
    };
  };
}

export const authService = {
  login: (payload: LoginPayload) =>
    api.post<LoginResponse>("/auth/login-with-password", payload).then((r) => r.data),

  refreshToken: (refreshToken: string) =>
    api.post<{ accessToken: string }>("/auth/refresh", { refreshToken }).then((r) => r.data),

  forgotPinSendOtp: (loginId: string) =>
    api.post("/auth/forgot-pin/send-otp", { loginId, role: "ROOT" }).then((r) => r.data),

  forgotPinVerifyOtp: (loginId: string, otp: string) =>
    api.post("/auth/forgot-pin/verify-otp", { loginId, role: "ROOT", otp }).then((r) => r.data),

  forgotPinReset: (loginId: string, newPin: string, confirmPin: string) =>
    api.post("/auth/forgot-pin/reset-pin", { loginId, role: "ROOT", newPin, confirmPin }).then((r) => r.data),

  changePin: (currentPin: string, newPin: string, confirmPin: string) =>
    api.post("/auth/change-pin", { currentPin, newPin, confirmPin }).then((r) => r.data),

  directResetPin: (loginId: string, role: string, newPin: string, confirmPin: string) =>
    api.post("/auth/direct-reset-pin", { loginId, role, newPin, confirmPin }).then((r) => r.data),
};
