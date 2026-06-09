export type AdminUser = {
  username: string;
  password: string;
  role: "admin";
};

export const adminUsers: AdminUser[] = [
  {
    username: "admin",
    password: "admin123",
    role: "admin",
  },
];