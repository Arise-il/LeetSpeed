
export type SigninRequest = {
  email: string;
  password: string;
};

export type SignUpRequest = {
  username: string;
  email: string;
  password: string;
};

export type SigninResponse = {
  accessToken: string;
  tokenType: "Bearer";
};

export type RefreshResponse = SigninResponse;

export type User = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string | null;
  rating: number;
};
