export type AdminStats = {
  totalUsers: number;
  onlineUsers: number;
  activeRaces: number;
  completedRaces: number;
};

export type AdminPagination<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type AdminUser = {
  userId: number;
  username: string;
  email: string;
  avatar: string | null;
  role: "admin" | "user";
  isBanned: boolean;
  createdAt: string;
};

export type AdminUserDetails = AdminUser & {
  stats: {
    averageWpm: number;
    bestWpm: number;
    averageAccuracy: number;
    totalRaces: number;
    wins: number;
    losses: number;
  };
};

export type UpdateUserStatusRequest = { isBanned: boolean };
export type UpdateUserStatusResponse = { userId: number; isBanned: boolean };

export type ParagraphDifficulty = "easy" | "medium" | "hard";
export type AdminParagraph = {
  paragraphId: number;
  text: string;
  difficulty: ParagraphDifficulty;
  createdAt: string;
};

export type CreateParagraphRequest = {
  text: string;
  difficulty: ParagraphDifficulty;
};

// PATCH requires at least one of the two fields.
export type UpdateParagraphRequest =
  | { text: string; difficulty?: ParagraphDifficulty }
  | { text?: string; difficulty: ParagraphDifficulty };

export type AdminUsersResponse = AdminPagination<AdminUser>;
export type AdminParagraphsResponse = AdminPagination<AdminParagraph>;

export type AdminUsersQuery = { page?: number; limit?: number; search?: string };
export type AdminParagraphsQuery = {
  page?: number;
  limit?: number;
  difficulty?: ParagraphDifficulty;
};
