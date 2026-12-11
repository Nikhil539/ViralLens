export type PublicUser = {
  id: string;
  email: string;
  createdAt: string;
};

export type SignupRequest = {
  email: string;
  password: string;
};

export type SignupResponse = {
  data: {
    user: PublicUser;
    token: string;
  };
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  data: {
    user: PublicUser;
    token: string;
  };
};

export type HealthResponse = {
  status: "ok" | "error";
  database: "connected" | "disconnected";
};
