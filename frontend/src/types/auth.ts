
export type SigninRequest = {
  email: string;
  password: string;
};

export type SignupRequest = {
  username: string;
  email: string;
  password: string;
};

export type SigninResponse = {
  accessToken: string;
  tokenType: "Bearer";
};

export type SignupResponse = {
  message: string;
}

export type RefreshResponse = SigninResponse;

export type User = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string | null;
  eloRating: number;
};
