import type { User } from "../../models/index.js";

export interface IUserRepository {
  save(user: User): User;
  findById(id: string): User | null;
  findByEmail(email: string): User | null;
  findAll(): User[];
}
